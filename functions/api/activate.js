import { json, CORS, cleanCode, cleanDev, dec, sig, dayToDate, today, secretOf } from '../../lib/lic.js';
export const onRequestOptions = () => new Response(null, { headers: CORS });
export async function onRequestPost({ request, env }) {
  const secret = secretOf(env);
  if (!secret) return json({ ok: false, msg: 'خدمة التفعيل للحين ما تجهّزت' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  const dev = cleanDev(b.dev), code = cleanCode(b.code);
  if (dev.length < 8 || code.length !== 12) return json({ ok: false, msg: 'الكود غلط، تأكد منه' });
  const day = dec(code.slice(0, 3));
  if (day < 0 || (await sig(secret, dev, day)) !== code.slice(3)) return json({ ok: false, msg: 'الكود غلط أو مو لهذي الشاشة' });
  if (day < today()) return json({ ok: false, msg: 'الكود منتهي من ' + dayToDate(day) });
  return json({ ok: true, exp: dayToDate(day) });
}
