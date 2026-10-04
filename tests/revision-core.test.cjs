const test=require('node:test'),assert=require('node:assert/strict'),R=require('../revision-core.js'),F=require('../finance-core.js');
const quote={name:'Ducha de prueba',laborMode:'fixed',laborAmount:300,items:[{name:'Plato',qty:1,unitPrice:150}],contingencyPct:0};
const project={id:'p',name:'Ducha de prueba',revenue:450,paymentTracking:true,legacyCollected:0,budgetSnapshot:quote,plannedItems:quote.items,estimatedOtherCosts:150};
const db={projects:[project],movements:[{id:'a',projectId:'p',type:'ingreso',incomeKind:'payment',amount:100}],transfers:[]};
const input={previousLabor:300,mode:'total',value:500,reason:'Reparar el desagüe',id:'r1',date:'2026-10-04T12:00:00Z'};
test('new labor total 500 changes agreement by 200, keeping materials and receipts',()=>{
 const before=JSON.stringify({project,db}),p=R.revise(project,null,{},input);
 assert.equal(p.revenue,650);assert.equal(p.laborAmount,500);assert.equal(F.projectPending(db,p),550);assert.equal(F.projectCollected(db,p),100);
 assert.deepEqual(p.plannedItems,project.plannedItems);assert.equal(p.estimatedOtherCosts,150);assert.deepEqual(p.budgetSnapshot,quote);assert.deepEqual(p.currentBudgetSnapshot.items,quote.items);assert.equal(JSON.stringify({project,db}),before);
});
test('extra mode and subsequent corrections use latest agreed labor',()=>{
 const a=R.revise(project,null,{},input),b=R.revise(a,null,{}, {...input,previousLabor:R.labor(a),value:50,mode:'extra',id:'r2'});
 assert.equal(b.revenue,700);assert.equal(b.laborAmount,550);assert.equal(b.laborRevisions.length,2);
 const c=R.revise(b,null,{}, {...input,previousLabor:550,value:500,id:'r3'});assert.equal(c.revenue,650);assert.equal(c.laborRevisions.length,3);
});
test('legacy adjustment freezes existing collected money without inventing a receipt',()=>{
 const old={...project,paymentTracking:undefined,legacyCollected:undefined};const p=R.revise(old,null,{},input);
 assert.equal(F.projectCollected(db,old),550);assert.equal(F.projectCollected(db,p),550);assert.equal(F.projectPending(db,p),100);
});
test('zero labor, decimals and paid extras preserve their independent treatment',()=>{
 const p=R.revise(project,null,{}, {...input,value:0});assert.equal(p.revenue,150);
 const q=R.revise(project,null,{}, {...input,mode:'extra',value:.15});assert.equal(q.revenue,450.15);
 const ledger={...db,movements:[...db.movements,{projectId:'p',type:'ingreso',incomeKind:'extra',amount:20}]};assert.equal(F.projectRevenue(ledger,q),470.15);assert.equal(F.projectCollected(ledger,q),120);
});
test('invalid input, missing reason, no change and negative agreements are rejected',()=>{
 for(const bad of [{value:-1},{value:Infinity},{value:''},{previousLabor:''},{reason:''},{value:300},{previousLabor:1000,value:0}])assert.throws(()=>R.revise(project,null,{}, {...input,...bad}));
});
test('projects without an original quote get an editable baseline without changing cost estimates',()=>{
 const old={...project,budgetSnapshot:undefined,estimatedHours:10,targetHourlyRate:30};assert.equal(R.labor(old,null,{}),300);
 const p=R.revise(old,null,{},input);assert.equal(p.currentBudgetSnapshot.items[0].unitPrice,150);assert.equal(p.revenue,650);
});
