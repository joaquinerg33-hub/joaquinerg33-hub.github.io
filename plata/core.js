// Lector de avisos: recibe un correo y devuelve un movimiento, {need:1} si falta el cuerpo, o null si no es un movimiento.
const Core=(()=>{
const CATS=['Salidas / comidas','Supermercado','Gasolina','Auto y movilidad','Suscripciones','Compras','Personales','Regalos','Viajes','Estudios','Inglés','Gimnasio','Línea celular','Seguro vehicular','Otros'];
const RULES=[
[/ANTHROPIC|HBOMAX|PARAMOUNT|SPOTIFY|NETFLIX|DISNEY|RAPPI PR|GOOGLE|APPLE\.COM|YOUTUBE/i,'mio','Suscripciones'],
[/PEAJE|APPARKA|LA RAMBLA|COCHERA|ESTACIONAM|LOS PORTALES/i,'mio','Auto y movilidad'],
[/VENDOMATICA|VEND TIENDA|LISTO |KFC|RAPPI|MILANESAN|BOCASION|SAN ANTONIO|SOUMA|RESTAUR|CAFE|STARBUCKS|MCDONALD|BEMBOS/i,'mio','Salidas / comidas'],
[/SERVICENTRO|ESTACION DE SERV|\bES FERRERO|PRIMAX|REPSOL|PETROPERU|PECSA/i,'mio','Gasolina'],
[/WONG|VIVANDA|PLAZA VEA|TOTTUS|TAMBO|OXXO|MASS /i,'mio','Supermercado'],
[/CE PUCP/i,'mio','Inglés'],[/SPORT LIFE/i,'mio','Gimnasio'],[/^CLARO/i,'mio','Línea celular'],[/LA POSITIVA/i,'mio','Seguro vehicular'],
[/UPC/i,'mio','Estudios'],[/SAT - LIMA/i,'mio','Auto y movilidad',1],
[/PLAYSTATION|ARAMIS SALON/i,'mio','Personales'],[/UNDER ARMOUR|MINISO|LUNA COTTON|TEMU|RIPLEY/i,'mio','Compras'],
[/^INTERBANK$/i,'no','Pago de otra tarjeta'],
[/MAKRO|SODIMAC|PROMART|MAESTRO|CASSINELLI|CASS |FERROBELL|AIRBNB/i,'revisar','','empresa'],
[/LATAM|SKY AIR|JETSMART/i,'revisar','Viajes','mio']];
const N=s=>{s=String(s).replace(/\s/g,'');return +s.replace(/,/g,'')};
const loc=d=>{const x=new Date(new Date(d).getTime()-5*36e5).toISOString();return{f:x.slice(0,10),h:x.slice(11,16)}};
const key=c=>{c=String(c).toUpperCase();if(/AIRBNB/.test(c))return'AIRBNB';return c.normalize('NFD').replace(/[^A-Z]/g,'').slice(0,16)||'X'};
const cls=(c,reglas)=>{const r=reglas&&reglas[key(c)];if(r)return{e:r.e,cat:r.cat||''};for(const x of RULES)if(x[0].test(c))return{e:x[1],cat:x[2],...(x[3]===1?{ft:true}:x[3]?{sg:x[3]}:{})};return{e:'revisar',cat:''}};
function parse(m,reglas,tc){
 const su=m.subject||'',sn=m.snippet||'',from=(m.sender||'').toLowerCase(),b=m.body&&m.body.replace(/[*|]/g,' ').replace(/\s+/g,' ');
 const mk=(cur,a,c,via,x)=>{a=N(a);if(!(a>=1))return null;const us=/\$/.test(cur);c=c.trim().replace(/\.+$/,'').trim().slice(0,60);return{...loc(m.date),m:Math.round(a*(us?tc:1)*100)/100,...(us?{us:a}:{}),c,via,src:'mail',...cls(c,reglas),...x}};
 let r;const A='(S\\/|US\\$|\\$)\\s*([\\d,]+\\.\\d{2})';
 if(from.includes('notificacionesbcp')){
  if(/^Realizaste un consumo/.test(su)){r=sn.match(new RegExp('consumo de '+A+' con tu Tarjeta de (Cr\u00e9dito|D\u00e9bito) BCP en (.+?)\\.? Por tu'));if(!r)return b?null:{need:1};const pl=/^PLIN-/.test(r[4]);return mk(r[1],r[2],r[4],pl?'Plin':'BCP '+r[3].toLowerCase())}
  if(/Pago de Tarjeta de Cr|Pago Dirigido/i.test(su)){r=sn.match(new RegExp(A));return r&&mk(r[1],r[2],'Pago de tarjeta BCP','BCP',{e:'no',cat:'Pago de tarjeta'})}
  if(/Entre mis Cuentas/i.test(su)){r=sn.match(new RegExp(A));return r&&mk(r[1],r[2],'Entre mis cuentas','BCP',{e:'no',cat:'Traspaso'})}
  if(/dep\u00f3sito/i.test(su)){r=sn.match(new RegExp(A));return r&&mk(r[1],r[2],'Dep\u00f3sito en cajero','BCP',{e:'revisar',cat:'',sg:'ingreso',per:true})}
  if(/PAGO DE SERVICIO/i.test(su)){if(!b)return{need:1};r=b.match(new RegExp('Empresa: (.+?) Servicio: (.+?) Titular.*?Monto total: '+A));if(!r)return null;const o=mk(r[3],r[4],r[1],/Tarjeta de cr/i.test(b)?'BCP cr\u00e9dito':'BCP',{nota:r[2].slice(0,80)});if(o&&b.includes('20562666231'))Object.assign(o,{e:'empresa',cat:''});return o}
  if(/Transferencia a (Terceros|Otros)/i.test(su)){if(!b)return{need:1};r=b.match(new RegExp(A));const w=b.match(/Enviado a ([A-Za-z\u00c0-\u00ff. ]+)/),t=b.match(/Mensaje (.*?) ?Canal/);return r&&mk(r[1],r[2],w?w[1]:'Transferencia','Transferencia BCP',{e:'revisar',cat:'',per:true,...(t&&t[1].trim()?{nota:t[1].trim().slice(0,80)}:{}),...(t&&/servicio|obra|grua|material/i.test(t[1])?{sg:'empresa'}:{})})}
  return null}
 if(from.includes('bancoripley')){r=(b||sn).match(new RegExp('por '+A+', en (.+?)\\. El'));if(!r)return b?null:{need:1};return mk(r[1],r[2],r[3],'Ripley cr\u00e9dito')}
 if(from==='notificaciones@yape.pe'){if(!/yapeo/i.test(su))return null;if(!b)return{need:1};r=b.match(new RegExp('Monto de yapeo\\s*'+A));const w=b.match(/Nombre del Beneficiario (.+?) N[\u00ba\u00b0]/);return r&&mk(r[1],r[2],w?w[1]:'Yapeo','Yape',{e:'revisar',cat:'',per:true})}
 if(from.includes('scotiabank')&&/Transferencia a otro banco/i.test(su)){if(!b)return{need:1};r=b.match(/Monto enviado:\s*(S\/|US\$|\$)\s*([\d,]+\.\d{2})/);return r&&mk(r[1],r[2],'Transferencia a otro banco','Scotiabank',{e:'revisar',cat:'',per:true})}
 return null}
return{CATS,parse,key,cls}})();
if(typeof module!=='undefined')module.exports=Core;
