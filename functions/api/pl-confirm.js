import { saveCode } from '../../lib/codes.js';
import { addRef } from '../../lib/refs.js';
import { json, CORS, cleanDev, enc, sig, dayToDate, secretOf } from '../../lib/lic.js';
import { plReady, pl, PRICE_SAR, parseOrder } from '../../lib/pl.js';
const BASE = Date.UTC(2026, 0, 1);
export const onRequestOptions = () => new Response(null, { headers: CORS });
// يسأل بيلينك نفسه: الفاتورة اندفعت؟ لو إيه يطلّع كود سنة مربوط برقم الشاشة
export async function onRequestPost({ request, env }) {
  const secret = secretOf(env);
  if (!plReady(env) || !secret) return json({ ok: false, msg: 'الدفع بمدى للحين ما تجهّز' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  const tx = String(b.tx || '').replace(/[^0-9A-Za-z]/g, ''); if (!tx) return json({ ok: false, msg: 'رقم العملية ناقص' }, 400);
  let r;
  try { r = await pl(env, '/api/getInvoice/' + tx, 'GET'); }
  catch (e) { return json({ ok: false, msg: 'ما قدرت أكلم بيلينك، جرّب بعد شوي', wait: true }, 502); }
  const o = r.j || {};
  if (o.orderStatus !== 'Paid') {
    const err = (o.paymentErrors || []).slice(-1)[0];
    return json({ ok: false, wait: o.orderStatus === 'Pending' && !err,
      msg: err ? 'البطاقة ما قبلت الدفع: ' + (err.errorTitle || err.errorMessage || '') : (o.orderStatus === 'Canceled' ? 'الفاتورة انلغت، جرّب مرة ثانية' : 'الدفع للحين ما اكتمل') }, 402);
  }
  if (parseFloat(o.amount) < PRICE_SAR) return json({ ok: false, msg: 'المبلغ ناقص' }, 402);
  const g = o.gatewayOrderRequest || {};
  const info = parseOrder(g.orderNumber || o.orderNumber);
  if (!info) return json({ ok: false, msg: 'الفاتورة مو حقت لانشراتي' }, 400);
  const dev = cleanDev(info.dev), ref = cleanDev(info.ref);
  if (dev.length < 8) return json({ ok: false, msg: 'رقم الشاشة ناقص' }, 400);
  const rc = o.paymentReceipt || {};
  const t = Date.parse(rc.paymentDate || '') || Date.now();
  const day = Math.floor((t - BASE) / 864e5) + 365;
  const code = enc(day, 3) + await sig(secret, dev, day);
  await saveCode(env, { code, dev, exp: dayToDate(day), src: 'mada', order_id: tx,
    payer: g.clientName || '', email: '', amount: String(o.amount), cur: g.currency || 'SAR', pstatus: 'Paid' });
  if (ref.length >= 8 && ref !== dev) await addRef(env, dev, ref);
  return json({ ok: true, code: code.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3'), exp: dayToDate(day), dev });
}
