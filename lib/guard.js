// حماية كلمة سر لوحة التحكم من التخمين • برمجة أبو نواف
// كل محاولة غلط تنحسب: 10 غلط من نفس الجهاز خلال ربع ساعة = يتوقف ربع ساعة،
// و100 غلط من كل مكان خلال ربع ساعة = اللوحة كلها تتوقف ربع ساعة (هجوم)
// ما نحفظ عنوان الجهاز نفسه، بس بصمة منه
const WIN = 15 * 60 * 1000;
export const pw = v => { v = String(v || ''); try { v = decodeURIComponent(v) } catch (e) {} return v.trim() };
async function tag(request) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tq-fail|' + ip)));
  return [...b.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join('');
}
// يرجّع 'ok' أو 'bad' أو 'locked'
export async function passCheck(request, env, given) {
  const pass = env.ADMIN_PASS ? String(env.ADMIN_PASS).trim() : '';
  const g = pw(given);
  if (!pass || !g) return 'bad'; // بدون كلمة سر = زائر عادي، ما ينحسب غلط
  if (!env.DB) return g === pass ? 'ok' : 'bad';
  const now = Date.now(), who = await tag(request);
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS fails(who TEXT, t INTEGER)').run();
    const r = await env.DB.prepare('SELECT SUM(who=?) me, COUNT(*) allx FROM fails WHERE t>?').bind(who, now - WIN).first();
    if ((r && r.me >= 10) || (r && r.allx >= 100)) return 'locked';
  } catch (e) {}
  if (g === pass) return 'ok';
  try {
    await env.DB.prepare('INSERT INTO fails(who,t) VALUES(?,?)').bind(who, now).run();
    if (Math.random() < 0.1) await env.DB.prepare('DELETE FROM fails WHERE t<?').bind(now - 864e5).run();
  } catch (e) {}
  return 'bad';
}
// للصفحات اللي تاخذ كلمة السر من X-Pass: يرجّع رد جاهز لو مو مسموح، أو null لو تمام
export async function adminGate(request, env, out) {
  const r = await passCheck(request, env, request.headers.get('X-Pass'));
  if (r === 'ok') return null;
  if (r === 'locked') return out({ ok: false, error: 'locked', msg: 'محاولات كثيرة غلط، جرّب بعد ربع ساعة' }, 429);
  return out({ ok: false, error: 'pass' }, 403);
}
