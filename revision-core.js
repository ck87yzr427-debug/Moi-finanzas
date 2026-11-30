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
  function reviseQuote(p,newBudget,settings={},input={}){
    const b={...newBudget,items:Array.isArray(newBudget.items)?newBudget.items:[]},previous=quote(p),savedSettings=clone(p.budgetSettings||settings);
    if(!String(b.name||'').trim())throw Error('Indica el nombre del trabajo.');
    const fields=['laborAmount','timeQty','hoursPerDay','hourlyRate','distanceKm','trips','consumption','fuelPrice','extraKm','contingencyPct'];
    for(const key of fields){if(b[key]!=null&&(!Number.isFinite(Number(b[key]))||Number(b[key])<0))throw Error('Revisa los importes y cantidades del documento.');}
    if(!Array.isArray(b.items))b.items=[];
    for(const item of b.items){if(!String(item.name||'').trim()||!Number.isFinite(Number(item.qty))||!Number.isFinite(Number(item.unitPrice))||Number(item.qty)<0||Number(item.unitPrice)<0)throw Error('Revisa el nombre, la cantidad y el precio de cada material.');}
    const before=Q.calculate(previous,savedSettings),after=Q.calculate(b,savedSettings),mode=p.agreedBudgetMode==='base'?'base':'recommended';
    const delta=F.amount(after[mode]-before[mode]),newRevenue=F.amount(Number(p.revenue||0)+delta);
    if(!Number.isFinite(newRevenue)||newRevenue<0)throw Error('El nuevo total del proyecto no puede ser negativo.');
    const now=input.date||new Date().toISOString();b.updatedAt=now;
    return {...p,revenue:newRevenue,paymentTracking:true,legacyCollected:F.initialCollected(p),
      budgetSnapshot:p.budgetSnapshot||previous,budgetSettings:savedSettings,currentBudgetSnapshot:clone(b),
      plannedItems:b.items.map(item=>({...((p.plannedItems||[]).find(old=>old.id&&old.id===item.id)||{}),...item})),estimatedOtherCosts:F.amount(after.materials+Number(p.additionalEstimatedCosts||0)),
      laborMode:b.laborMode||'time',laborAmount:after.labor,estimatedHours:Q.hours(b),targetHourlyRate:Number(b.hourlyRate||0),workDescription:b.workDescription||'',
      distanceKm:b.distanceKm||0,trips:b.trips??1,roundTrip:b.roundTrip||'si',consumption:b.consumption??savedSettings.consumption??0,fuelPrice:b.fuelPrice??savedSettings.fuelPrice??0,extraKm:b.extraKm||0,
      quoteRevisions:[...(p.quoteRevisions||[]),{id:input.id,date:now,previousRevenue:F.amount(p.revenue),newRevenue,delta,previousSnapshot:previous}]};
  }
  return Object.freeze({quote,labor,calculate,revise,reviseQuote});
});
