import { out, opts, who, cc, clip, body } from '../../lib/db.js';
export const onRequestOptions = opts;
const pw = v => { v = String(v || ''); try { v = decodeURIComponent(v) } catch (e) {} return v.trim() };
const admin = (request, env) => env.ADMIN_PASS && pw(request.headers.get('X-Pass')) === String(env.ADMIN_PASS).trim();
// يرسل الزائر رسالة
export async function onRequestPost({ request, env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  const b = await body(request);
  const kind = ['idea', 'bug', 'other'].includes(b.kind) ? b.kind : 'other';
  const text = clip(b.body, 1500);
  if (text.length < 3) return out({ ok: false, error: 'empty' });
  const w = await who(request);
  const recent = await env.DB.prepare('SELECT count(*) n FROM messages WHERE ip=? AND t>?').bind(w, Date.now() - 600e3).first();
  if (recent.n >= 5) return out({ ok: false, error: 'slow' });
  await env.DB.prepare('INSERT INTO messages(kind,app,name,reach,body,cc,ip,t) VALUES(?,?,?,?,?,?,?,?)')
    .bind(kind, clip(b.app, 40), clip(b.name, 40), clip(b.reach, 80), text, cc(request), w, Date.now()).run();
  return out({ ok: true });
}
// صندوق الرسائل (لك بس، بكلمة السر)
export async function onRequestGet({ request, env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!admin(request, env)) return out({ ok: false, error: 'pass' }, 403);
  const r = await env.DB.prepare('SELECT id,kind,app,name,reach,body,cc,t FROM messages ORDER BY t DESC LIMIT 300').all();
  return out({ ok: true, items: r.results });
}
export async function onRequestDelete({ request, env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!admin(request, env)) return out({ ok: false, error: 'pass' }, 403);
  const id = parseInt(new URL(request.url).searchParams.get('id'), 10);
  await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(id).run();
  return out({ ok: true });
}
