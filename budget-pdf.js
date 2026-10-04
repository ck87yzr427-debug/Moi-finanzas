(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./quote-core.js'),()=>Promise.resolve(require('./vendor/pdf-lib-1.17.1.min.js')));
  else {
    let loading;
    root.MoiBudgetPdf=factory(root.MoiQuote,()=>{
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
})(typeof globalThis!=='undefined'?globalThis:this,function(Quote,loadLibrary){
  'use strict';
  const money=value=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(value).replace(/\u00a0/g,' ');
  const date=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):String(value||'Por concretar');
  async function create(b,settings={},options={}){
    const {PDFDocument,StandardFonts,rgb}=await loadLibrary();
    const pdf=await PDFDocument.create();
    const normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
    const c=Quote.calculate(b,settings),margin=46,width=595.28,height=841.89,contentWidth=width-2*margin;
    const ink=rgb(.09,.15,.21),muted=rgb(.36,.41,.46),accent=rgb(.05,.38,.40),line=rgb(.84,.88,.90);
    let page,y;
    const safe=value=>Array.from(String(value??'').normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f]/g,'').replace(/[\u2010-\u2015]/g,'-')).map(ch=>{try{normal.encodeText(ch);return ch;}catch{return '?';}}).join('');
    function newPage(){
      page=pdf.addPage([width,height]);y=height-100;
      page.drawText('PRESUPUESTO',{x:margin,y:height-72,size:21,font:bold,color:ink});
      page.drawLine({start:{x:margin,y:height-83},end:{x:width-margin,y:height-83},thickness:1,color:line});
    }
    function ensure(space){if(y-space<60)newPage();}
    function wrap(value,font,size,maxWidth){
      const lines=[];
      for(const raw of String(value??'').split(/\r?\n/)){
        let current='';
        for(const word of safe(raw).split(/\s+/).filter(Boolean)){
          const candidate=current?current+' '+word:word;
          if(font.widthOfTextAtSize(candidate,size)<=maxWidth){current=candidate;continue;}
          if(current){lines.push(current);current='';}
          for(const ch of word){if(current&&font.widthOfTextAtSize(current+ch,size)>maxWidth){lines.push(current);current='';}current+=ch;}
        }
        lines.push(current);
      }
      return lines;
    }
    function paragraph(value,{font=normal,size=11,color=ink,indent=0,gap=6}={}){
      const lines=wrap(value,font,size,contentWidth-indent),blockHeight=lines.length*(size+5)+gap;
      if(blockHeight<=height-160)ensure(blockHeight);
      for(const text of lines){
        ensure(size+5);if(text)page.drawText(text,{x:margin+indent,y:y-size,size,font,color});y-=size+5;
      }
      y-=gap;
    }
    function section(title){ensure(60);y-=10;paragraph(title,{font:bold,size:12,color:accent,gap:8});}
    function amountRow(label,amount){
      const labels=wrap(label,normal,11,contentWidth-170),space=Math.max(1,labels.length)*16+14;ensure(space);
      const top=y;
      labels.forEach((label,index)=>page.drawText(label,{x:margin,y:top-12-index*16,size:11,font:normal,color:ink}));
      const value=safe(money(amount));const size=Math.min(12,165/bold.widthOfTextAtSize(value,1));
      page.drawText(value,{x:width-margin-bold.widthOfTextAtSize(value,size),y:top-12,size,font:bold,color:ink});
      y-=space;page.drawLine({start:{x:margin,y:y+4},end:{x:width-margin,y:y+4},thickness:.6,color:line});
    }
    pdf.setTitle('Presupuesto - '+String(b.name||'Trabajo'));pdf.setSubject('Trabajos previstos, materiales y mano de obra');
    newPage();
    paragraph(b.name||'Trabajo por concretar',{font:bold,size:17});
    paragraph('Cliente: '+(b.client||'Por concretar'),{size:11});
    paragraph('Referencia: '+String(b.id||'Borrador')+'  |  Fecha: '+date(String(b.updatedAt||b.createdAt||new Date().toISOString()).slice(0,10)),{size:9,color:muted});
    section('TRABAJOS A REALIZAR');
    const jobs=String(b.workDescription||b.name||'Trabajo por concretar').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    jobs.forEach((job,i)=>paragraph((i+1)+'. '+job,{size:11,gap:5}));
    section('PLANIFICACIÓN PREVISTA');
    const quantity=Number(b.timeQty||0),hours=Quote.hours(b);
    paragraph(b.timeUnit==='dias'?quantity+' día(s) previstos · '+Number(b.hoursPerDay??8)+' h/día · '+hours+' horas en total':hours+' horas previstas');
    paragraph('Inicio: '+date(b.start)+(b.end?'  |  Fin previsto: '+date(b.end):''),{size:10,color:muted});
    section('DESGLOSE ECONÓMICO');
    amountRow('Mano de obra',c.labor);
    amountRow('Materiales / costes previstos (aproximado)',c.materials);
    if(c.travel.total)amountRow('Desplazamiento previsto',c.travel.total);
    const includeContingency=options.mode!=='base';
    if(includeContingency&&c.contingency)amountRow('Imprevistos ('+Number(b.contingencyPct||0)+'% sobre costes)',c.contingency);
    const calculatedTotal=includeContingency?c.recommended:c.base;
    const total=Number.isFinite(options.agreedTotal)&&options.agreedTotal>=0?Math.round(options.agreedTotal*100)/100:calculatedTotal;
    const adjustment=Math.round((total-calculatedTotal)*100)/100;
    if(adjustment)amountRow('Otros ajustes del importe acordado',adjustment);
    ensure(82);y-=10;
    page.drawRectangle({x:margin,y:y-52,width:contentWidth,height:52,color:ink});
    page.drawText('TOTAL PRESUPUESTADO',{x:margin+14,y:y-31,size:11,font:bold,color:rgb(1,1,1)});
    const totalText=safe(money(total)),totalSize=Math.min(20,190/bold.widthOfTextAtSize(totalText,1));
    page.drawText(totalText,{x:width-margin-14-bold.widthOfTextAtSize(totalText,totalSize),y:y-32,size:totalSize,font:bold,color:rgb(1,1,1)});y-=68;
    paragraph('Materiales incluidos en el total. El importe de mano de obra corresponde al trabajo previsto.',{size:9,color:muted});
    const missing=(b.items||[]).filter(i=>Number(i.qty)>0&&!Number(i.unitPrice)).length;
    if(missing)paragraph('Pendiente de valorar: '+missing+' material(es) tienen precio 0 €. Revisar el total antes de aceptar.',{size:9,color:muted});
    if(b.notes){section('OBSERVACIONES');paragraph(b.notes,{size:10});}
    paragraph('Presupuesto orientativo sujeto al alcance y a las cantidades indicadas. No se han añadido impuestos automáticamente.',{size:9,color:muted});
    const pages=pdf.getPages();pages.forEach((p,i)=>{
      p.drawLine({start:{x:margin,y:43},end:{x:width-margin,y:43},thickness:.6,color:line});
      p.drawText('Presupuesto',{x:margin,y:28,size:8,font:normal,color:muted});
      const label=(i+1)+' / '+pages.length;p.drawText(label,{x:width-margin-normal.widthOfTextAtSize(label,8),y:28,size:8,font:normal,color:muted});
    });
    return pdf.save();
  }
  async function download(b,settings,options){
    const bytes=await create(JSON.parse(JSON.stringify(b)),settings,options);
    const blob=new Blob([bytes],{type:'application/pdf'}),url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download='Presupuesto-'+String(b.name||'trabajo').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,80)+'.pdf';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  return Object.freeze({create,download});
});
