/* Conta i voti di «Fate voi». Va in api/fatevoi.js su Vercel.
   Impostazioni su Vercel, mai nel repo: KV_REST_API_URL e KV_REST_API_TOKEN (le mette l'archivio Upstash Redis), REGIA (la chiave di chi conduce).
   Tutto scade dopo un giorno. Di chi vota si tiene solo un numero a caso creato dal suo telefono. */
const { timingSafeEqual, createHash } = require('crypto');
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const GIORNO = 86400;
const redis = async comandi => {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(comandi) });
  if (!r.ok) throw new Error('archivio ' + r.status);
  return (await r.json()).map(x => x.result);
};
const uguali = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
const intero = (x, max) => Number.isInteger(x) && x >= 0 && x < max;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // lo schermo grande è un file aperto sul computer della sala: chiama da un'altra origine
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      if (req.query.conti !== undefined) {
        const q = Number(req.query.conti);
        if (!intero(q, 10)) return res.status(400).json({ errore: 'domanda' });
        const [v] = await redis([['HVALS', 'fv:v:' + q]]);
        const conti = [0, 0, 0];
        for (const x of v || []) if (conti[x] !== undefined) conti[x]++;
        return res.status(200).json({ conti });
      }
      const [s] = await redis([['GET', 'fv:stato']]);
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1'); // una lettura al secondo per tutta la sala
      return res.status(200).json(s ? JSON.parse(s) : { m: 'nero' });
    }
    if (req.method !== 'POST') return res.status(405).json({ errore: 'metodo' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (b.stato) {
      if (!process.env.REGIA || !uguali(b.chiave, process.env.REGIA)) return res.status(403).json({ errore: 'chiave' });
      const testo = JSON.stringify(b.stato);
      if (testo.length > 2000) return res.status(400).json({ errore: 'troppo lungo' });
      const c = [['SET', 'fv:stato', testo, 'EX', GIORNO]];
      if (b.azzera) c.push(['DEL', ...[...Array(10)].map((_, q) => 'fv:v:' + q)]);
      await redis(c);
      return res.status(200).json({ ok: 1 });
    }
    if (!/^[a-f0-9]{24}$/.test(b.id) || !intero(b.q, 10) || !intero(b.v, 3)) return res.status(400).json({ errore: 'voto' });
    const [s, quanti] = await redis([['GET', 'fv:stato'], ['HLEN', 'fv:v:' + b.q]]);
    if (quanti > 2000) return res.status(429).json({ errore: 'troppi voti' });
    const st = s ? JSON.parse(s) : {};
    if (st.m !== 'voto' || st.q !== b.q || b.v >= st.s.length) return res.status(409).json({ errore: 'votazione chiusa' });
    await redis([['HSET', 'fv:v:' + b.q, b.id, String(b.v)], ['EXPIRE', 'fv:v:' + b.q, GIORNO]]);
    return res.status(200).json({ ok: 1 });
  } catch (e) { return res.status(500).json({ errore: 'servizio' }); }
};
