import { json, CORS, cleanDev } from '../../lib/lic.js';
import { plReady, pl, PRICE_SAR, orderNo } from '../../lib/pl.js';
export const onRequestOptions = () => new Response(null, { headers: CORS });
// يفتح فاتورة في بيلينك ويرجّع رابط صفحة الدفع (مدى، أبل باي، فيزا، STC Pay)
export async function onRequestPost({ request, env }) {
  if (!plReady(env)) return json({ ok: false, msg: 'الدفع بمدى للحين ما تجهّز' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  const dev = cleanDev(b.dev); if (dev.length < 8) return json({ ok: false, msg: 'رقم الشاشة ناقص' }, 400);
  let ref = cleanDev(b.ref); if (ref.length < 8 || ref === dev) ref = '';
  const mob = String(b.mobile || '').replace(/[^0-9]/g, '').slice(-10);
  if (!/^05\d{8}$/.test(mob)) return json({ ok: false, msg: 'اكتب رقم جوالك صح، مثل 05xxxxxxxx' }, 400);
  const origin = new URL(request.url).origin;
  const ord = orderNo(dev, ref);
  let r;
  try {
    r = await pl(env, '/api/addInvoice', 'POST', {
      orderNumber: ord, amount: PRICE_SAR, currency: 'SAR',
      callBackUrl: origin + '/buy-mada.html?dev=' + dev + '&back=1',
      clientName: 'مشترك لانشراتي', clientMobile: mob,
      note: 'اشتراك لانشراتي سنة - ' + dev,
      products: [{ title: 'اشتراك لانشراتي سنة', price: PRICE_SAR, qty: 1, isDigital: true }],
      supportedCardBrands: ['mada', 'visaMastercard', 'stcpay']
    });
  } catch (e) {
    const auth = String(e.message).startsWith('AUTH');
    return json({ ok: false, msg: auth ? 'مفاتيح بيلينك غلط أو ناقصة (رمز 1)' : 'ما قدرت أكلم بيلينك (رمز 2)', detail: String(e.message).slice(0, 200) }, 502);
  }
  if (!r.j.url || !r.j.transactionNo) return json({ ok: false, msg: 'بيلينك رفض بدء الدفع (رمز 3)', detail: JSON.stringify(r.j).slice(0, 300) }, 502);
  return json({ ok: true, url: r.j.url, tx: String(r.j.transactionNo) });
}
