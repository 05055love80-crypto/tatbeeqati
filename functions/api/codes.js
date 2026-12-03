// سجل الأكواد لصفحة الإدارة (بكلمة السر بس) • برمجة أبو نواف
import { out, opts } from '../../lib/db.js';
import { codesReady } from '../../lib/codes.js';
export const onRequestOptions = opts;
const pw = v => { v = String(v || ''); try { v = decodeURIComponent(v) } catch (e) {} return v.trim() };
export async function onRequestGet({ request, env }) {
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
}
