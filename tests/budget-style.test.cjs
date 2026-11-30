const test=require('node:test'),assert=require('node:assert/strict'),S=require('../budget-style.js');

test('legacy budgets get complete branding defaults without modifying input',()=>{
  assert.deepEqual(S.normalize(),S.defaults);
  const original={accent:'#AABBCC',secondary:'#123ABC',font:'classic',service:'  Fontanería  ',watermark:false,reference:' R-22 ',address:' Rubí ',validDays:30,paymentTerms:' Anticipo a acordar '};
  const before=JSON.stringify(original),style=S.normalize(original);
  assert.equal(JSON.stringify(original),before);assert.equal(style.accent,'#aabbcc');assert.equal(style.secondary,'#123abc');assert.equal(style.service,'Fontanería');assert.equal(style.watermark,false);assert.equal(style.validDays,'30');
  assert.deepEqual(S.normalize(style),style);
});
test('unsupported style values cannot inject CSS and incomplete data remains usable',()=>{
  const style=S.normalize({accent:'url(https://example.invalid)',secondary:'#fff',font:'<script>',validDays:Infinity,service:null,paymentTerms:{}});
  assert.deepEqual(style,S.defaults);
  for(const value of [null,[],false,'text',42])assert.deepEqual(S.normalize(value),S.defaults);
  for(const days of [0,-1,1.2,3651,'15 days'])assert.equal(S.normalize({validDays:days}).validDays,'');
});
test('personalized text stays bounded and preset changes contain no budget amounts',()=>{
  const style=S.normalize({service:'S'.repeat(200),reference:'R'.repeat(200),address:'A'.repeat(500),paymentTerms:'T'.repeat(3000)});
  assert.equal(style.service.length,120);assert.equal(style.reference.length,80);assert.equal(style.address.length,240);assert.equal(style.paymentTerms.length,2000);
  for(const preset of Object.values(S.presets))assert.deepEqual(Object.keys(preset).sort(),['accent','font','secondary','service']);
});
test('light and dark custom colors receive legible foregrounds',()=>{
  assert.equal(S.foreground('#ffffff'),'#000000');assert.equal(S.foreground('#000000'),'#ffffff');
  assert.equal(S.foreground('#1e4334'),'#ffffff');assert.equal(S.foreground('#ffff00'),'#000000');
});
