// Genera el Excel usando TU plantilla (plantilla.xlsx): conserva colores, barras de progreso,
// listas desplegables, tabla dinámica y formato. Solo reemplaza los datos desde la fila 8.
(function(root){
const colL=n=>{let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const colN=c=>{let n=0;for(const ch of c)n=n*26+ch.charCodeAt(0)-64;return n};
const kids=(e,name)=>Array.from(e.childNodes).filter(x=>x.localName===name);
function excelSerial(s){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?Math.round(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5)+25569:null}
function setCell(doc,c,v){
 Array.from(c.childNodes).forEach(k=>{if(['f','v','is'].includes(k.localName))c.removeChild(k)});c.removeAttribute('t');
 if(v===null||v===undefined||v==='')return;const ns=doc.documentElement.namespaceURI;
 if(typeof v==='number'){const e=doc.createElementNS(ns,'v');e.appendChild(doc.createTextNode(String(v)));c.appendChild(e)}
 else{c.setAttribute('t','inlineStr');const is=doc.createElementNS(ns,'is'),t=doc.createElementNS(ns,'t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.appendChild(doc.createTextNode(String(v)));is.appendChild(t);c.appendChild(is)}}
function cellOf(doc,row,col,styleFrom){const r=+row.getAttribute('r');let c=kids(row,'c').find(x=>x.getAttribute('r')===col+r);if(c)return c;
 c=doc.createElementNS(doc.documentElement.namespaceURI,'c');c.setAttribute('r',col+r);
 const st=styleFrom&&kids(styleFrom,'c').find(x=>x.getAttribute('r').replace(/\d+/,'')===col);if(st&&st.getAttribute('s'))c.setAttribute('s',st.getAttribute('s'));
 const after=kids(row,'c').find(x=>colN(x.getAttribute('r').replace(/\d+/,''))>colN(col));after?row.insertBefore(c,after):row.appendChild(c);return c}
function fillSheet(xml,rows,meta){
 const doc=new root.DOMParser().parseFromString(xml,'application/xml'),sd=doc.getElementsByTagName('sheetData')[0],R={};
 kids(sd,'row').forEach(n=>{R[+n.getAttribute('r')]=n});
 const last=Math.max(...Object.keys(R).map(Number)),tpl=R[9]||R[8],end=Math.max(last,7+rows.length);
 // contadores de la parte superior: ahora cuentan la columna STATUS (I)
 for(let r=2;r<=5;r++)if(R[r])['E','H'].forEach(col=>{const c=kids(R[r],'c').find(x=>x.getAttribute('r')===col+r),f=c&&kids(c,'f')[0];
  if(f){const m=/COUNTIF\(\s*[A-Z]+\d+:[A-Z]+\d+\s*,\s*([A-Z]+\d+)\s*\)/.exec(f.textContent);if(m){f.textContent='COUNTIF($I$8:$I$500,'+m[1]+')';kids(c,'v').forEach(v=>c.removeChild(v))}}});
 if(R[2]){const M={L:'$E$2',M:'$E$3',N:'$E$4',O:'$E$5',P:'$H$2',Q:'$H$3',R:'$H$4',S:'$H$5'};
  Object.keys(M).forEach(col=>{const c=cellOf(doc,R[2],col);Array.from(c.childNodes).forEach(k=>{if(k.localName==='f'||k.localName==='v')c.removeChild(k)});c.removeAttribute('t');
   const f=doc.createElementNS(doc.documentElement.namespaceURI,'f');f.appendChild(doc.createTextNode(M[col]));c.appendChild(f)})}
 if(R[1]){const c=kids(R[1],'c').find(x=>x.getAttribute('r')==='I1'),f=c&&kids(c,'f')[0];if(f){f.textContent='IFERROR(AVERAGEIF(J8:J500,">0"),0)';kids(c,'v').forEach(v=>c.removeChild(v))}}
 if(meta){if(R[2])setCell(doc,cellOf(doc,R[2],'J'),meta.date);if(R[4])setCell(doc,cellOf(doc,R[4],'J'),meta.by)}
 for(let r=8;r<=end;r++){let el=R[r];
  if(!el){el=tpl.cloneNode(true);el.setAttribute('r',String(r));kids(el,'c').forEach(c=>c.setAttribute('r',c.getAttribute('r').replace(/\d+/,'')+r));sd.appendChild(el);R[r]=el}
  const d=rows[r-8]||[];for(let i=0;i<14;i++){const col=colL(i+1),c=cellOf(doc,el,col,tpl),ts=kids(tpl,'c').find(x=>x.getAttribute('r').replace(/\d+/,'')===col);if(ts&&ts.getAttribute('s'))c.setAttribute('s',ts.getAttribute('s'));setCell(doc,c,d[i]===undefined?null:d[i])}}
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new root.XMLSerializer().serializeToString(doc).replace(/^<\?xml[^>]*\?>\s*/,'')}
async function buildXlsx(JSZip,templateBuf,sheets,meta){
 const z=await JSZip.loadAsync(templateBuf),P=new root.DOMParser();
 const wb=P.parseFromString(await z.file('xl/workbook.xml').async('string'),'application/xml'),rl=P.parseFromString(await z.file('xl/_rels/workbook.xml.rels').async('string'),'application/xml');
 const tg={};Array.from(rl.getElementsByTagName('Relationship')).forEach(r=>tg[r.getAttribute('Id')]=r.getAttribute('Target'));
 for(const s of Array.from(wb.getElementsByTagName('sheet'))){const name=s.getAttribute('name');if(!sheets[name])continue;
  let t=tg[s.getAttribute('r:id')];t=t.startsWith('/')?t.slice(1):'xl/'+t;
  z.file(t,fillSheet(await z.file(t).async('string'),sheets[name],meta))}
 // para que Excel recalcule todo y no marque errores al abrir
 z.remove('xl/calcChain.xml');
 let ct=await z.file('[Content_Types].xml').async('string');z.file('[Content_Types].xml',ct.replace(/<Override[^>]*calcChain[^>]*\/>/,''));
 let rx=await z.file('xl/_rels/workbook.xml.rels').async('string');z.file('xl/_rels/workbook.xml.rels',rx.replace(/<Relationship [^>]*calcChain[^>]*\/>/,''));
 let wx=await z.file('xl/workbook.xml').async('string');if(/<calcPr/.test(wx)&&!/fullCalcOnLoad/.test(wx))z.file('xl/workbook.xml',wx.replace(/<calcPr/,'<calcPr fullCalcOnLoad="1"'));
 for(const f of Object.keys(z.files).filter(f=>/^xl\/pivotCache\/pivotCacheDefinition\d+\.xml$/.test(f))){const x=await z.file(f).async('string');if(!/refreshOnLoad/.test(x))z.file(f,x.replace(/<pivotCacheDefinition /,'<pivotCacheDefinition refreshOnLoad="1" '))}
 return z.generateAsync({type:'uint8array',compression:'DEFLATE'})}
root.buildXlsx=buildXlsx;root.excelSerial=excelSerial;
})(typeof window!=='undefined'?window:globalThis);
