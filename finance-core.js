(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MoiFinance = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Calculate in integer cents and round each recorded amount once.
  function toCents(value) {
    if (typeof value !== "number" && typeof value !== "string") return 0;
    const amount = Number(value);
    if (!Number.isFinite(amount)) return 0;
    const parts = Math.abs(amount).toString().split("e");
    const scaled = Number(parts[0] + "e" + (Number(parts[1] || 0) + 2));
    const cents = Math.sign(amount) * Math.round(scaled);
    return Number.isSafeInteger(cents) ? cents : 0;
  }

  function fromCents(cents) { return cents === 0 ? 0 : cents / 100; }
  function amount(value) { return fromCents(toCents(value)); }
  function records(db, key) { return Array.isArray(db && db[key]) ? db[key] : []; }
  function sumCents(items, value) {
    return items.reduce(function (sum, item) { return sum + toCents(value(item)); }, 0);
  }
  function movementsForProject(db, projectId) {
    if (projectId == null || projectId === "") return [];
    return records(db, "movements").filter(function (movement) {
      return movement && movement.projectId === projectId;
    });
  }
  function incomeCents(db, projectId, extrasOnly) {
    return sumCents(movementsForProject(db, projectId).filter(function (movement) {
      return movement.type === "ingreso" && (!extrasOnly || movement.incomeKind !== "payment");
    }), function (movement) { return movement.amount; });
  }
  function initialCollectedCents(project) {
    if (!project) return 0;
    // Existing projects retain their historical opening balance until reviewed.
    return toCents(project.paymentTracking === true ? project.legacyCollected : project.revenue);
  }
  function revenueCents(db, project) {
    return toCents(project && project.revenue) + incomeCents(db, project && project.id, true);
  }
  function collectedCents(db, project) {
    return initialCollectedCents(project) + incomeCents(db, project && project.id, false);
  }
  function outflowCents(db, projectId, projectCostsOnly) {
    return sumCents(movementsForProject(db, projectId).filter(function (movement) {
      return movement.type === "gasto" && (!projectCostsOnly || movement.projectCost === "si");
    }), function (movement) { return movement.amount; });
  }
  function transferCents(db, projectId) {
    if (projectId == null || projectId === "") return 0;
    return sumCents(records(db, "transfers").filter(function (transfer) {
      return transfer && transfer.projectId === projectId;
    }), function (transfer) { return transfer.amount; });
  }

  function projectExtraIncome(db, projectId) { return fromCents(incomeCents(db, projectId, true)); }
  function projectRevenue(db, project) { return fromCents(revenueCents(db, project)); }
  function initialCollected(project) { return fromCents(initialCollectedCents(project)); }
  function projectCollected(db, project) { return fromCents(collectedCents(db, project)); }
  function projectExpenses(db, projectId) { return fromCents(outflowCents(db, projectId, true)); }
  function projectOutflows(db, projectId) { return fromCents(outflowCents(db, projectId, false)); }
  function projectTransfers(db, projectId) { return fromCents(transferCents(db, projectId)); }
  function projectCashAvailable(db, project) {
    return fromCents(collectedCents(db, project) - outflowCents(db, project && project.id, false) - transferCents(db, project && project.id));
  }
  function projectProfit(db, project) {
    return fromCents(revenueCents(db, project) - outflowCents(db, project && project.id, true));
  }
  function projectPending(db, project) {
    return fromCents(Math.max(0, revenueCents(db, project) - collectedCents(db, project)));
  }
  function projectOverpayment(db, project) {
    return fromCents(Math.max(0, collectedCents(db, project) - revenueCents(db, project)));
  }
  function totalWorkAvailable(db) {
    const opening = records(db, "projects").reduce(function (sum, project) {
      return sum + initialCollectedCents(project);
    }, 0);
    const movementBalance = records(db, "movements").reduce(function (sum, movement) {
      if (!movement) return sum;
      if (movement.type === "ingreso") return sum + toCents(movement.amount);
      if (movement.type === "gasto") return sum - toCents(movement.amount);
      return sum;
    }, 0);
    const transfers = sumCents(records(db, "transfers"), function (transfer) {
      return transfer && transfer.amount;
    });
    return fromCents(opening + movementBalance - transfers);
  }
  function investments(db) {
    return records(db, "movements").filter(function (movement) {
      return movement && movement.type === "gasto" && movement.investment === true;
    });
  }
  function investmentTotal(db) {
    return fromCents(sumCents(investments(db), function (movement) { return movement.amount; }));
  }

  return Object.freeze({
    amount: amount,
    toCents: toCents,
    projectExtraIncome: projectExtraIncome,
    projectRevenue: projectRevenue,
    initialCollected: initialCollected,
    projectCollected: projectCollected,
    projectExpenses: projectExpenses,
    projectOutflows: projectOutflows,
    projectTransfers: projectTransfers,
    projectCashAvailable: projectCashAvailable,
    projectProfit: projectProfit,
    projectPending: projectPending,
    projectOverpayment: projectOverpayment,
    totalWorkAvailable: totalWorkAvailable,
    investments: investments,
    investmentTotal: investmentTotal
  });
});

