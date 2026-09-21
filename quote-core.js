(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./finance-core.js'));
  else root.MoiQuote=factory(root.MoiFinance);
})(typeof globalThis!=='undefined'?globalThis:this,function(F){
  'use strict';
  const num=value=>Math.max(0,Number.isFinite(Number(value))?Number(value):0);
  function hours(b){return num(b.timeQty)*(b.timeUnit==='dias'?num(b.hoursPerDay??8):1);}
  function materials(b){return F.amount((b.items||[]).reduce((s,i)=>s+F.amount(num(i.qty)*num(i.unitPrice)),0));}
  function travel(b,settings={}){
    const totalKm=num(b.distanceKm)*Math.max(1,num(b.trips??1))*(b.roundTrip==='no'?1:2)+num(b.extraKm);
    const liters=totalKm*num(b.consumption??settings.consumption)/100;
    const fuelCost=F.amount(liters*num(b.fuelPrice??settings.fuelPrice));
    const wear=F.amount(totalKm*num(settings.extraKmCost));
    return {totalKm,liters,fuelCost,wear,total:F.amount(fuelCost+wear)};
  }
  function calculate(b,settings={}){
    const t=travel(b,settings),m=materials(b);
    const labor=F.amount(b.laborMode==='fixed'?num(b.laborAmount):hours(b)*num(b.hourlyRate));
    const direct=F.amount(m+t.total),base=F.amount(labor+direct);
    const contingency=F.amount(direct*num(b.contingencyPct)/100);
    return {materials:m,travel:t,labor,direct,base,contingency,recommended:F.amount(base+contingency)};
  }
  return Object.freeze({hours,materials,travel,calculate});
});
