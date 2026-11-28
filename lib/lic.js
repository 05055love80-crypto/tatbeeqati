// أدوات الاشتراك المشتركة • برمجة أبو نواف
// الكود = 3 حروف تاريخ الانتهاء + 9 حروف توقيع، مربوط برقم الشاشة
export const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE = Date.UTC(2026, 0, 1);
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};
export const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });

export function enc(n, len) { let s = ''; for (let i = 0; i < len; i++) { s = AB[n % 32] + s; n = Math.floor(n / 32) } return s }
export function dec(s) { let n = 0; for (const c of s) { const i = AB.indexOf(c); if (i < 0) return -1; n = n * 32 + i } return n }
export const dayToDate = d => new Date(BASE + d * 864e5).toISOString().slice(0, 10);
export const today = () => Math.floor((Date.now() - BASE) / 864e5);

export async function sig(secret, dev, day) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('tatbeeqati-lic:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(dev + '|' + day)));
  let n = 0n; for (let i = 0; i < 6; i++) n = (n << 8n) | BigInt(b[i]);
  let s = ''; for (let i = 0; i < 9; i++) { s = AB[Number(n % 32n)] + s; n /= 32n }
  return s;
}
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1');
export const cleanDev = d => String(d || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
export function secretOf(env) { return env.ADMIN_PASS || '' }
