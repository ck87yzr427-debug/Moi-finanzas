(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.MoiBudgetStyle=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const defaults=Object.freeze({accent:'#1e4334',secondary:'#b56640',font:'modern',service:'Reformas e instalaciones',watermark:true,reference:'',address:'',validDays:'',paymentTerms:''});
  const presets=Object.freeze({
    reformas:Object.freeze({accent:'#1e4334',secondary:'#b56640',font:'modern',service:'Reformas e instalaciones'}),
    reparaciones:Object.freeze({accent:'#172e40',secondary:'#287b83',font:'technical',service:'Reparaciones y mantenimiento'}),
    acabados:Object.freeze({accent:'#443b38',secondary:'#a56c42',font:'classic',service:'Pintura y acabados'})
  });
  const clean=(value,max)=>typeof value==='string'?value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim().slice(0,max):'';
  const color=(value,fallback)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():fallback;
  function normalize(value){
    const input=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
    const days=Number(input.validDays);
    return {
      accent:color(input.accent,defaults.accent),secondary:color(input.secondary,defaults.secondary),
      font:['modern','classic','technical'].includes(input.font)?input.font:defaults.font,
      service:clean(input.service,120)||defaults.service,watermark:input.watermark!==false,
      reference:clean(input.reference,80),address:clean(input.address,240),
      validDays:Number.isInteger(days)&&days>=1&&days<=3650?String(days):'',
      paymentTerms:clean(input.paymentTerms,2000)
    };
  }
  function foreground(value){
    const hex=color(value,defaults.accent).slice(1);
    const parts=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));
    const luminance=.2126*parts[0]+.7152*parts[1]+.0722*parts[2];
    return (luminance+.05)/.05>1.05/(luminance+.05)?'#000000':'#ffffff';
  }
  return Object.freeze({defaults,presets,normalize,foreground});
});
