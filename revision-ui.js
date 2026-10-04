// Agreement adjustments are not receipts: only revenue changes, never the ledger.
let laborRevisionProjectId='';
function openLaborRevision(id){
  const p=db.projects.find(x=>x.id===id);if(!p)return;
  projectDetailDialog.close();budgetDetailDialog.close();laborRevisionForm.reset();laborRevisionProjectId=id;
  const live=db.budgets.find(b=>b.id===p.budgetId);
  laborPrevious.value=MoiRevisions.labor(p,live,db.settings);laborRevisionMode.value='total';laborRevisionValue.value=laborPrevious.value;
  laborRevisionProject.textContent=p.name;
  laborRevisionLegacy.hidden=!!(p.currentBudgetSnapshot||p.budgetSnapshot);
  updateLaborRevisionPreview();laborRevisionDialog.showModal();
}
function laborRevisionInput(){return {previousLabor:laborPrevious.value,value:laborRevisionValue.value,mode:laborRevisionMode.value,reason:laborRevisionReason.value};}
function updateLaborRevisionPreview(){
  const p=db.projects.find(x=>x.id===laborRevisionProjectId);if(!p)return;
  laborRevisionValueLabel.textContent=laborRevisionMode.value==='extra'?'Importe adicional de mano de obra (€)':'Nuevo total de mano de obra (€)';
  try{
    const r=MoiRevisions.calculate(p,laborRevisionInput()),proposed={...p,revenue:r.newRevenue,paymentTracking:true,legacyCollected:MoiFinance.initialCollected(p)};
    laborRevisionPreview.textContent=`Mano de obra: ${eur(r.previousLabor)} → ${eur(r.newLabor)}. Cambio: ${eur(r.delta)}. Total acordado del proyecto, incluidos otros extras: ${eur(MoiFinance.projectRevenue(db,proposed))}. Pendiente de cobrar: ${eur(MoiFinance.projectPending(db,proposed))}.`;
  }catch(error){laborRevisionPreview.textContent=error.message;}
}
[laborPrevious,laborRevisionValue,laborRevisionMode].forEach(el=>el.addEventListener('input',updateLaborRevisionPreview));
laborRevisionMode.addEventListener('change',()=>{laborRevisionValue.value=laborRevisionMode.value==='extra'?'0':laborPrevious.value;updateLaborRevisionPreview();});
laborRevisionCancel.onclick=()=>{laborRevisionDialog.close();showProject(laborRevisionProjectId);};
laborRevisionForm.addEventListener('submit',event=>{
  event.preventDefault();const index=db.projects.findIndex(p=>p.id===laborRevisionProjectId);if(index<0)return;
  const p=db.projects[index];
  try{db.projects[index]=MoiRevisions.revise(p,db.budgets.find(b=>b.id===p.budgetId),db.settings,{...laborRevisionInput(),id:uid()});}
  catch(error){alert(error.message);return;}
  saveDB();laborRevisionDialog.close();showProject(p.id);
});
