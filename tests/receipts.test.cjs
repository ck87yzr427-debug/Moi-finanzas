const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../receipt-core.js'),PDF=require('../budget-pdf.js'),{PDFDocument}=require('../vendor/pdf-lib-1.17.1.min.js');
const base={id:'doc',kind:'request',reference:'ANT-TEST-1',date:'2026-12-07',amount:325,concept:'Adelanto de prueba para materiales',issuer:{name:'Profesional de prueba'},client:{name:'Cliente de prueba'},bank:{holder:'Profesional de prueba',iban:'ES82 0000 0000 0000 0000 0000'},method:'transfer'};
const movement={id:'payment',projectId:'project',type:'ingreso',incomeKind:'payment',amount:325,date:'2026-12-07'};
test('receipt fields normalize whitespace and checksum-valid synthetic IBAN without mutating input',()=>{
 const before=JSON.stringify(base),r=R.validate(base);assert.equal(r.bank.iban,'ES8200000000000000000000');assert.equal(JSON.stringify(base),before);
 assert.equal(R.validIban('ES8200000000000000000001'),false);assert.equal(R.validIban('not-an-iban'),false);
});
test('missing parties, invalid dates and money, malformed bank fields are rejected',()=>{
 for(const change of [{kind:'unknown'},{issuer:{}},{client:{}},{reference:''},{concept:''},{date:'2026-02-31'},{amount:0},{amount:-1},{amount:Infinity},{amount:''},{bank:{iban:'ES00'}},{bank:{iban:base.bank.iban}},{bank:{bic:'XXX'}}])assert.throws(()=>R.validate({...base,...change}));
});
test('requests never imply an incoming movement; receipt generation cannot mutate accounting',()=>{
 const before=JSON.stringify(movement);const r=R.validateSource({...base,movementId:'payment'},[movement],'project');assert.equal(r.movementId,'');assert.equal(JSON.stringify(movement),before);
});
test('received/paid documents require matching project, direction, current amount and current date',()=>{
 const r={...base,kind:'received',movementId:'payment'};assert.equal(R.validateSource(r,[movement],'project').amount,325);
 for(const movements of [[],[{...movement,projectId:'other'}],[{...movement,type:'gasto'}],[{...movement,incomeKind:'extra'}],[{...movement,amount:326}],[{...movement,date:'2026-12-06'}]])assert.throws(()=>R.validateSource(r,movements,'project'));
 assert.equal(R.validateSource({...r,kind:'paid'},[{...movement,type:'gasto'}],'project').kind,'paid');
});
test('all receipt kinds create branded PDF titles independent of the quote total',async()=>{
 for(const kind of ['request','received','paid']){
  const doc=await PDFDocument.load(await PDF.create({name:'Trabajo ficticio',laborAmount:99999,laborMode:'fixed'},{},{type:'receipt',receipt:{...base,kind}}));
  assert.ok(doc.getTitle().startsWith(R.titles[kind]));assert.equal(doc.getPageCount(),1);
 }
});
test('long party addresses and notes paginate safely',async()=>{
 const doc=await PDFDocument.load(await PDF.create({name:'Trabajo ficticio',pdfStyle:{font:'technical'}},{},{type:'receipt',receipt:{...base,issuer:{name:'Empresa de prueba '.repeat(15),address:'Dirección de prueba '.repeat(30)},concept:'Concepto '.repeat(200),notes:'Detalle '.repeat(300)}}));
 assert.ok(doc.getPageCount()>1);assert.ok(doc.getPageCount()<8);
});
