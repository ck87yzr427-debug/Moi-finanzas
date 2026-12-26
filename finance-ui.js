// Project collections and purchases use the existing movements ledger.
function financeMetric(label,value,detail=""){
  return `<div class="card"><div class="muted">${label}</div><strong>${eur(value)}</strong>${detail?`<div class="muted">${detail}</div>`:""}</div>`;
}
function projectFinanceMarkup(p){
  const F=MoiFinance, agreed=F.projectRevenue(db,p), collected=F.projectCollected(db,p);
  const costs=projectExpenses(p.id), remaining=F.projectPending(db,p), over=F.projectOverpayment(db,p);
  const planned=travelEstimateForProject(p).total+Number(p.estimatedOtherCosts||0);
  const hourly=actualHourlyProfit(p);
  const movements=db.movements.filter(m=>m.projectId===p.id).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const payments=movements.filter(m=>m.type==="ingreso");
  const purchases=movements.filter(m=>m.type==="gasto");
  const quote=p.currentBudgetSnapshot||db.budgets.find(b=>b.id===p.budgetId)||p.budgetSnapshot;
  function history(rows){return rows.length?rows.map(m=>`<div class="finance-line"><div><strong>${escapeHtml(m.concept)}</strong><div class="muted">${escapeHtml(m.date)} · ${m.investment?"Inversión":m.incomeKind==="payment"?"Abono":escapeHtml(m.category||m.type)}</div></div><div><strong>${eur(m.amount)}</strong><div class="toolbar"><button type="button" class="secondary small" data-edit-movement="${escapeHtml(m.id)}">Editar</button><button type="button" class="danger small" data-delete-movement="${escapeHtml(m.id)}">Eliminar</button></div></div></div>`).join(""):'<p class="muted">Todavía no hay movimientos registrados.</p>';}
  return `<div class="section-heading"><div><div class="muted">${escapeHtml(p.client||"Sin cliente")} · ${escapeHtml(p.status)}</div><h2>${escapeHtml(p.name)}</h2></div><button type="button" class="secondary small" data-project-action="close">Cerrar</button></div>
    <p id="projectSaveNotice" class="save-feedback" role="status" hidden></p>
    <div class="finance-metrics">${financeMetric(projectExtraIncome(p.id)>0?"Acordado + extras":"Acordado",agreed)}${financeMetric("Cobrado",collected)}${financeMetric("Pendiente",remaining)}</div>
    ${over>0?`<p class="finance-help">Hay ${eur(over)} cobrados por encima del importe acordado. Revisa los abonos o el precio del proyecto.</p>`:""}
    ${p.paymentTracking!==true?'<div class="calc-result"><strong>Revisa los cobros anteriores</strong><p class="muted">El importe de la versión anterior se conserva como cobrado hasta que lo revises. Puedes corregirlo en «Editar proyecto» → «Cobros anteriores».</p></div>':""}
    <div class="toolbar section"><button type="button" data-project-action="payment">+ Registrar abono</button><button type="button" class="secondary" data-project-action="expense">+ Gasto / material</button><button type="button" class="secondary" data-project-action="edit">Editar proyecto</button></div>
    <div class="toolbar"><button type="button" data-project-action="labor">Ajustar mano de obra / trabajo extra</button></div>
    ${quote?`<div class="toolbar section"><button type="button" class="secondary" data-project-action="pdf">${p.currentBudgetSnapshot?"PDF actualizado":p.agreedBudgetMode?"PDF aprobado":"PDF del presupuesto"}</button>${p.currentBudgetSnapshot&&p.budgetSnapshot?'<button type="button" class="secondary" data-project-action="original-pdf">PDF original</button>':""}${db.budgets.some(b=>b.id===p.budgetId)?'<button type="button" class="secondary" data-project-action="quote">Consultar / editar presupuesto de origen</button>':""}</div>`:""}
    <div class="toolbar section"><button type="button" class="secondary" data-project-action="edit-document">Editar documento y precios</button><button type="button" data-project-action="work-pdf">PDF trabajo realizado</button><button type="button" class="secondary" data-project-action="receipt">Recibos y adelantos</button></div>
    ${(p.quoteRevisions||[]).length?`<details class="compact-section"><summary>Cambios del documento (${p.quoteRevisions.length})</summary>${p.quoteRevisions.map(r=>`<div class="finance-line"><span>${escapeHtml(String(r.date).slice(0,10))}</span><strong>${eur(r.previousRevenue)} → ${eur(r.newRevenue)}</strong></div>`).join('')}</details>`:""}
    ${(p.laborRevisions||[]).length?`<details class="compact-section"><summary>Ajustes de mano de obra (${p.laborRevisions.length})</summary>${p.laborRevisions.map(r=>`<div class="finance-line"><div><strong>${escapeHtml(r.reason)}</strong><div class="muted">${escapeHtml(String(r.date).slice(0,10))} · ${eur(r.previousLabor)} → ${eur(r.newLabor)}</div><div class="muted">Cambio acordado: ${eur(r.delta)}. No es un cobro.</div></div></div>`).join('')}</details>`:""}
    ${p.workDescription?`<details class="compact-section"><summary>Trabajos a realizar</summary><p style="white-space:pre-wrap">${escapeHtml(p.workDescription)}</p></details>`:""}
    <div class="finance-metrics">${financeMetric("Costes reales",costs)}${financeMetric("Beneficio",profit(p))}${financeMetric("Caja del proyecto",projectCashAvailable(p))}</div>
    <p class="muted finance-help">Beneficio: acordado menos costes, incluido lo pendiente de cobro. Caja: cobrado menos salidas y retiradas.</p>
    <details class="compact-section" open><summary>Materiales y compras previstas (${(p.plannedItems||[]).length})</summary>
      <p class="muted finance-help">Los materiales se incluyen en el precio del presupuesto, además de tu mano de obra. Al comprarlos, registra lo pagado: se descontará de la caja disponible del proyecto.</p>
      ${(p.plannedItems||[]).map((item,index)=>{
        const spent=db.movements.filter(m=>item.id&&m.plannedItemId===item.id&&m.projectId===p.id&&m.type==="gasto").reduce((s,m)=>s+Number(m.amount||0),0);
        return `<div class="finance-line"><strong>${escapeHtml(item.name||"Material")}</strong><button type="button" class="secondary small" data-buy-item="${index}">${spent>0?"+ Otra compra":"Registrar compra"}</button></div>`;
      }).join("")||'<p class="muted">Puedes añadir materiales previstos al editar el proyecto o registrar una compra directamente.</p>'}
      <button type="button" class="secondary small section" data-project-action="materials">Editar materiales y precios</button><p></p>
    </details>
    <details class="compact-section"><summary>Abonos e ingresos (${payments.length})</summary>
      ${F.initialCollected(p)>0?`<p class="muted">Cobro inicial anterior: ${eur(F.initialCollected(p))}. Se conserva sin inventar una fecha.</p>`:""}${history(payments)}
    </details>
    <details class="compact-section"><summary>Gastos y compras (${purchases.length})</summary>${history(purchases)}</details>
    <details class="compact-section"><summary>Previsión y rentabilidad</summary>
      <div class="finance-line"><span>Costes previstos</span><strong>${eur(planned)}</strong></div>
      <div class="finance-line"><span>Beneficio previsto</span><strong>${eur(projectedProfit(p))}</strong></div>
      <div class="finance-line"><span>Desviación de costes (real − previsto)</span><strong>${eur(costs-planned)}</strong></div>
      <div class="finance-line"><span>Horas previstas / reales</span><strong>${Number(p.estimatedHours||0)} / ${Number(p.actualHours||0)} h</strong></div>
      <div class="finance-line"><span>Margen por hora real</span><strong>${hourly!==null?eur(hourly)+"/h":"—"}</strong></div>
      <p class="muted">El margen usa el precio acordado y los costes reales registrados. Puede incluir dinero pendiente de cobrar.</p>
      <p class="muted">Desplazamiento previsto: ${travelEstimateForProject(p).totalKm.toFixed(1)} km · ${eur(travelEstimateForProject(p).total)}</p>
    </details>
    <details class="compact-section"><summary>Notas y otras acciones</summary><p>${escapeHtml(p.notes||"Sin notas")}</p>
      ${p.finalNotes?`<p>${escapeHtml(p.finalNotes)}</p>`:""}<p class="muted">Retirado a Personal: ${eur(projectTransfers(p.id))}</p>
      <div class="toolbar"><button type="button" class="secondary" data-project-action="transfer">Pasar a Personal</button><button type="button" class="danger" data-project-action="delete">Eliminar proyecto</button></div><p></p>
    </details>`;
}
function bindProjectFinance(p){
  projectDetail.querySelectorAll("[data-project-action]").forEach(button=>button.onclick=async()=>{
    const action=button.dataset.projectAction;
    if(action==="close")projectDetailDialog.close();
    if(action==="payment")openPayment(p.id);
    if(action==="expense")addExpenseForProject(p.id);
    if(action==="edit"||action==="materials"){editProject(p.id);if(action==="materials")projectMaterialsDetails.open=true;}
    if(action==="transfer"){projectDetailDialog.close();openTransferForProject(p.id);}
    if(action==="delete")deleteProject(p.id);
    if(action==="labor")openLaborRevision(p.id);
    if(action==="quote"){projectDetailDialog.close();showBudget(p.budgetId);}
    if(action==="edit-document")editProjectDocument(p.id);
    if(action==="receipt")openReceipt("project",p.id);
    if(action==="work-pdf"){
      if(p.status!=="finalizado"&&!confirm("El proyecto sigue en curso. ¿Los trabajos descritos en el documento ya están realizados? Revisa el alcance en Editar documento y precios antes de emitirlo."))return;
      const quote=MoiRevisions.quote(p,db.budgets.find(b=>b.id===p.budgetId)),label=button.textContent;
      button.disabled=true;button.textContent="Generando PDF…";
      try{await MoiBudgetPdf.download(quote,p.budgetSettings||db.settings,{type:"work",mode:p.agreedBudgetMode||"recommended",agreedTotal:MoiFinance.projectRevenue(db,p),collected:MoiFinance.projectCollected(db,p),actualHours:Number(p.actualHours||0),documentDate:p.end||today()});}
      catch(error){alert("No se pudo generar el PDF: "+error.message);}finally{button.disabled=false;button.textContent=label;}
    }
    if(action==="pdf"||action==="original-pdf"){
      const original=action==="original-pdf",quote=(!original&&p.currentBudgetSnapshot)||p.budgetSnapshot||db.budgets.find(b=>b.id===p.budgetId);if(!quote)return;
      const label=button.textContent;
      button.disabled=true;button.textContent="Generando PDF…";
      try{await MoiBudgetPdf.download(quote,p.budgetSettings||db.settings,{mode:p.agreedBudgetMode||"recommended",...(!original&&p.currentBudgetSnapshot?{agreedTotal:MoiFinance.projectRevenue(db,p)}:{})});}
      catch(error){alert("No se pudo generar el PDF: "+error.message);}
      finally{button.disabled=false;button.textContent=label;}
    }
  });
  projectDetail.querySelectorAll("[data-buy-item]").forEach(button=>button.onclick=()=>{
    const index=Number(button.dataset.buyItem),item=p.plannedItems[index];
    addExpenseForProject(p.id);
    movementDialog.dataset.plannedIndex=String(index);
    movementDialog.dataset.plannedProjectId=p.id;
    movementDialog.dataset.plannedItemId=item.id||uid();
    movementConcept.value=item.name||"Compra de material";
    const estimate=Number(item.qty||0)*Number(item.unitPrice||0);
    movementAmount.value=estimate>0?estimate.toFixed(2):"";
    movementCategory.value="Materiales";
    movementNotes.value=`Previsión: ${Number(item.qty||0)} ${item.unit||"unidad"}. Revisa el importe realmente pagado.`;
    movementForm.querySelector("h2").textContent="Registrar compra de material";
  });
  projectDetail.querySelectorAll("[data-edit-movement]").forEach(b=>b.onclick=()=>editMovement(b.dataset.editMovement,p.id));
  projectDetail.querySelectorAll("[data-delete-movement]").forEach(b=>b.onclick=()=>{deleteMovement(b.dataset.deleteMovement);showProject(p.id);});
}
function showMovementSaved(message){
  saveNotice.textContent=message;saveNotice.hidden=false;
  const notice=document.getElementById("projectSaveNotice");
  if(notice){notice.textContent=message;notice.hidden=false;}
}
function openPaymentPicker(){
  paymentPickerForm.reset();saveNotice.hidden=true;
  const projects=db.projects.slice().sort((a,b)=>(a.status==="finalizado")-(b.status==="finalizado")||a.name.localeCompare(b.name));
  paymentPickProject.innerHTML='<option value="">Selecciona un proyecto</option>'+projects.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} · ${escapeHtml(p.client||"Sin cliente")} · ${eur(MoiFinance.projectPending(db,p))} pendiente${p.status==="finalizado"?" · Finalizado":""}</option>`).join("");
  paymentPickContinue.disabled=!projects.length;
  paymentPickHint.textContent=projects.length?"El cobro descontará el importe pendiente del proyecto.":"Primero crea un proyecto o aprueba un presupuesto en Proyectos. Para otros ingresos, usa Gasto → Más opciones → Tipo de movimiento.";
  paymentPickerDialog.showModal();
}
paymentPickerForm.addEventListener("submit",event=>{
  event.preventDefault();if(!paymentPickProject.value)return;
  paymentPickerDialog.close();openPayment(paymentPickProject.value);
});
function openPayment(id,movementId=""){
  const p=db.projects.find(x=>x.id===id);if(!p)return;
  const existing=db.movements.find(m=>m.id===movementId&&m.projectId===id&&m.type==="ingreso"&&m.incomeKind==="payment");
  projectDetailDialog.close();
  paymentForm.reset();paymentReceiptHint.hidden=true;paymentProjectId.value=id;paymentMovementId.value=movementId;paymentProjectName.textContent=p.name;
  paymentForm.querySelector("h2").textContent=existing?"Editar abono":"Registrar abono";
  paymentDate.value=existing?.date||today();paymentConcept.value=existing?.concept||"Abono del proyecto";
  paymentAmount.value=existing?.amount||"";
  paymentLegacyWrap.hidden=p.paymentTracking===true;
  paymentLegacyChoice.required=p.paymentTracking!==true;
  updatePaymentPreview();paymentDialog.showModal();
}
function updatePaymentPreview(){
  const p=db.projects.find(x=>x.id===paymentProjectId.value);if(!p)return;
  const preview=p.paymentTracking===true?p:{...p,paymentTracking:true,legacyCollected:paymentLegacyChoice.value==="agreed"?0:MoiFinance.initialCollected(p)};
  const previewDB={...db,movements:db.movements.filter(m=>m.id!==paymentMovementId.value)};
  const pending=MoiFinance.projectPending(previewDB,preview);
  paymentFillPending.dataset.amount=String(pending);
  paymentFillPending.disabled=pending<=0||(p.paymentTracking!==true&&!paymentLegacyChoice.value);
  const entered=Number(paymentAmount.value||0);
  paymentPending.textContent=`Pendiente: ${eur(pending)} · Tras este abono: ${eur(Math.max(0,pending-entered))}${entered>pending?" · Supera el pendiente en "+eur(entered-pending):""}`;
}
paymentAmount.addEventListener("input",updatePaymentPreview);
paymentFillPending.onclick=()=>{paymentAmount.value=paymentFillPending.dataset.amount;updatePaymentPreview();};
paymentLegacyChoice.addEventListener("change",updatePaymentPreview);
cancelPayment.onclick=()=>{paymentDialog.close();showProject(paymentProjectId.value);};
paymentForm.addEventListener("submit",event=>{
  event.preventDefault();
  if(!paymentDialog.open)return;
  const p=db.projects.find(x=>x.id===paymentProjectId.value),amount=Number(paymentAmount.value);
  if(!p||!Number.isFinite(amount)||amount<=0||!paymentConcept.value.trim())return;
  if(p.paymentTracking!==true&&!paymentLegacyChoice.value)return;
  if(p.paymentTracking!==true){p.legacyCollected=paymentLegacyChoice.value==="agreed"?0:MoiFinance.initialCollected(p);p.paymentTracking=true;}
  const existing=db.movements.find(m=>m.id===paymentMovementId.value);
  const movement={...existing,id:existing?.id||uid(),type:"ingreso",incomeKind:"payment",amount:MoiFinance.amount(amount),date:paymentDate.value,category:"Cobro de proyecto",concept:paymentConcept.value.trim(),projectId:p.id,projectCost:"no",costType:"directo",investment:false,notes:existing?.notes||""};
  delete movement.plannedItemId;
  if(existing)db.movements[db.movements.indexOf(existing)]=movement;else db.movements.push(movement);
  paymentDialog.close();saveDB();showProject(p.id);
  showMovementSaved(`${existing?"Cobro actualizado":"Cobro registrado"}: ${eur(movement.amount)}. Pendiente del proyecto: ${eur(MoiFinance.projectPending(db,p))}.`);
  if(paymentForm.dataset.receiptAfter==="1")openReceipt("project",p.id,movement.id);
});
function updateMovementContext(){
  const income=movementType.value==="ingreso"&&!!movementProject.value;
  movementIncomeWrap.classList.toggle("hidden",!income);
  movementCostWrap.classList.toggle("hidden",movementType.value!=="gasto"||!movementProject.value);
  movementIncomeHint.textContent=movementIncomeKind.value==="payment"?"Reduce lo pendiente de cobrar sin aumentar el precio acordado.":"Aumenta el importe total del trabajo y se registra como cobrado.";
  movementInvestmentWrap.hidden=movementType.value!=="gasto";
  const investment=movementInvestment.checked&&movementType.value==="gasto";
  movementInvestmentHint.hidden=!investment;
  const expense=movementType.value==="gasto",p=db.projects.find(p=>p.id===movementProject.value);
  const amount=Math.max(0,Number(movementAmount.value)||0);
  const isEdit=!!movementId.value;
  if(!isEdit)movementForm.querySelector("h2").textContent=investment?"Comprar herramienta / equipo":expense?"Registrar gasto":movementType.value==="ingreso"?"Registrar ingreso":"Registrar movimiento";
  document.querySelector('label[for="movementAmount"]').textContent=expense?"Importe pagado (€)":"Importe (€)";
  document.querySelector('label[for="movementConcept"]').textContent=expense?"¿Qué has pagado?":"Concepto";
  saveMovement.textContent=isEdit?"Guardar cambios":expense?"Guardar gasto":"Guardar movimiento";
  const withoutCurrent={...db,movements:db.movements.filter(m=>m.id!==movementId.value)};
  const cash=p?MoiFinance.projectCashAvailable(withoutCurrent,p):null;
  movementPreview.textContent=expense
    ?p?`${p.name}: caja tras este gasto ${eur(cash-amount)}. ${movementProjectCost.value==="si"?"También se descuenta del beneficio.":"No se imputa al beneficio del proyecto."}`:`Gasto general de Trabajo. Disponible tras este gasto: ${eur(MoiFinance.totalWorkAvailable(withoutCurrent)-amount)}. No se asigna a un proyecto.`
    :income?movementIncomeHint.textContent:"Movimiento general de Trabajo. Revisa el tipo y el concepto antes de guardar.";
}
function openToolInvestment(){
  openMovement();movementDialog.dataset.investment="true";
  movementMore.open=true;
  movementInvestment.checked=true;
  movementForm.querySelector("h2").textContent="Comprar herramienta / equipo";
  movementCategory.value="Herramientas";movementCostType.value="herramienta";movementProjectCost.value="no";
  movementConcept.placeholder="Ej. Taladro, escalera, lijadora…";
  updateMovementContext();
}
function editMovement(id,returnProject=""){
  const m=db.movements.find(x=>x.id===id);if(!m)return;
  if(m.type==="ingreso"&&m.incomeKind==="payment"&&db.projects.some(p=>p.id===m.projectId)){openPayment(m.projectId,m.id);return;}
  projectDetailDialog.close();openMovement();
  movementMore.open=true;
  movementDialog.dataset.returnProject=returnProject;
  movementDialog.dataset.investment=String(!!m.investment);
  movementInvestment.checked=!!m.investment;
  movementForm.querySelector("h2").textContent=m.investment?"Editar compra de herramienta":"Editar movimiento";
  movementId.value=m.id;movementType.value=m.type;movementAmount.value=m.amount;movementDate.value=m.date;
  if(![...movementCategory.options].some(o=>o.value===m.category))movementCategory.add(new Option(m.category,m.category));
  movementCategory.value=m.category;movementConcept.value=m.concept;movementProject.value=m.projectId||"";
  movementProjectCost.value=m.projectCost||"no";movementCostType.value=m.costType||"directo";
  movementIncomeKind.value=m.incomeKind||"extra";movementNotes.value=m.notes||"";
  updateMovementContext();
}
function renderInvestments(){
  const investments=MoiFinance.investments(db).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const collected=db.projects.reduce((s,p)=>s+MoiFinance.initialCollected(p),0)+db.movements.filter(m=>m.type==="ingreso").reduce((s,m)=>s+Number(m.amount),0);
  const outflows=db.movements.filter(m=>m.type==="gasto").reduce((s,m)=>s+Number(m.amount),0);
  workMetrics.innerHTML=financeMetric("Cobrado en Trabajo",collected)+financeMetric("Compras y gastos",outflows)+financeMetric("Herramientas / inversión",MoiFinance.investmentTotal(db),"Ya incluidas en compras y gastos")+financeMetric("Trabajo disponible",totalWorkAvailable());
  investmentSummary.textContent=`${investments.length} · ${eur(MoiFinance.investmentTotal(db))}`;
  investmentList.innerHTML=investments.map(m=>`<div class="finance-line"><div><strong>${escapeHtml(m.concept)}</strong><div class="muted">${escapeHtml(m.date)} · ${escapeHtml(db.projects.find(p=>p.id===m.projectId)?.name||"Uso general")}</div></div><div><strong>${eur(m.amount)}</strong><div class="toolbar"><button type="button" class="secondary small" data-investment-edit="${escapeHtml(m.id)}">Editar</button><button type="button" class="danger small" data-investment-delete="${escapeHtml(m.id)}">Eliminar</button></div></div></div>`).join("")||'<p class="muted">Registra las herramientas que vas comprando para ver cuánto has invertido en tu actividad.</p>';
  investmentList.querySelectorAll("[data-investment-edit]").forEach(b=>b.onclick=()=>editMovement(b.dataset.investmentEdit));
  investmentList.querySelectorAll("[data-investment-delete]").forEach(b=>b.onclick=()=>deleteMovement(b.dataset.investmentDelete));
}
newInvestment.onclick=openToolInvestment;
movementType.addEventListener("change",updateMovementContext);
movementProject.addEventListener("change",updateMovementContext);
movementIncomeKind.addEventListener("change",updateMovementContext);
movementAmount.addEventListener("input",updateMovementContext);
movementProjectCost.addEventListener("change",updateMovementContext);
cancelMovement.onclick=()=>{const id=movementDialog.dataset.returnProject;movementDialog.close();if(id)showProject(id);};
movementDialog.addEventListener("cancel",event=>{event.preventDefault();cancelMovement.click();});
paymentDialog.addEventListener("cancel",event=>{event.preventDefault();cancelPayment.click();});
movementInvestment.addEventListener("change",()=>{if(movementInvestment.checked){movementCostType.value="herramienta";movementCategory.value="Herramientas";movementProjectCost.value="no";}updateMovementContext();});
