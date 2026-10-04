(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./finance-core.js'),require('./quote-core.js'));
  else root.MoiRevisions=factory(root.MoiFinance,root.MoiQuote);
})(typeof globalThis!=='undefined'?globalThis:this,function(F,Q){
  'use strict';
  const clone=value=>JSON.parse(JSON.stringify(value));
  function quote(p,live){
    const existing=p.currentBudgetSnapshot||p.budgetSnapshot||live;
    if(existing)return clone(existing);
    return {id:p.budgetId||p.id,name:p.name,client:p.client,start:p.start,timeUnit:'horas',timeQty:p.estimatedHours||0,
      workDescription:p.workDescription||p.name,laborMode:p.laborMode||'time',laborAmount:p.laborAmount||0,hourlyRate:p.targetHourlyRate||0,
      distanceKm:p.distanceKm,trips:p.trips,roundTrip:p.roundTrip,consumption:p.consumption,fuelPrice:p.fuelPrice,extraKm:p.extraKm,
      contingencyPct:0,items:[{name:'Materiales y otros costes previstos',qty:1,unit:'lote',unitPrice:F.amount(p.estimatedOtherCosts||0)}]};
  }
  function labor(p,live,settings){return Q.calculate(quote(p,live),p.budgetSettings||settings).labor;}
  function calculate(p,input){
    const previous=Number(input.previousLabor),value=Number(input.value);
    if(!['total','extra'].includes(input.mode)||input.previousLabor===''||input.value===''||!Number.isFinite(previous)||!Number.isFinite(value)||previous<0||value<0)throw Error('Indica importes válidos, iguales o mayores que cero.');
    const previousLabor=F.amount(previous),newLabor=F.amount(input.mode==='extra'?previous+value:value);
    const delta=F.amount(newLabor-previousLabor),newRevenue=F.amount(Number(p.revenue||0)+delta);
    if(newRevenue<0)throw Error('El total del proyecto no puede quedar por debajo de cero. Revisa la mano de obra anterior.');
    return {previousLabor,newLabor,delta,newRevenue};
  }
  function revise(p,live,settings,input){
    const result=calculate(p,input),reason=String(input.reason||'').trim();
    if(!reason)throw Error('Describe el trabajo adicional o el motivo del ajuste.');
    if(!result.delta)throw Error('El importe de mano de obra no ha cambiado.');
    const b=quote(p,live),original=clone(b),now=input.date||new Date().toISOString();
    b.laborMode='fixed';b.laborAmount=result.newLabor;b.updatedAt=now;
    b.workDescription=[b.workDescription||p.workDescription||b.name,'Trabajo adicional / ajuste: '+reason].filter(Boolean).join('\n');
    const entry={id:input.id,date:now,reason,...result,previousRevenue:F.amount(p.revenue)};
    return {...p,revenue:result.newRevenue,paymentTracking:true,legacyCollected:F.initialCollected(p),
      laborMode:'fixed',laborAmount:result.newLabor,workDescription:b.workDescription,
      budgetSnapshot:p.budgetSnapshot||original,budgetSettings:clone(p.budgetSettings||settings||{}),
      currentBudgetSnapshot:b,laborRevisions:[...(p.laborRevisions||[]),entry]};
  }
  return Object.freeze({quote,labor,calculate,revise});
});
