// Lee solo los avisos de tus bancos y los envía a tu app. No borra ni envía correos.
// 1) Elige la función "activar" arriba y toca Ejecutar. 2) Acepta el permiso. Queda revisando cada 5 minutos.
const DE = 'from:(notificaciones@notificacionesbcp.com.pe OR alerta-autorizaciones@notificaciones.bancoripley.com.pe OR notificaciones@yape.pe OR bancadigital@scotiabank.com.pe)';

function activar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  PropertiesService.getScriptProperties().deleteAllProperties();
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(5).create();
  revisar();
}

function revisar() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const P = PropertiesService.getScriptProperties(), ult = +P.getProperty('ult') || 0, primera = !ult, ini = Date.now();
    let vistos = JSON.parse(P.getProperty('vistos') || '[]');
    const desde = primera ? new Date('2026-11-01T05:00:00Z') : new Date(ult - 36e5);
    const M = [];
    for (let i = 0; i < 500; i += 50) {
      const h = GmailApp.search(DE + ' after:' + Math.floor(desde / 1000), i, 50);
      GmailApp.getMessagesForThreads(h).forEach(a => a.forEach(m => { if (m.getDate() >= desde && !vistos.includes(m.getId())) M.push(m); }));
      if (h.length < 50) break;
    }
    if (M.length) {
      const t = entrar_(), cfg = leer_(t, 'config/app') || {}, reglas = {};
      lista_(t, 'reglas').forEach(r => reglas[r.id] = r);
      let nuevos = 0;
      M.forEach(m => {
        const r = movimiento_(m, reglas, +cfg.tc || 3.5);
        if (r) {
          if (cfg.auto === false && r.e === 'mio') { r.e = 'revisar'; r.sg = 'mio'; }
          if (crear_(t, m.getId(), r) && r.e !== 'no') nuevos++;
        }
        vistos.push(m.getId());
      });
      if (nuevos && !primera) avisar_(t);
      guardarSync_(t, ini);
    } else if (ini - (+P.getProperty('sync') || 0) > 36e5) { guardarSync_(entrar_(), ini); }
    P.setProperties({ ult: String(ini), vistos: JSON.stringify(vistos.slice(-300)) });
  } finally { lock.releaseLock(); }
}

function movimiento_(m, reglas, tc) {
  const limpio = s => s.replace(/[*|]/g, ' ').replace(/\s+/g, ' ').trim();
  const de = (m.getFrom().match(/<([^>]+)>/) || [0, m.getFrom()])[1];
  const probar = txt => { const s = limpio(txt); return Core.parse({ subject: m.getSubject(), sender: de, date: m.getDate(), snippet: s, body: s || ' ' }, reglas, tc); };
  let r = probar(m.getPlainBody() || '');
  if (!r || r.need) r = probar((m.getBody() || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í').replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú').replace(/&ntilde;/g, 'ñ').replace(/&amp;/g, '&'));
  return r && !r.need ? r : null;
}

