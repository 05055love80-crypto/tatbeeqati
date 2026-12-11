import { saveCode } from '../../lib/codes.js';
import { addRef } from '../../lib/refs.js';
import { json, CORS, cleanDev, enc, sig, dayToDate, licSecrets } from '../../lib/lic.js';
import { ppReady, pp, PRICE, CUR } from '../../lib/pp.js';
const BASE = Date.UTC(2026, 0, 1);
export const onRequestOptions = () => new Response(null, { headers: CORS });
// يأكد الدفع من باي بال نفسه، وبعدها يطلّع كود سنة مربوط برقم الشاشة
export async function onRequestPost({ request, env }) {
  const secret = (await licSecrets(env)).cur;
  if (!ppReady(env) || !secret) return json({ ok: false, msg: 'الدفع للحين ما تجهّز' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  const id = String(b.id || '').replace(/[^A-Z0-9]/gi, ''); if (!id) return json({ ok: false, msg: 'رقم الطلب ناقص' }, 400);
  let r = await pp(env, '/v2/checkout/orders/' + id + '/capture', 'POST');
  if (r.j.status !== 'COMPLETED') r = await pp(env, '/v2/checkout/orders/' + id, 'GET');
  const o = r.j, u = (o.purchase_units || [])[0] || {};
  // «معلّقة» (PENDING) تعني إن الفلوس انخصمت من العميل ووصلت حسابك بس باي بال حاجزها فترة، فنعطيه الكود
  const caps = (u.payments || {}).captures || [];
  const cap = caps.find(c => c.status === 'COMPLETED') || caps.find(c => c.status === 'PENDING');
  if (o.status !== 'COMPLETED' || !cap) return json({ ok: false, msg: 'الدفع ما اكتمل، أرسل رقم شاشتك ورقم العملية على تيك توك @azoozz1407 ونفعّلك' }, 402);
  if (cap.amount.currency_code !== CUR || parseFloat(cap.amount.value) < parseFloat(PRICE)) return json({ ok: false, msg: 'المبلغ ناقص' }, 402);
  const cidParts = String(u.custom_id || cap.custom_id || '').split('-');
  const dev = cleanDev(cidParts[0]), ref = cleanDev(cidParts[1] || ''); if (dev.length < 8) return json({ ok: false, msg: 'رقم الشاشة ناقص' }, 400);
  const paidDay = Math.floor((Date.parse(cap.create_time || o.create_time || Date.now()) - BASE) / 864e5);
  const day = paidDay + 365;
  const code = enc(day, 3) + await sig(secret, dev, day);
  const py = o.payer || {}, nm = py.name || {};
  await saveCode(env, { code, dev, exp: dayToDate(day), src: 'paypal', order_id: id + (cap.id ? ' / ' + cap.id : ''),
    payer: ((nm.given_name || '') + ' ' + (nm.surname || '')).trim(), email: py.email_address || '',
    amount: cap.amount.value, cur: cap.amount.currency_code, pstatus: cap.status });
  if (ref.length >= 8 && ref !== dev) await addRef(env, dev, ref);
  return json({ ok: true, code: code.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3'), exp: dayToDate(day), dev });
}
