import { json, CORS } from '../../lib/lic.js';
import { plReady, PRICE_SAR } from '../../lib/pl.js';
export const onRequestOptions = () => new Response(null, { headers: CORS });
export async function onRequestGet({ env }) {
  if (!plReady(env)) return json({ ok: false, msg: 'الدفع بمدى للحين ما تجهّز' }, 503);
  return json({ ok: true, price: PRICE_SAR, test: env.PAYLINK_MODE === 'test' });
}