// ---- Firestore ----
const RAIZ_ = () => 'https://firestore.googleapis.com/v1/projects/' + YO.p + '/databases/(default)/documents/u/' + YO.u + '/';
function pedir_(url, t, o) {
  const r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + t } }, o || {}));
  return { s: r.getResponseCode(), j: JSON.parse(r.getContentText() || '{}') };
}
function entrar_() {
  const r = pedir_('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + YO.k, '', { method: 'post', contentType: 'application/json', headers: {}, payload: JSON.stringify({ email: YO.c, password: YO.s, returnSecureToken: true }) });
  if (!r.j.idToken) throw new Error('No pude entrar a tu app. Copia el código otra vez desde Perfil.');
  return r.j.idToken;
}
const aF_ = o => { const f = {}; Object.keys(o).forEach(k => { const v = o[k]; if (v === undefined || v === null) return; f[k] = typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : { stringValue: String(v) }; }); return { fields: f }; };
const deF_ = d => { const o = { id: d.name.split('/').pop() }; Object.keys(d.fields || {}).forEach(k => { const v = d.fields[k]; o[k] = 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : v.stringValue; }); return o; };
function leer_(t, p) { const r = pedir_(RAIZ_() + p, t); return r.s === 200 ? deF_(r.j) : null; }
function lista_(t, c) { return (pedir_(RAIZ_() + c + '?pageSize=300', t).j.documents || []).map(deF_); }
function crear_(t, id, o) {
  const r = pedir_(RAIZ_() + 'mov?documentId=' + id, t, { method: 'post', contentType: 'application/json', payload: JSON.stringify(aF_(o)) });
  if (r.s !== 200 && r.s !== 409) throw new Error('No pude guardar un gasto (' + r.s + '). Lo intento en 5 minutos.');
  return r.s === 200;
}
function guardarSync_(t, ms) {
  pedir_(RAIZ_() + 'config/sync', t, { method: 'patch', contentType: 'application/json', payload: JSON.stringify(aF_({ last: ms })) });
  PropertiesService.getScriptProperties().setProperty('sync', String(ms));
}

// ---- Avisos al iPhone (Web Push, firma VAPID) ----
function avisar_(t) {
  lista_(t, 'push').forEach(s => {
    const aud = s.url.match(/^https:\/\/[^/]+/)[0];
    const r = UrlFetchApp.fetch(s.url, { method: 'post', muteHttpExceptions: true, headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + firmar_({ aud: aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'mailto:' + YO.m }) + ', k=' + YO.pub } });
    if ([404, 410].includes(r.getResponseCode())) pedir_(RAIZ_() + 'push/' + s.id, t, { method: 'delete' });
  });
}
const u8_ = b => b.map(x => x & 255);
const web_ = b => Utilities.base64EncodeWebSafe(b).replace(/=+$/, '');
const sha_ = b => u8_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b));
const num_ = b => BigInt('0x' + b.map(x => (x & 255).toString(16).padStart(2, '0')).join(''));
const by_ = n => { const h = n.toString(16).padStart(64, '0'), r = []; for (let i = 0; i < 64; i += 2) r.push(parseInt(h.substr(i, 2), 16)); return r; };
const firmado_ = b => b.map(x => x > 127 ? x - 256 : x);
function firmar_(datos) {
  const txt = web_(Utilities.newBlob(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).getBytes()) + '.' + web_(Utilities.newBlob(JSON.stringify(datos)).getBytes());
  const n = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const z = num_(sha_(Utilities.newBlob(txt).getBytes())), d = num_(u8_(Utilities.base64DecodeWebSafe(YO.d + '='.repeat((4 - YO.d.length % 4) % 4))));
  const semilla = firmado_(by_(d).concat(by_(z), u8_(Utilities.newBlob(Utilities.getUuid() + Utilities.getUuid()).getBytes())));
  const k = num_(sha_(semilla)) % (n - 1n) + 1n, r = punto_(k) % n, s = inv_(k, n) * (z + r * d) % n;
  return txt + '.' + web_(firmado_(by_(r).concat(by_(s))));
}
const mod_ = (a, m) => { const r = a % m; return r < 0n ? r + m : r; };
function inv_(a, m) { let x = [mod_(a, m), m], u = [1n, 0n]; while (x[0] > 1n) { const q = x[1] / x[0]; x = [x[1] - q * x[0], x[0]]; u = [u[1] - q * u[0], u[0]]; } return mod_(u[0], m); }
function punto_(k) {
  const p = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
  const G = [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
  const mas = (A, B) => { if (!A) return B; if (!B) return A; let l; if (A[0] === B[0]) { if (A[1] !== B[1]) return null; l = mod_((3n * A[0] * A[0] - 3n) * inv_(2n * A[1], p), p); } else l = mod_((B[1] - A[1]) * inv_(B[0] - A[0], p), p); const x = mod_(l * l - A[0] - B[0], p); return [x, mod_(l * (A[0] - x) - A[1], p)]; };
  let R = null, Q = G; while (k > 0n) { if (k & 1n) R = mas(R, Q); Q = mas(Q, Q); k >>= 1n; }
  return R[0];
}
