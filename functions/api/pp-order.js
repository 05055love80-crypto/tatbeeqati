import { json, CORS, cleanDev } from '../../lib/lic.js';
import { ppReady, pp, PRICE, CUR } from '../../lib/pp.js';
export const onRequestOptions = () => new Response(null, { headers: CORS });
export async function onRequestPost({ request, env }) {
  if (!ppReady(env)) return json({ ok: false, msg: 'الدفع للحين ما تجهّز' }, 503);
  let b = {}; try { b = await request.json() } catch (e) {}
  const dev = cleanDev(b.dev); if (dev.length < 8) return json({ ok: false, msg: 'رقم الشاشة ناقص' }, 400);
  const r = await pp(env, '/v2/checkout/orders', 'POST', {
    intent: 'CAPTURE',
    purchase_units: [{ custom_id: dev, description: 'اشتراك لانشراتي سنة - ' + dev, amount: { currency_code: CUR, value: PRICE } }],
    application_context: { brand_name: 'لانشراتي', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' }
  });
  if (!r.j.id) return json({ ok: false, msg: 'ما قدرت أبدأ الدفع، جرّب مرة ثانية' }, 502);
  return json({ ok: true, id: r.j.id });
}
