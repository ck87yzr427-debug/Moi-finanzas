const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../budget-style.js'),R=require('../revision-core.js'),F=require('../finance-core.js'),PDF=require('../budget-pdf.js');
const {PDFDocument,PDFName}=require('../vendor/pdf-lib-1.17.1.min.js');
const b={id:'test',name:'Ducha de ejemplo',laborMode:'fixed',laborAmount:500,items:[{id:'m',name:'Cerámica',qty:1,unit:'m²',unitPrice:150}],timeQty:2,hoursPerDay:8,timeUnit:'dias',contingencyPct:0};
const p={id:'p',revenue:675,paymentTracking:true,legacyCollected:25,budgetSnapshot:b,currentBudgetSnapshot:b,budgetSettings:{extraKmCost:0},agreedBudgetMode:'base',additionalEstimatedCosts:10};
test('styles sanitize invalid imported values and guarantee readable foreground for any chosen color',()=>{
 const s=S.normalize({accent:'red',secondary:'#FFFFFF',font:'bad',service:'  <demo>  ',validDays:-3,watermark:false});
 assert.equal(s.accent,S.defaults.accent);assert.equal(s.secondary,'#ffffff');assert.equal(s.font,'modern');assert.equal(s.validDays,'');assert.equal(s.watermark,false);
 assert.equal(S.foreground('#ffffff'),'#000000');assert.equal(S.foreground('#000000'),'#ffffff');
 assert.equal(S.normalize({paymentTerms:'a'.repeat(2500)}).paymentTerms.length,2000);
});
test('full quote revision preserves original, adjustments, opening cash and input objects',()=>{
 const before=JSON.stringify(p),q=R.reviseQuote(p,{...b,items:[{...b.items[0],qty:1.25,unitPrice:180}],pdfStyle:{accent:'#112233'}},{},{id:'r'});
 assert.equal(q.revenue,750);assert.equal(q.legacyCollected,25);assert.equal(q.estimatedOtherCosts,235);
 assert.deepEqual(q.budgetSnapshot,b);assert.equal(q.currentBudgetSnapshot.items[0].qty,1.25);assert.equal(q.plannedItems[0].id,'m');assert.equal(JSON.stringify(p),before);
 const db={movements:[{projectId:'p',type:'ingreso',incomeKind:'payment',amount:100}],projects:[q]};assert.equal(F.projectCollected(db,q),125);assert.equal(F.projectPending(db,q),625);
 const styleOnly=R.reviseQuote(q,{...q.currentBudgetSnapshot,pdfStyle:{font:'classic'}});assert.equal(styleOnly.revenue,750);assert.equal(styleOnly.quoteRevisions.length,2);
});
test('quote edits after a labor revision use current agreement, never the outdated draft',()=>{
 const revised=R.revise({...p,revenue:650},b,{}, {previousLabor:500,value:600,mode:'total',reason:'Trabajo adicional'});
 const current=R.quote(revised);assert.equal(current.laborAmount,600);
 const next=R.reviseQuote(revised,{...current,items:[{...current.items[0],qty:0}]});assert.equal(next.revenue,600);assert.equal(next.currentBudgetSnapshot.laborAmount,600);
});
test('legacy quote edits freeze received cash and reject invalid quantities and prices',()=>{
 const legacy={...p,paymentTracking:undefined,legacyCollected:undefined};
 assert.equal(R.reviseQuote(legacy,b).legacyCollected,F.initialCollected(legacy));
 for(const change of [{qty:-1},{unitPrice:Infinity},{name:''}])assert.throws(()=>R.reviseQuote(p,{...b,items:[{...b.items[0],...change}]}));
});
test('all font families create branded documents; work title and options never mutate the budget',async()=>{
 const before=JSON.stringify(b);
 for(const font of ['modern','classic','technical']){
  const bytes=await PDF.create({...b,pdfStyle:{font,accent:'#ffffff',secondary:'#000000'}},{},{type:'work',collected:100,agreedTotal:650});
  const doc=await PDFDocument.load(bytes);assert.match(doc.getTitle(),/^Trabajo realizado/);assert.ok(doc.getPageCount()>=1);
  assert.ok(doc.getPage(0).node.Resources().lookup(PDFName.of('XObject')).keys().length>=1,'real website logo embedded');
 }
 assert.equal(JSON.stringify(b),before);
});
test('many materials and a single multi-page material never overflow or lose subsequent sections',async()=>{
 const doc=await PDFDocument.load(await PDF.create({...b,items:[{name:'Material largo '.repeat(1000),qty:.333,unit:'unidad personalizada',unitPrice:.15},...Array.from({length:60},(_,i)=>({name:'Material '+i,qty:2.5,unitPrice:3.75}))]}));
 assert.ok(doc.getPageCount()>4);assert.ok(doc.getPageCount()<30);
});
