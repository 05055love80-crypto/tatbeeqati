// الدفع بمدى عن طريق بيلينك (Paylink) • برمجة أبو نواف
// يشتغل بس لما تنحط مفاتيح بيلينك في إعدادات كلاودفلير: PAYLINK_API_ID و PAYLINK_SECRET
// ولو PAYLINK_MODE = test يستخدم سيرفر التجربة حق بيلينك بدل الحقيقي
export const PRICE_SAR = 30;
const base = env => (env.PAYLINK_MODE === 'test' ? 'https://restpilot.paylink.sa' : 'https://restapi.paylink.sa');
const clean = v => String(v || '').replace(/\s+/g, '');
export const plReady = env => !!(env.PAYLINK_API_ID && env.PAYLINK_SECRET);
async function token(env) {
  const r = await fetch(base(env) + '/api/auth', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiId: clean(env.PAYLINK_API_ID), secretKey: clean(env.PAYLINK_SECRET), persistToken: false })
  });
  let j = {}; try { j = await r.json() } catch (e) {}
  if (!j.id_token) throw new Error('AUTH:' + r.status + ' ' + (j.detail || j.title || j.message || ''));
  return j.id_token;
}
export async function pl(env, path, method, body) {
  const t = await token(env);
  const r = await fetch(base(env) + path, {
    method, headers: { Authorization: 'Bearer ' + t, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  let j = {}; try { j = await r.json() } catch (e) {}
  return { status: r.status, j };
}
// رقم الطلب يحمل رقم الشاشة ورمز اللي دعاه: L-شاشة-رمز-وقت
export const orderNo = (dev, ref) => 'L-' + dev + '-' + (ref || '0') + '-' + Date.now().toString(36).toUpperCase();
export function parseOrder(s) {
  const p = String(s || '').split('-');
  if (p[0] !== 'L' || p.length < 4) return null;
  return { dev: p[1] || '', ref: p[2] === '0' ? '' : (p[2] || '') };
}
