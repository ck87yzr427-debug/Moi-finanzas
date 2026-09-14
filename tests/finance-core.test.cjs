"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const finance = require("../finance-core.js");

function database(projects = [], movements = [], transfers = []) {
  return { projects, movements, transfers };
}
function payment(projectId, amount) {
  return { type: "ingreso", incomeKind: "payment", projectId, amount };
}
function expense(projectId, amount, overrides = {}) {
  return { type: "gasto", projectId, amount, projectCost: "si", ...overrides };
}

test("browser UMD and CommonJS expose the same API", () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve("../finance-core.js"), "utf8"), context);
  assert.deepEqual(Object.keys(context.MoiFinance), Object.keys(finance));
  assert.equal(context.MoiFinance.amount("12.345"), 12.35);
});

test("a new project has agreed revenue and no received money", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true };
  const db = database([p]);
  assert.equal(finance.projectRevenue(db, p), 1000);
  assert.equal(finance.initialCollected(p), 0);
  assert.equal(finance.projectCollected(db, p), 0);
  assert.equal(finance.projectPending(db, p), 1000);
  assert.equal(finance.projectCashAvailable(db, p), 0);
  assert.equal(finance.totalWorkAvailable(db), 0);
});

test("legacy projects preserve opening receipts; reviewed zero is respected", () => {
  const p = { id: "old", revenue: 1000 };
  const db = database([p], [{ type: "ingreso", projectId: "old", amount: 100 }]);
  assert.equal(finance.initialCollected(p), 1000);
  assert.equal(finance.projectCollected(db, p), 1100);
  assert.equal(finance.projectRevenue(db, p), 1100);
  assert.equal(finance.totalWorkAvailable(db), 1100);
  p.paymentTracking = true;
  p.legacyCollected = 250;
  assert.equal(finance.projectCollected(db, p), 350);
  assert.equal(finance.projectPending(db, p), 750);
  p.legacyCollected = 0;
  assert.equal(finance.initialCollected(p), 0);
  assert.equal(finance.totalWorkAvailable(db), 100);
});

test("two payments reduce pending without increasing the agreed price", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true };
  const db = database([p], [payment("p1", 300), payment("p1", 200)]);
  assert.equal(finance.projectExtraIncome(db, p.id), 0);
  assert.equal(finance.projectRevenue(db, p), 1000);
  assert.equal(finance.projectCollected(db, p), 500);
  assert.equal(finance.projectPending(db, p), 500);
  assert.equal(finance.projectProfit(db, p), 1000);
  assert.equal(finance.projectCashAvailable(db, p), 500);
});

test("extra income increases the price and receipts once", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true };
  const db = database([p], [payment("p1", 300), { type: "ingreso", incomeKind: "extra", projectId: "p1", amount: 75 }]);
  assert.equal(finance.projectExtraIncome(db, p.id), 75);
  assert.equal(finance.projectRevenue(db, p), 1075);
  assert.equal(finance.projectCollected(db, p), 375);
  assert.equal(finance.projectPending(db, p), 700);
  assert.equal(finance.totalWorkAvailable(db), 375);
});

test("planned materials never deduct cash; a recorded purchase deducts once", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true, plannedItems: [{ id: "wood", qty: 5, unitPrice: 30 }], estimatedOtherCosts: 150 };
  const db = database([p], [payment("p1", 500)]);
  assert.equal(finance.projectCashAvailable(db, p), 500);
  assert.equal(finance.projectProfit(db, p), 1000);
  db.movements.push(expense("p1", 160, { materialId: "wood" }));
  assert.equal(finance.projectExpenses(db, p.id), 160);
  assert.equal(finance.projectCashAvailable(db, p), 340);
  assert.equal(finance.projectProfit(db, p), 840);
  assert.equal(finance.projectPending(db, p), 500);
  assert.equal(finance.totalWorkAvailable(db), 340);
  p.plannedItems[0].unitPrice = 50;
  assert.equal(finance.totalWorkAvailable(db), 340);
  assert.equal(finance.projectExpenses(db, p.id), 160);
});

test("general and project investments reduce cash and preserve project profit", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true };
  const generalTool = expense("", 80, { investment: true, projectCost: "no", costType: "herramienta" });
  const projectTool = expense("p1", 120, { investment: true, projectCost: "no", costType: "herramienta" });
  const db = database([p], [payment("p1", 500), generalTool, projectTool, expense("p1", 50)]);
  assert.equal(finance.projectExpenses(db, p.id), 50);
  assert.equal(finance.projectOutflows(db, p.id), 170);
  assert.equal(finance.projectProfit(db, p), 950);
  assert.equal(finance.projectCashAvailable(db, p), 330);
  assert.equal(finance.totalWorkAvailable(db), 250);
  assert.deepEqual(finance.investments(db), [generalTool, projectTool]);
  assert.equal(finance.investmentTotal(db), 200);
});

