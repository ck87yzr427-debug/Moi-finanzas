const test=require('node:test'),assert=require('node:assert/strict');
const Q=require('../quote-core.js'),PDF=require('../budget-pdf.js'),{PDFDocument}=require('../vendor/pdf-lib-1.17.1.min.js');
const base={name:'Reforma de prueba',client:'Cliente ficticio',timeUnit:'horas',timeQty:8,hourlyRate:25,contingencyPct:10,items:[]};
test('adding materials increases the quote without reducing labor',()=>{
 const a=Q.calculate(base),b=Q.calculate({...base,items:[{qty:3,unitPrice:20}]});
 assert.equal(a.labor,200);assert.equal(b.labor,200);assert.equal(b.materials,60);assert.equal(b.base,260);assert.equal(b.recommended,266);
});
test('fixed labor remains independent of hours and material prices',()=>{
 const a={...base,laborMode:'fixed',laborAmount:700,timeQty:1,items:[{qty:2,unitPrice:50}]};
 assert.equal(Q.calculate(a).base,800);assert.equal(Q.calculate({...a,timeQty:100,items:[{qty:3,unitPrice:50}]}).base,850);
});
test('legacy time budgets keep days times hours times hourly rate',()=>{
 assert.equal(Q.hours({...base,timeUnit:'dias',timeQty:3,hoursPerDay:6}),18);
 assert.equal(Q.calculate({...base,timeUnit:'dias',timeQty:3,hoursPerDay:6}).labor,450);
});
test('material subtotals and contingency are cent-rounded',()=>{
 const c=Q.calculate({...base,laborMode:'fixed',laborAmount:0,items:[{qty:.03,unitPrice:.5},{qty:.03,unitPrice:.5}],contingencyPct:50});
 assert.equal(c.materials,.04);assert.equal(c.recommended,.06);
});
test('explicit zero vehicle costs survive settings defaults; no input mutations',()=>{
 const b={...base,distanceKm:10,trips:2,consumption:0,fuelPrice:0},before=JSON.stringify(b);
 assert.equal(Q.calculate(b,{consumption:9,fuelPrice:2,extraKmCost:0}).travel.total,0);assert.equal(JSON.stringify(b),before);
});
test('PDF creates readable A4 document without changing the quote',async()=>{
 const b={...base,workDescription:'Instalación de pica\nTrabajo de fontanería\nInstalación de cerámica\nAcabado final\nInstalación de puertas',timeUnit:'dias',timeQty:3,hoursPerDay:8};
 const before=JSON.stringify(b),bytes=await PDF.create(b),doc=await PDFDocument.load(bytes);
 assert.equal(Buffer.from(bytes).subarray(0,5).toString(),'%PDF-');assert.equal(doc.getPageCount(),1);assert.equal(doc.getPage(0).getWidth(),595.28);assert.equal(JSON.stringify(b),before);
});
test('long descriptions paginate; accents, long words and unsupported glyphs do not crash export',async()=>{
 const bytes=await PDF.create({...base,name:'Reforma con ñ y € 🔧',workDescription:Array(80).fill('Trabajo de fontanería y revestimiento. '+'Largo'.repeat(30)).join('\n'),notes:'Observaciones '.repeat(300)});
 const doc=await PDFDocument.load(bytes);assert.ok(doc.getPageCount()>3);assert.ok(doc.getPageCount()<20);
});
