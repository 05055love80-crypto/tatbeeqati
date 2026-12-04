// سجل أكواد لانشراتي: كل كود يطلع (من باي بال أو يدوي) ينحفظ هنا، ويتعلّم ✅ لما ينفعّل • برمجة أبو نواف
export async function codesReady(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS codes(
    code TEXT PRIMARY KEY, dev TEXT, exp TEXT, src TEXT, order_id TEXT, payer TEXT, email TEXT,
    amount TEXT, cur TEXT, pstatus TEXT, t INTEGER, act_t INTEGER, act_cc TEXT)`).run();
  // عمود «موقوف»: لو أبو نواف وقّف الكود (انتشر عند غير صاحبه)
  try { await db.prepare('ALTER TABLE codes ADD COLUMN revoked INTEGER DEFAULT 0').run() } catch (e) {}
}
// هل الكود موقوف؟
export async function isRevoked(env, code) {
  if (!env.DB || !code) return false;
  try { await codesReady(env.DB); const r = await env.DB.prepare('SELECT revoked FROM codes WHERE code=?').bind(code).first(); return !!(r && r.revoked) } catch (e) { return false }
}
// نحفظ كود جديد (لو موجود من قبل نحدّث معلوماته بس)
export async function saveCode(env, c) {
  if (!env.DB) return;
  try {
    await codesReady(env.DB);
    await env.DB.prepare(`INSERT INTO codes(code,dev,exp,src,order_id,payer,email,amount,cur,pstatus,t)
      VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET
      order_id=COALESCE(excluded.order_id,order_id), payer=COALESCE(excluded.payer,payer), email=COALESCE(excluded.email,email),
      amount=COALESCE(excluded.amount,amount), cur=COALESCE(excluded.cur,cur), pstatus=COALESCE(excluded.pstatus,pstatus),
      src=CASE WHEN src='unknown' THEN excluded.src ELSE src END`)
      .bind(c.code, c.dev || '', c.exp || '', c.src || 'manual', c.order_id || null, c.payer || null, c.email || null,
        c.amount || null, c.cur || null, c.pstatus || null, Date.now()).run();
  } catch (e) {}
}
// الكود انفعّل على شاشة
export async function markActivated(env, code, dev, exp, cc) {
  if (!env.DB) return;
  try {
    await codesReady(env.DB);
    // لو الكود مو مسجّل (طلع قبل ما نسوي السجل) نسجّله «ما ندري من وين»
    await env.DB.prepare(`INSERT INTO codes(code,dev,exp,src,t,act_t,act_cc) VALUES(?,?,?,'unknown',?,?,?)
      ON CONFLICT(code) DO UPDATE SET act_t=COALESCE(act_t,excluded.act_t), act_cc=COALESCE(act_cc,excluded.act_cc)`)
      .bind(code, dev, exp, Date.now(), Date.now(), cc).run();
  } catch (e) {}
}
