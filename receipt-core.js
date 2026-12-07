(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();else root.MoiReceipts=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const titles=Object.freeze({request:'SOLICITUD DE ADELANTO',received:'RECIBO DE COBRO',paid:'JUSTIFICANTE DE PAGO'});
  const clean=(v,n=240)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim().slice(0,n):'';
  const party=v=>({name:clean(v?.name,160),taxId:clean(v?.taxId,40),address:clean(v?.address,300),contact:clean(v?.contact,200)});
  const bank=v=>({holder:clean(v?.holder,160),iban:clean(v?.iban,50).replace(/\s/g,'').toUpperCase(),name:clean(v?.name,100),bic:clean(v?.bic,20).replace(/\s/g,'').toUpperCase()});
  function validIban(v){
    v=String(v||'').replace(/\s/g,'').toUpperCase();
    if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v))return false;
    const digits=(v.slice(4)+v.slice(0,4)).replace(/[A-Z]/g,c=>String(c.charCodeAt(0)-55));
    let mod=0;for(const digit of digits)mod=(mod*10+Number(digit))%97;return mod===1;
  }
  function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
  function normalize(v={}){
    return {id:clean(v.id,100),kind:Object.hasOwn(titles,v.kind)?v.kind:'request',reference:clean(v.reference,80),date:clean(v.date,10),dueDate:clean(v.dueDate,10),
      amount:Number(v.amount),concept:clean(v.concept,1500),issuer:party(v.issuer),client:party(v.client),bank:bank(v.bank),
      method:['transfer','cash','card','other'].includes(v.method)?v.method:'transfer',notes:clean(v.notes,2000),movementId:clean(v.movementId,100)};
  }
  function validate(v){
    if(!v||!Object.hasOwn(titles,v.kind))throw Error('Selecciona el tipo de documento.');
    const r=normalize(v);
    if(!r.issuer.name||!r.client.name)throw Error('Completa tu nombre y el del cliente o destinatario.');
    if(!r.reference||!r.concept)throw Error('Completa la referencia y el concepto.');
    if(!validDate(r.date)||(r.dueDate&&!validDate(r.dueDate)))throw Error('Revisa las fechas del documento.');
    if(!Number.isFinite(r.amount)||r.amount<.01||r.amount>999999999.99)throw Error('Introduce un importe válido mayor que cero.');
    r.amount=Math.round((r.amount+Number.EPSILON)*100)/100;
    if(r.bank.iban&&!validIban(r.bank.iban))throw Error('El IBAN no es válido. Revisa sus letras y números.');
    if(r.bank.iban&&!r.bank.holder)throw Error('Indica el titular de la cuenta bancaria.');
    if(r.bank.bic&&!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(r.bank.bic))throw Error('Revisa el BIC/SWIFT (8 u 11 caracteres).');
    return r;
  }
  function sources(movements,projectId,kind){return (movements||[]).filter(m=>m.projectId===projectId&&(kind==='received'?m.type==='ingreso'&&m.incomeKind==='payment':kind==='paid'&&m.type==='gasto')&&Number(m.amount)>0);}
  function validateSource(r,movements,projectId){
    r=validate(r);if(r.kind==='request')return {...r,movementId:''};
    const m=sources(movements,projectId,r.kind).find(m=>m.id===r.movementId);
    if(!m)throw Error('Selecciona un abono o pago registrado en este proyecto. Si aún no existe, regístralo primero.');
    if(Math.round(Number(m.amount)*100)!==Math.round(r.amount*100)||m.date!==r.date)throw Error('El movimiento ha cambiado. Selecciónalo de nuevo para actualizar importe y fecha.');
    return r;
  }
  return Object.freeze({titles,normalize,validate,validIban,validDate,party,bank,sources,validateSource});
});
