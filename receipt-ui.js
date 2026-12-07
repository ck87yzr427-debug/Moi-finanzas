// Receipt documents are snapshots, independent from the payments ledger.
(function(){
  'use strict';
  const R=MoiReceipts,$=id=>document.getElementById(id),dialog=document.createElement('dialog');
  dialog.id='receiptDialog';
  const input=(id,label,extra='')=>`<div><label for="${id}">${label}</label><input id="${id}" ${extra}></div>`;
  function partyFields(prefix){return input(prefix+'Name','Nombre o razón social','required maxlength="160"')+'<div class="row2">'+input(prefix+'Tax','NIF / identificación (opcional)','maxlength="40"')+input(prefix+'Contact','Teléfono / email (opcional)','maxlength="200"')+'</div>'+input(prefix+'Address','Dirección (opcional)','maxlength="300"');}
  dialog.innerHTML=`<form id="receiptForm" class="modal"><h2>Recibos y adelantos</h2><p id="receiptContext" class="muted"></p>
    <label for="receiptSaved">Documentos guardados</label><select id="receiptSaved"><option value="">Nuevo documento</option></select>
    <label for="receiptKind">Tipo de documento</label><select id="receiptKind"><option value="request">Solicitud de adelanto · pendiente de pago</option><option value="received">Recibo de cobro · dinero recibido</option><option value="paid">Justificante de pago · dinero pagado</option></select>
    <p id="receiptHint" class="muted"></p><div id="receiptSourceWrap"><label for="receiptSource">Movimiento registrado</label><select id="receiptSource"></select><button type="button" class="secondary small" id="receiptRefresh">Actualizar importe y fecha del movimiento</button><button type="button" class="secondary small" id="receiptNewPayment">+ Registrar abono y preparar recibo</button></div>
    <div class="row2">${input('receiptReference','Referencia','required maxlength="80"')}${input('receiptDate','Fecha','type="date" required')}</div>
    <div class="row2">${input('receiptAmount','Importe (€)','type="number" min="0.01" max="999999999.99" step="0.01" required')}${input('receiptDue','Fecha prevista de pago (opcional)','type="date"')}</div>
    <label for="receiptConcept">Concepto del adelanto o pago</label><textarea id="receiptConcept" rows="3" required maxlength="1500" placeholder="Ej. Adelanto para materiales y comienzo de la reforma"></textarea>
    <details class="compact-section" open><summary>Mis datos · profesional</summary>${partyFields('receiptIssuer')}</details>
    <details class="compact-section" open><summary id="receiptClientLabel">Datos del cliente</summary>${partyFields('receiptClient')}</details>
    <label for="receiptMethod">Forma de pago</label><select id="receiptMethod"><option value="transfer">Transferencia bancaria</option><option value="cash">Efectivo</option><option value="card">Tarjeta</option><option value="other">Otro medio</option></select>
    <details class="compact-section" id="receiptBankDetails"><summary>Datos bancarios (opcional)</summary><p id="receiptBankHint" class="muted"></p>
    ${input('receiptBankHolder','Titular de la cuenta','maxlength="160"')}${input('receiptIban','IBAN','maxlength="50" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ES…"')}
    <div class="row2">${input('receiptBankName','Entidad bancaria (opcional)','maxlength="100"')}${input('receiptBic','BIC / SWIFT (opcional)','maxlength="20" autocomplete="off" autocapitalize="characters"')}</div></details>
    <label for="receiptRemember" style="display:flex;gap:10px;align-items:center"><input id="receiptRemember" type="checkbox" style="width:auto"><span id="receiptRememberLabel">Recordar mis datos y mi cuenta para próximos documentos</span></label>
    <label for="receiptNotes">Observaciones (opcional)</label><textarea id="receiptNotes" rows="2" maxlength="2000"></textarea>
    <p class="muted">El documento usa el logo y el estilo del PDF de este trabajo. No genera ni duplica movimientos de dinero.</p><p id="receiptDraftHint" class="muted" hidden>Este documento quedará guardado cuando guardes el presupuesto que estás editando.</p>
    <div id="receiptError" role="alert" class="bad" style="white-space:pre-wrap"></div>
    <div class="toolbar modal-actions"><button type="button" class="secondary" id="receiptClose">Volver</button><button type="submit" id="receiptDownload">Guardar y descargar PDF</button></div></form>`;
  document.body.appendChild(dialog);
  let context=null;
  const value=id=>$(id).value;
  function owner(){if(!context||context.owner!==db.ownerId||document.body.classList.contains('auth-locked'))throw Error('Vuelve a iniciar sesión y abre el documento.');}
  function target(){return context.type==='draft'?context.draft.record:(context.type==='project'?db.projects:db.budgets).find(x=>x.id===context.id);}
  function records(){return target()?.paymentDocuments||[];}
  function fillParty(prefix,p={}){for(const [suffix,key] of [['Name','name'],['Tax','taxId'],['Address','address'],['Contact','contact']])$(prefix+suffix).value=p[key]||'';}
  function readParty(prefix){return {name:value(prefix+'Name'),taxId:value(prefix+'Tax'),address:value(prefix+'Address'),contact:value(prefix+'Contact')};}
  function fillBank(b={}){for(const [suffix,key] of [['BankHolder','holder'],['Iban','iban'],['BankName','name'],['Bic','bic']])$('receipt'+suffix).value=b[key]||'';}
  function listSaved(){const sel=$('receiptSaved');sel.replaceChildren(new Option('Nuevo documento',''));records().forEach(r=>sel.add(new Option(r.reference+' · '+R.titles[r.kind]+' · '+eur(r.amount),r.id)));sel.value=context.docId||'';}
  function syncSource(){const m=R.sources(db.movements,context.type==='project'?context.id:'',value('receiptKind')).find(m=>m.id===value('receiptSource'));if(m){$('receiptAmount').value=m.amount;$('receiptDate').value=m.date;$('receiptConcept').value=m.concept||'';}}
  function kindUI(sourceId='',sync=false){
    const kind=value('receiptKind'),project=context.type==='project',request=kind==='request';
    $('receiptSourceWrap').hidden=request;$('receiptSource').required=!request;
    $('receiptAmount').readOnly=!request;$('receiptDate').readOnly=!request;$('receiptDue').parentElement.hidden=!request;
    $('receiptClientLabel').textContent=kind==='paid'?'Destinatario del pago':'Datos del cliente';
    $('receiptBankHint').textContent=kind==='paid'?'Cuenta del destinatario al que has pagado.':'Tu cuenta para que el cliente pueda realizar la transferencia.';
    $('receiptRememberLabel').textContent=kind==='paid'?'Recordar mis datos profesionales (no la cuenta del destinatario)':'Recordar mis datos y mi cuenta para próximos documentos';
    $('receiptHint').textContent=request?'Solicita el adelanto indicando el importe y tu cuenta. Este documento no confirma un cobro.':project?kind==='received'?'Selecciona el abono recibido. El importe y la fecha se toman del registro.':'Selecciona un gasto o pago registrado. Este justificante lo emites tú como pagador.':'Para acreditar un cobro o pago, abre el proyecto y registra primero el movimiento. Desde este presupuesto puedes solicitar un adelanto.';
    $('receiptNewPayment').hidden=!project||kind!=='received';
    const sel=$('receiptSource');sel.replaceChildren(new Option('Selecciona el movimiento',''));
    if(project)R.sources(db.movements,context.id,kind).forEach(m=>sel.add(new Option(m.date+' · '+m.concept+' · '+eur(m.amount),m.id)));
    sel.value=sourceId;if(sync)syncSource();
  }
  function load(doc){
    const record=target(),profile=db.settings.receiptProfile||{},last=records().at(-1);
    context.docId=doc?.id||'';$('receiptForm').reset();$('receiptError').textContent='';
    const kind=doc?.kind||'request';$('receiptKind').value=kind;
    $('receiptReference').value=doc?.reference||'ANT-'+today().replaceAll('-','')+'-'+uid().replace(/[^a-zA-Z0-9]/g,'').slice(-5).toUpperCase();
    $('receiptDate').value=doc?.date||today();$('receiptDue').value=doc?.dueDate||'';$('receiptAmount').value=doc?.amount||'';
    $('receiptConcept').value=doc?.concept||'Adelanto para '+(record.name||'el trabajo');
    fillParty('receiptIssuer',doc?.issuer||profile.issuer||{name:'Reparaciones y Soluciones de Moisés'});
    fillParty('receiptClient',doc?.client||(last?.client?.name===record.client?last.client:{name:record.client||''}));
    fillBank(doc?.bank||profile.bank);$('receiptMethod').value=doc?.method||'transfer';$('receiptNotes').value=doc?.notes||'';
    context.style=MoiBudgetStyle.normalize(doc?.pdfStyle||context.baseStyle);
    kindUI(doc?.movementId||'');listSaved();$('receiptSaved').value=context.docId;
  }
  window.openReceipt=function(type,id,movementId='',draft=null){
    if(document.body.classList.contains('auth-locked'))return;
    if(type==='budget'){const linked=db.projects.find(p=>p.budgetId===id);if(linked){type='project';id=linked.id;}}
    const record=type==='draft'?draft?.record:(type==='project'?db.projects:db.budgets).find(x=>x.id===id);if(!record)return;
    const returnDialog=draft?.returnDialog||[...document.querySelectorAll('dialog[open]')].find(d=>d!==dialog);
    if(returnDialog)returnDialog.close();
    context={type,id,draft,owner:db.ownerId,returnDialog,baseStyle:type==='project'?MoiRevisions.quote(record,db.budgets.find(b=>b.id===record.budgetId)).pdfStyle:record.pdfStyle};
    $('receiptContext').textContent=record.name||'Trabajo';$('receiptDraftHint').hidden=type!=='draft';
    const existing=movementId?(record.paymentDocuments||[]).find(r=>r.movementId===movementId):null;load(existing);
    if(movementId&&!existing){$('receiptKind').value='received';$('receiptReference').value=$('receiptReference').value.replace(/^ANT-/,'RC-');kindUI(movementId,true);}
    dialog.showModal();
  };
  function close(){dialog.close();const previous=context;context=null;if(previous?.returnDialog&&!document.body.classList.contains('auth-locked'))previous.returnDialog.showModal();}
  $('receiptClose').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  $('receiptSaved').onchange=()=>load(records().find(r=>r.id===value('receiptSaved')));
  $('receiptKind').onchange=()=>{const kind=value('receiptKind');$('receiptAmount').value='';$('receiptReference').value=$('receiptReference').value.replace(/^(ANT|RC|RP)-/,{request:'ANT-',received:'RC-',paid:'RP-'}[kind]);fillBank(kind==='paid'?{}:db.settings.receiptProfile?.bank);if(kind==='paid')fillParty('receiptClient',{});else if(!value('receiptClientName'))fillParty('receiptClient',{name:target().client||''});kindUI();};
  $('receiptSource').onchange=syncSource;$('receiptRefresh').onclick=syncSource;
  $('receiptNewPayment').onclick=()=>{const id=context.id;dialog.close();context=null;openPayment(id);$('paymentReceiptHint').hidden=false;};
  $('receiptForm').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true;},true);
  $('receiptForm').onsubmit=async e=>{
    e.preventDefault();$('receiptError').textContent='';
    const button=$('receiptDownload');
    try{
      owner();const source=target();if(!source)throw Error('El trabajo ya no existe.');
      const input={id:context.docId||uid(),kind:value('receiptKind'),reference:value('receiptReference'),date:value('receiptDate'),dueDate:value('receiptDue'),amount:value('receiptAmount'),concept:value('receiptConcept'),issuer:readParty('receiptIssuer'),client:readParty('receiptClient'),bank:{holder:value('receiptBankHolder'),iban:value('receiptIban'),name:value('receiptBankName'),bic:value('receiptBic')},method:value('receiptMethod'),notes:value('receiptNotes'),movementId:value('receiptSource')};
      if(input.kind!=='request'&&context.type!=='project')throw Error('Abre el proyecto y selecciona un abono o pago registrado.');
      const receipt=R.validateSource(input,db.movements,context.type==='project'?context.id:'');
      if(records().some(r=>r.reference===receipt.reference&&r.id!==receipt.id))throw Error('Esa referencia ya existe en este trabajo. Usa otra referencia.');
      const doc={...receipt,pdfStyle:context.style,updatedAt:new Date().toISOString()},docs=records().filter(r=>r.id!==doc.id).concat(doc);
      if(context.type==='draft'){context.draft.record.paymentDocuments=docs;context.draft.save(docs);}else source.paymentDocuments=docs;
      if($('receiptRemember').checked){db.settings.receiptProfile={issuer:doc.issuer,bank:doc.kind==='paid'?(db.settings.receiptProfile?.bank||{}):doc.bank};}
      if(context.type!=='draft'||$('receiptRemember').checked)saveDB();
      context.docId=doc.id;listSaved();button.disabled=true;button.textContent='Generando PDF…';
      await MoiBudgetPdf.download({name:source.name,pdfStyle:context.style},db.settings,{type:'receipt',receipt:doc});
    }catch(error){$('receiptError').textContent=error.message;$('receiptError').scrollIntoView({block:'nearest'});}finally{button.disabled=false;button.textContent='Guardar y descargar PDF';}
  };
  new MutationObserver(()=>{if(document.body.classList.contains('auth-locked')&&context){dialog.close();$('receiptForm').reset();context=null;}}).observe(document.body,{attributes:true,attributeFilter:['class']});
  $('paymentSaveReceipt').onclick=()=>{try{paymentForm.dataset.receiptAfter='1';paymentForm.requestSubmit();}finally{delete paymentForm.dataset.receiptAfter;}};
})();
