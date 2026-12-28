// Una sola forma de guardar: en Firebase si está configurado, si no en este teléfono.
import{firebaseConfig as C}from'./config.js';
export const nube=!!C.projectId;
const COL=['mov','cuotas','recs','reglas','config','push'];
let fb=null,uid=null,base=[];
const clean=o=>{const r={};for(const k in o)if(k!=='id'&&o[k]!==undefined)r[k]=o[k];return r};
const K='plata-datos';let L={};
const leeL=()=>{try{L=JSON.parse(localStorage.getItem(K))||{}}catch{L={}}for(const c of COL)L[c]??={}};
const oyen=[];const avisa=()=>{localStorage.setItem(K,JSON.stringify(L));for(const f of oyen)f()};
export async function iniciar(alCambiarSesion){
 if(!nube){leeL();alCambiarSesion({local:true});return}
 const v='https://www.gstatic.com/firebasejs/11.10.0/firebase-';
 const[a,b,c]=await Promise.all(['app','auth','firestore'].map(m=>import(v+m+'.js')));
 const app=a.initializeApp(C),auth=b.initializeAuth(app,{persistence:[b.indexedDBLocalPersistence,b.browserLocalPersistence]});let db;
 try{db=c.initializeFirestore(app,{localCache:c.persistentLocalCache()})}catch{db=c.getFirestore(app)}
 fb={...b,...c,auth,db};b.onAuthStateChanged(auth,u=>{uid=u?.uid||null;base.forEach(f=>f());base=[];alCambiarSesion(u)})}
export const entrar=(m,p)=>fb.signInWithEmailAndPassword(fb.auth,m,p);
export const registrar=(m,p)=>fb.createUserWithEmailAndPassword(fb.auth,m,p);
export const recuperar=m=>fb.sendPasswordResetEmail(fb.auth,m);
export const salir=()=>fb.signOut(fb.auth);
export const usuario=()=>fb?.auth.currentUser;
export function escuchar(c,f,mal){
 if(!nube){const g=()=>f(Object.entries(L[c]).map(([id,d])=>({id,...d})));oyen.push(g);g();return}
 const r=fb.collection(fb.db,'u',uid,c),q=c==='mov'?fb.query(r,fb.orderBy('f','desc'),fb.limit(1500)):r;
 base.push(fb.onSnapshot(q,s=>f(s.docs.map(d=>({id:d.id,...d.data()}))),mal))}
export async function poner(p,o){const[c,id]=p.split('/');o=clean(o);if(!nube){L[c][id]=o;avisa();return}fb.setDoc(fb.doc(fb.db,'u',uid,c,id),o).catch(e=>dispatchEvent(new CustomEvent('nosave',{detail:e})))}
export async function quitar(p){const[c,id]=p.split('/');if(!nube){delete L[c][id];avisa();return}fb.deleteDoc(fb.doc(fb.db,'u',uid,c,id)).catch(e=>dispatchEvent(new CustomEvent('nosave',{detail:e})))}
// Crea una cuenta auxiliar que solo puede agregar movimientos y con ella arma el script de Gmail.
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
export async function armarLector(publica){
 const r=new Uint8Array(18);crypto.getRandomValues(r);const pass=b64(r),correo='lector-'+uid.slice(0,8).toLowerCase()+Date.now().toString(36)+'@plata.app';
 const x=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+C.apiKey,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:correo,password:pass,returnSecureToken:true})}).then(r=>r.json());
 if(!x.localId)throw new Error(x.error?.message||'No se pudo crear el lector');
 const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),j=await crypto.subtle.exportKey('jwk',k.privateKey),pub=b64(await crypto.subtle.exportKey('raw',k.publicKey));
 await fb.setDoc(fb.doc(fb.db,'u',uid,'config','lector'),{uid:x.localId,pub});
 const[core,gs]=await Promise.all(['core.js','correo/lector.gs'].map(f=>fetch(f).then(r=>r.text())));
 const datos={u:uid,p:C.projectId,k:C.apiKey,c:correo,s:pass,d:j.d,pub,m:usuario().email};
 return`// Lector de Gmail de Plata. No compartas este texto: contiene tu llave personal.\nconst YO = ${JSON.stringify(datos)};\n\n${gs}\n\n${core}`}
