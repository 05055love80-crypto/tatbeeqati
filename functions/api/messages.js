import { out, opts, who, cc, clip, body } from '../../lib/db.js';
export const onRequestOptions = opts;
const pw = v => { v = String(v || ''); try { v = decodeURIComponent(v) } catch (e) {} return v.trim() };
// ينشئ جدول الرسائل لو ما كان موجود (القاعدة الجديدة بعد نقل الموقع كانت بدونه)
const ready = db => db.prepare('CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, app TEXT, name TEXT, reach TEXT, body TEXT, cc TEXT, ip TEXT, t INTEGER)').run();
const safe = f => async c => { try { return await f(c) } catch (e) { return out({ ok: false, error: 'db', msg: String(e && e.message || e).slice(0, 200) }, 500) } };
// إشعار على جوال أبو نواف (تطبيق ntfy) — بدون نص الرسالة ولا معلومات المرسل
const TOPIC = 'abunawaf-msg-7832b250393b';
const KN = { idea: '💡 اقتراح', bug: '🐞 مشكلة', other: '💬 رسالة' };
const notify = (env, kind, app) => fetch('https://ntfy.sh/', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ topic: env.NTFY_TOPIC || TOPIC, title: '📩 رسالة جديدة في موقعك', message: (KN[kind] || '💬 رسالة') + (app ? ' · ' + app : '') + ' — اضغط عشان تفتح صفحة الإدارة', click: 'https://tatbeeqati-app.pages.dev/admin?inbox=1', tags: ['envelope'] })
}).catch(() => {});
const admin = (request, env) => env.ADMIN_PASS && pw(request.headers.get('X-Pass')) === String(env.ADMIN_PASS).trim();
// يرسل الزائر رسالة
export const onRequestPost = safe(async ({ request, env, waitUntil }) => {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  await ready(env.DB);
  const b = await body(request);
  const kind = ['idea', 'bug', 'other'].includes(b.kind) ? b.kind : 'other';
  const text = clip(b.body, 1500);
  if (text.length < 3) return out({ ok: false, error: 'empty' });
  const w = await who(request);
  const recent = await env.DB.prepare('SELECT count(*) n FROM messages WHERE ip=? AND t>?').bind(w, Date.now() - 600e3).first();
  if (recent.n >= 5) return out({ ok: false, error: 'slow' });
  await env.DB.prepare('INSERT INTO messages(kind,app,name,reach,body,cc,ip,t) VALUES(?,?,?,?,?,?,?,?)')
    .bind(kind, clip(b.app, 40), clip(b.name, 40), clip(b.reach, 80), text, cc(request), w, Date.now()).run();
  const n = notify(env, kind, clip(b.app, 40));
  if (waitUntil) waitUntil(n); else await n;
  return out({ ok: true });
});
// صندوق الرسائل (لك بس، بكلمة السر)
export const onRequestGet = safe(async ({ request, env }) => {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!admin(request, env)) return out({ ok: false, error: 'pass' }, 403);
  await ready(env.DB);
  const r = await env.DB.prepare('SELECT id,kind,app,name,reach,body,cc,t FROM messages ORDER BY t DESC LIMIT 300').all();
  return out({ ok: true, items: r.results });
});
export const onRequestDelete = safe(async ({ request, env }) => {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!admin(request, env)) return out({ ok: false, error: 'pass' }, 403);
  const id = parseInt(new URL(request.url).searchParams.get('id'), 10);
  await env.DB.prepare('DELETE FROM messages WHERE id=?').bind(id).run();
  return out({ ok: true });
});
