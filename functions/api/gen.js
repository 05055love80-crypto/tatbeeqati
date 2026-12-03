import { saveCode } from '../../lib/codes.js';
import { json, CORS, cleanDev, enc, sig, dayToDate, today, secretOf } from '../../lib/lic.js';
export const onRequestOptions = () => new Response(null, { headers: CORS });
export async function onRequestPost({ request, env }) {
  const secret = secretOf(env);
  if (!secret) return json({ ok: false, msg: 'لازم تضيف كلمة السر ADMIN_PASS في إعدادات Cloudflare' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  if (String(b.pass || '').trim() !== String(secret).trim()) return json({ ok: false, msg: 'كلمة السر غلط' }, 403);
  const dev = cleanDev(b.dev);
  if (dev.length < 8) return json({ ok: false, msg: 'رقم الشاشة ناقص' });
  const days = Math.max(1, Math.min(3660, parseInt(b.days, 10) || 365));
  const day = today() + days;
  const code = enc(day, 3) + await sig(secret, dev, day);
  await saveCode(env, { code, dev, exp: dayToDate(day), src: 'manual' });
  return json({ ok: true, code: code.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3'), exp: dayToDate(day), dev });
}