test("old tool expenses retain their original classification", () => {
  const p = { id: "old", revenue: 600 };
  const db = database([p], [expense("old", 80, { costType: "herramienta" }), { type: "ingreso", investment: true, amount: 20 }]);
  assert.equal(finance.projectExpenses(db, p.id), 80);
  assert.equal(finance.projectProfit(db, p), 520);
  assert.equal(finance.investmentTotal(db), 0);
  assert.deepEqual(finance.investments(db), []);
});

test("transfers affect cash but never income, pending or project profit", () => {
  const p = { id: "p1", revenue: 1000, paymentTracking: true };
  const db = database([p], [payment("p1", 500), expense("p1", 100)], [{ projectId: "p1", amount: 200 }]);
  assert.equal(finance.projectTransfers(db, p.id), 200);
  assert.equal(finance.projectCashAvailable(db, p), 200);
  assert.equal(finance.projectProfit(db, p), 900);
  assert.equal(finance.projectPending(db, p), 500);
  assert.equal(finance.totalWorkAvailable(db), 200);
});

test("overpayments are visible while pending never becomes negative", () => {
  const p = { id: "p1", revenue: 100, paymentTracking: true };
  const db = database([p], [payment("p1", 120)]);
  assert.equal(finance.projectPending(db, p), 0);
  assert.equal(finance.projectOverpayment(db, p), 20);
  assert.equal(finance.projectRevenue(db, p), 100);
  assert.equal(finance.projectCashAvailable(db, p), 120);
});

test("work balance includes general and orphan entries without double counting", () => {
  const p1 = { id: "p1", revenue: 500 };
  const p2 = { id: "p2", revenue: 1000, paymentTracking: true };
  const db = database([p1, p2], [
    payment("p2", 200),
    { type: "ingreso", projectId: "", amount: 50 },
    payment("deleted", 30),
    expense("p2", 40),
    expense("", 20),
    expense("deleted", 10),
    { type: "ahorro", amount: 999 },
    { type: "traspaso", amount: 888 }
  ], [{ projectId: "p2", amount: 60 }, { projectId: "", amount: 15 }]);
  assert.equal(finance.totalWorkAvailable(db), 635);
  assert.equal(finance.projectCashAvailable(db, p1), 500);
  assert.equal(finance.projectCashAvailable(db, p2), 100);
});

test("money rounds safely to cents and accumulations avoid float residue", () => {
  assert.equal(finance.amount("1.005"), 1.01);
  assert.equal(finance.amount(-1.005), -1.01);
  assert.equal(finance.amount(10.075), 10.08);
  assert.equal(finance.amount("12.345"), 12.35);
  for (const value of [null, undefined, NaN, Infinity, "oops", {}, [], true, 1e30]) {
    assert.equal(finance.amount(value), 0);
  }
  const p = { id: "p1", revenue: 0.3, paymentTracking: true };
  const db = database([p], [payment("p1", 0.1), payment("p1", 0.2), expense("p1", 0.1)], [{ projectId: "p1", amount: 0.1 }]);
  assert.equal(finance.projectCollected(db, p), 0.3);
  assert.equal(finance.projectPending(db, p), 0);
  assert.equal(finance.projectCashAvailable(db, p), 0.1);
  assert.equal(finance.totalWorkAvailable(db), 0.1);
});

test("empty and malformed collections are harmless and calculations are pure", () => {
  assert.equal(finance.totalWorkAvailable(null), 0);
  assert.equal(finance.totalWorkAvailable({ projects: null, movements: {}, transfers: false }), 0);
  assert.equal(finance.projectCollected({}, null), 0);
  assert.equal(finance.projectExpenses({}, "p1"), 0);
  assert.equal(finance.projectTransfers({}, "p1"), 0);
  assert.equal(finance.investmentTotal({ movements: [null] }), 0);
  const db = database([{ id: "p1", revenue: "12.50", paymentTracking: true }], [payment("p1", "2.50")]);
  const before = JSON.stringify(db);
  for (const method of ["projectRevenue", "projectCollected", "projectProfit", "projectPending", "projectCashAvailable"]) finance[method](db, db.projects[0]);
  finance.totalWorkAvailable(db);
  finance.investmentTotal(db);
  assert.equal(JSON.stringify(db), before);
});

