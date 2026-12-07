(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./quote-core.js'),require('./budget-style.js'),require('./brand-logo.js'),require('./receipt-core.js'),()=>Promise.resolve(require('./vendor/pdf-lib-1.17.1.min.js')));
  else {
    let loading;
    root.MoiBudgetPdf=factory(root.MoiQuote,root.MoiBudgetStyle,root.MoiBrand,root.MoiReceipts,()=>{
      if(root.PDFLib)return Promise.resolve(root.PDFLib);
      if(!loading)loading=new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='./vendor/pdf-lib-1.17.1.min.js';
        script.onload=()=>root.PDFLib?resolve(root.PDFLib):reject(new Error('La biblioteca PDF no está disponible.'));
        script.onerror=()=>{script.remove();reject(new Error('No se pudo cargar el generador. Comprueba la conexión y vuelve a intentarlo.'));};
        document.head.appendChild(script);
      }).catch(error=>{loading=null;throw error;});
      return loading;
    });
  }
})(typeof globalThis!=='undefined'?globalThis:this,function(Quote,Style,Brand,Receipts,loadLibrary){
  'use strict';
  const money=value=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(value).replace(/\u00a0/g,' ');
  const date=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):String(value||'Por concretar');
  async function create(b,settings={},options={}){
    const {PDFDocument,StandardFonts,rgb}=await loadLibrary();
    const pdf=await PDFDocument.create(),style=Style.normalize(options.style||b.pdfStyle);
    const receipt=options.type==='receipt'?Receipts.validate(options.receipt):null;
    const work=options.type==='work',title=receipt?Receipts.titles[receipt.kind]:work?'TRABAJO REALIZADO':'PRESUPUESTO';
    const families={modern:[StandardFonts.Helvetica,StandardFonts.HelveticaBold],classic:[StandardFonts.TimesRoman,StandardFonts.TimesRomanBold],technical:[StandardFonts.Courier,StandardFonts.CourierBold]};
    const [normal,bold]=await Promise.all(families[style.font].map(f=>pdf.embedFont(f)));
    const logo=await pdf.embedJpg(Brand.logoDataUrl);
    const hex=v=>rgb(...v.slice(1).match(/../g).map(x=>parseInt(x,16)/255));
    const ink=hex('#20313c'),muted=hex('#566773'),line=hex('#dce4e8'),pale=hex('#eef3f6');
    const accent=hex(style.accent),secondary=hex(style.secondary),onAccent=hex(Style.foreground(style.accent));
    const calc=Quote.calculate(b,settings),margin=42,width=595.28,height=841.89,cw=width-2*margin;
    const safe=value=>Array.from(String(value??'').normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f]/g,'').replace(/[\u2010-\u2015]/g,'-')).map(ch=>{try{normal.encodeText(ch);return ch;}catch{return '?';}}).join('');
    let page,y;
    function wrap(value,font,size,maxWidth){
      const lines=[];
      for(const raw of String(value??'').split(/\r?\n/)){
        let current='';
        for(const word of safe(raw).split(/\s+/).filter(Boolean)){
          if(font.widthOfTextAtSize(current?current+' '+word:word,size)<=maxWidth){current=current?current+' '+word:word;continue;}
          if(current){lines.push(current);current='';}
          for(const ch of word){if(current&&font.widthOfTextAtSize(current+ch,size)>maxWidth){lines.push(current);current='';}current+=ch;}
        }
        lines.push(current);
      }
      return lines;
    }
    function text(value,x,baseline,size=10,font=normal,color=ink){page.drawText(safe(value),{x,y:baseline,size,font,color});}
    function right(value,x,baseline,size=10,font=bold,color=ink,maxWidth=140){
      value=safe(value);size=Math.min(size,maxWidth/Math.max(1,font.widthOfTextAtSize(value,1)));
      text(value,x-font.widthOfTextAtSize(value,size),baseline,size,font,color);
    }
    function newPage(){
      page=pdf.addPage([width,height]);
      if(style.watermark)page.drawImage(logo,{x:(width-340)/2,y:height/2-150,width:340,height:340,opacity:.055});
      page.drawRectangle({x:0,y:height-110,width,height:110,color:accent});
      page.drawRectangle({x:margin,y:height-85,width:3,height:52,color:secondary});
      const titleSize=Math.min(23,345/bold.widthOfTextAtSize(title,1));
      text(title,margin+14,height-53,titleSize,bold,onAccent);
      wrap(style.service,normal,9.5,345).slice(0,3).forEach((s,i)=>text(s,margin+14,height-73-i*12,9.5,normal,onAccent));
      page.drawImage(logo,{x:width-margin-78,y:height-94,width:78,height:78});y=height-131;
    }
    function ensure(space){if(y-space<61)newPage();}
    function paragraph(value,{font=normal,size=10,color=ink,gap=6,indent=0}={}){
      const lines=wrap(value,font,size,cw-indent),leading=size+4;
      if(lines.length*leading+gap<height-200)ensure(lines.length*leading+gap);
      for(const s of lines){ensure(leading);text(s,margin+indent,y-size,size,font,color);y-=leading;}
      y-=gap;
    }
    function section(number,label){ensure(63);y-=12;text(number,margin,y-11,9,bold,muted);text(label,margin+25,y-12,12,bold);y-=31;}
    function amountRow(label,amount){
      const labels=wrap(label,normal,10,cw-152),h=labels.length*14+12;ensure(h);
      labels.forEach((s,i)=>text(s,margin,y-12-i*14,10));right(money(amount),width-margin,y-12,11);
      y-=h;page.drawLine({start:{x:margin,y:y+4},end:{x:width-margin,y:y+4},color:line,thickness:.5});
    }
    function tableHeader(){
      ensure(55);page.drawRectangle({x:margin,y:y-24,width:cw,height:24,color:pale});
      text('MATERIAL / CONCEPTO',margin+8,y-16,8,bold,muted);
      right('CANTIDAD',margin+332,y-16,8,bold,muted,74);right('PRECIO/UD.',margin+418,y-16,8,bold,muted,80);right('IMPORTE',width-margin-8,y-16,8,bold,muted,83);y-=24;
    }
    function tablePage(){newPage();section('02',work?'Materiales acordados (continuación)':'Materiales previstos (continuación)');tableHeader();}
    function materialRow(item){
      const qty=Number(item.qty)||0,price=Number(item.unitPrice)||0;
      const nameLines=wrap(item.name||'Material',normal,9,242);
      const qtyLines=wrap(new Intl.NumberFormat('es-ES',{maximumFractionDigits:6}).format(qty)+' '+(item.unit||'ud'),normal,9,70);
      let offset=0,all=Math.max(nameLines.length,qtyLines.length),first=true;
      if(Math.max(28,all*13+14)<height-230&&y-Math.max(28,all*13+14)<61)tablePage();
      while(offset<all){
        if(y-29<61)tablePage();
        const n=Math.min(all-offset,Math.floor((y-61-14)/13));
        if(n<1){tablePage();continue;}
        const h=Math.max(28,n*13+14);
        for(let i=0;i<n;i++){text(nameLines[offset+i]||'',margin+8,y-17-i*13,9);right(qtyLines[offset+i]||'',margin+332,y-17-i*13,9,normal,ink,70);}
        if(first){right(money(price),margin+418,y-17,9,normal,ink,80);right(money(Quote.materials({items:[item]})),width-margin-8,y-17,9,bold,ink,83);}
        y-=h;page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:line,thickness:.5});offset+=n;first=false;
        if(offset<all)tablePage();
      }
    }
    function finish(){
      const pages=pdf.getPages();pages.forEach((p,i)=>{
        p.drawLine({start:{x:margin,y:43},end:{x:width-margin,y:43},thickness:.6,color:line});
        p.drawText(Brand.website,{x:margin,y:28,size:8,font:normal,color:muted});
        const label=(i+1)+' / '+pages.length;p.drawText(label,{x:width-margin-normal.widthOfTextAtSize(label,8),y:28,size:8,font:normal,color:muted});
      });
      return pdf.save();
    }
    if(receipt){
      const r=receipt;
      pdf.setTitle(title+' - '+r.reference);pdf.setSubject('Adelantos y justificantes de movimientos');
      newPage();paragraph(b.name||'Trabajo / servicio',{font:bold,size:16});
      paragraph('Referencia: '+r.reference+'  |  Fecha: '+date(r.date),{size:9,color:muted});
      if(r.kind==='request'&&r.dueDate)paragraph('Fecha prevista de pago: '+date(r.dueDate),{size:9,color:muted});
      section('01','Datos de las partes');
      const columns=[[r.kind==='paid'?'Profesional / pagador':'Profesional / receptor',r.issuer],[r.kind==='paid'?'Destinatario del pago':'Cliente / pagador',r.client]].map(([label,p])=>{
        const entries=[[label,bold,8],[p.name,bold,11],[p.taxId?'NIF / identificación: '+p.taxId:'',normal,9],[p.address,normal,9],[p.contact,normal,9]];
        return entries.filter(([v])=>v).flatMap(([v,font,size])=>wrap(v,font,size,cw/2-28).map(line=>({line,font,size})));
      });
      const partyHeight=Math.max(...columns.map(lines=>lines.reduce((h,line)=>h+line.size+6,0)))+22;
      ensure(partyHeight+12);page.drawRectangle({x:margin,y:y-partyHeight,width:cw,height:partyHeight,color:pale});
      columns.forEach((lines,column)=>{let baseline=y-14;lines.forEach(({line,font,size})=>{text(line,margin+12+column*cw/2,baseline-size,size,font);baseline-=size+6;});});y-=partyHeight+12;
      section('02','Concepto');paragraph(r.concept,{size:10});
      ensure(75);y-=6;page.drawRectangle({x:margin,y:y-52,width:cw,height:52,color:accent});
      text({request:'IMPORTE SOLICITADO',received:'IMPORTE RECIBIDO',paid:'IMPORTE PAGADO'}[r.kind],margin+14,y-31,10,bold,onAccent);
      right(money(r.amount),width-margin-14,y-34,23,bold,onAccent,195);y-=68;
      const method={transfer:'Transferencia bancaria',cash:'Efectivo',card:'Tarjeta',other:'Otro medio'}[r.method];
      paragraph((r.kind==='request'?'Forma de pago prevista: ':'Forma de pago declarada: ')+method,{size:9});
      paragraph(r.kind==='request'?'Solicitud de adelanto para el trabajo indicado. No acredita que se haya recibido el dinero.':r.kind==='received'?'El profesional declara haber recibido del cliente el importe indicado, a cuenta del trabajo descrito.':'El profesional declara haber abonado al destinatario el importe indicado por el concepto descrito.',{size:9});
      if(r.bank.iban||r.bank.name||r.bank.holder){
        section('03',r.kind==='paid'?'Cuenta del destinatario':'Datos bancarios para el pago');
        if(r.bank.holder)paragraph('Titular: '+r.bank.holder,{size:10});
        if(r.bank.iban)paragraph('IBAN: '+r.bank.iban.replace(/(.{4})/g,'$1 ').trim(),{font:bold,size:11});
        if(r.bank.name)paragraph('Entidad: '+r.bank.name,{size:9});
        if(r.bank.bic)paragraph('BIC / SWIFT: '+r.bank.bic,{size:9});
      }
      if(r.notes){section('04','Observaciones');paragraph(r.notes,{size:9});}
      if(r.kind!=='request'){ensure(58);y-=30;page.drawLine({start:{x:margin,y},end:{x:margin+220,y},color:line,thickness:.7});y-=8;paragraph('Firma del profesional emisor',{size:8,color:muted});}
      paragraph('Este documento no sustituye una factura.',{size:8,color:muted});
      return finish();
    }
    pdf.setTitle((work?'Trabajo realizado':'Presupuesto')+' - '+String(b.name||'Trabajo'));
    pdf.setSubject(work?'Relación del trabajo e importes registrados':'Trabajos, materiales y mano de obra');
    newPage();paragraph(b.name||'Trabajo por concretar',{font:bold,size:17,gap:9});
    paragraph('Cliente: '+(b.client||'Por concretar'),{size:10});
    const documentDate=options.documentDate||String(b.updatedAt||b.createdAt||new Date().toISOString()).slice(0,10);
    paragraph('Referencia: '+(style.reference||String(b.id||'Borrador'))+'  |  Fecha: '+date(documentDate),{size:8.5,color:muted});
    if(style.address)paragraph('Ubicación: '+style.address,{size:9,color:muted});
    if(work){paragraph('Horas realizadas: '+(Number.isFinite(options.actualHours)&&options.actualHours>0?options.actualHours+' h':'No registradas'),{size:9,color:muted});}
    else{
      paragraph(b.timeUnit==='dias'?Number(b.timeQty||0)+' día(s) previstos · '+Number(b.hoursPerDay??8)+' h/día · '+Quote.hours(b)+' horas en total':Quote.hours(b)+' horas previstas',{size:9,color:muted});
      paragraph('Inicio previsto: '+date(b.start)+(b.end?'  |  Fin previsto: '+date(b.end):'')+(style.validDays?'  |  Validez: '+style.validDays+' días':''),{size:9,color:muted});
    }
    section('01',work?'Trabajos realizados':'Trabajos a realizar');
    String(b.workDescription||b.name||'Trabajo por concretar').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).forEach((job,i)=>paragraph((i+1)+'. '+job,{size:10,gap:4}));
    section('02',work?'Materiales acordados':'Materiales previstos');
    if((b.items||[]).length){tableHeader();b.items.forEach(materialRow);y-=8;}else paragraph('Sin materiales desglosados.',{size:9,color:muted});
    section('03','Resumen económico');amountRow('Mano de obra',calc.labor);amountRow(work?'Materiales acordados':'Materiales / costes previstos (aproximado)',calc.materials);
    if(calc.travel.total)amountRow('Desplazamiento',calc.travel.total);
    const includeContingency=options.mode!=='base';
    if(includeContingency&&calc.contingency)amountRow('Imprevistos ('+Number(b.contingencyPct||0)+'% sobre costes)',calc.contingency);
    const calculatedTotal=includeContingency?calc.recommended:calc.base;
    const total=Number.isFinite(options.agreedTotal)&&options.agreedTotal>=0?Math.round(options.agreedTotal*100)/100:calculatedTotal;
    const adjustment=Math.round((total-calculatedTotal)*100)/100;
    if(adjustment)amountRow('Otros ajustes del importe acordado',adjustment);
    ensure(86);y-=8;page.drawRectangle({x:margin,y:y-53,width:cw,height:53,color:accent});
    text(work?'TOTAL DEL TRABAJO':'TOTAL PRESUPUESTADO',margin+14,y-31,10,bold,onAccent);
    right(money(total),width-margin-14,y-34,23,bold,onAccent,195);y-=68;
    paragraph('No se han añadido impuestos automáticamente.',{size:8.5,color:muted});
    if(work&&Number.isFinite(options.collected)){
      amountRow('Cobrado / abonos registrados',options.collected);amountRow('Pendiente de cobrar',Math.max(0,Math.round((total-options.collected)*100)/100));
      if(options.collected>total)amountRow('Cobrado de más',Math.round((options.collected-total)*100)/100);
    }
    const missing=(b.items||[]).filter(i=>Number(i.qty)>0&&!Number(i.unitPrice)).length;
    if(missing)paragraph('Pendiente de valorar: '+missing+' material(es) tienen precio 0 €. Revisar los importes.',{size:9,color:muted});
    if(style.paymentTerms||b.notes){section('04','Condiciones y observaciones');if(style.paymentTerms)paragraph(style.paymentTerms,{size:9});if(b.notes)paragraph(b.notes,{size:9});}
    paragraph(work?'Documento de trabajo. No acredita por sí solo el pago ni sustituye una factura.':'Los trabajos adicionales deberán valorarse y acordarse antes de realizarlos.',{size:8.5,color:muted,gap:4});
    return finish();
  }
  async function download(b,settings,options={}){
    const bytes=await create(JSON.parse(JSON.stringify(b)),settings,options);
    const blob=new Blob([bytes],{type:'application/pdf'}),url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download=(options.type==='receipt'?'Recibo-'+String(options.receipt?.reference||'')+'-':options.type==='work'?'Trabajo-realizado-':'Presupuesto-')+String(b.name||'trabajo').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,80)+'.pdf';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  return Object.freeze({create,download});
});
