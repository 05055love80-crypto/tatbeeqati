// سجل الأكواد لصفحة الإدارة (بكلمة السر بس) • برمجة أبو نواف
import { out, opts } from '../../lib/db.js';
import { codesReady } from '../../lib/codes.js';
import { cleanCode } from '../../lib/lic.js';
export const onRequestOptions = opts;
const safe = f => async c => { try { return await f(c) } catch (e) { return out({ ok: false, error: 'db', msg: String(e && e.message || e).slice(0, 200) }, 500) } };
const pw = v => { v = String(v || ''); try { v = decodeURIComponent(v) } catch (e) {} return v.trim() };
export const onRequestGet = safe(async ({ request, env }) => {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!env.ADMIN_PASS || pw(request.headers.get('X-Pass')) !== String(env.ADMIN_PASS).trim()) return out({ ok: false, error: 'pass' }, 403);
  await codesReady(env.DB);
  const codes = (await env.DB.prepare('SELECT * FROM codes ORDER BY COALESCE(act_t,t) DESC LIMIT 300').all()).results;
  // شاشات مشتركة قبل ما نبدأ السجل (ما نعرف كودها)
  let old = [];
  try {
    old = (await env.DB.prepare(`SELECT dev,first,last,cc FROM installs WHERE sub=1
      AND NOT EXISTS (SELECT 1 FROM codes c WHERE c.act_t IS NOT NULL AND substr(installs.dev,1,16)=c.dev) ORDER BY last DESC`).all()).results;
  } catch (e) {}
  return out({ ok: true, codes, old });
});

// إيقاف كود أو ترجيعه (بكلمة السر بس)
export async function onRequestPost({ request, env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  if (!env.ADMIN_PASS || pw(request.headers.get('X-Pass')) !== String(env.ADMIN_PASS).trim()) return out({ ok: false, error: 'pass' }, 403);
  let b = {}; try { b = await request.json() } catch (e) {}
  const code = cleanCode(b.code); if (code.length !== 12) return out({ ok: false, error: 'code' }, 400);
  await codesReady(env.DB);
  await env.DB.prepare('UPDATE codes SET revoked=? WHERE code=?').bind(b.revoke ? 1 : 0, code).run();
  // الشاشة اللي عليها الكود تنشال من «مشتركين» على طول
  if (b.revoke) { try { await env.DB.prepare("UPDATE installs SET sub=0 WHERE substr(dev,1,16)=(SELECT dev FROM codes WHERE code=?)").bind(code).run() } catch (e) {} }
  return out({ ok: true });
}
