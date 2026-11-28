import { out, opts, day, who, clip, hasLink, body } from '../../lib/db.js';
export const onRequestOptions = opts;
export async function onRequestGet({ env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  const r = await env.DB.prepare('SELECT app, stars, name, body, t FROM reviews ORDER BY t DESC LIMIT 2000').all();
  const apps = {};
  for (const x of r.results) {
    const a = apps[x.app] || (apps[x.app] = { sum: 0, count: 0, items: [] });
    a.sum += x.stars; a.count++; a.items.push({ name: x.name, stars: x.stars, text: x.body, t: x.t });
  }
  for (const k in apps) { apps[k].avg = Math.round(apps[k].sum / apps[k].count * 10) / 10; delete apps[k].sum }
  return out({ ok: true, apps });
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return out({ ok: false, error: 'no-db' });
  const b = await body(request);
  const app = clip(b.app, 30).replace(/[^\w-]/g, ''), stars = parseInt(b.stars, 10);
  if (!app || !(stars >= 1 && stars <= 5)) return out({ ok: false, error: 'bad' });
  const name = clip(b.name, 30), text = clip(b.text, 400);
  if (hasLink(name + ' ' + text)) return out({ ok: false, error: 'links' });
  const w = await who(request), key = w + '|' + day();
  const dup = await env.DB.prepare('SELECT 1 FROM reviews WHERE app=? AND ip=?').bind(app, key).first();
  if (dup) return out({ ok: false, error: 'once' });
  const recent = await env.DB.prepare('SELECT count(*) n FROM reviews WHERE ip LIKE ? AND t>?').bind(w + '|%', Date.now() - 60e3).first();
  if (recent.n >= 3) return out({ ok: false, error: 'slow' });
  await env.DB.prepare('INSERT INTO reviews(app,stars,name,body,ip,t) VALUES(?,?,?,?,?,?)').bind(app, stars, name, text, key, Date.now()).run();
  return out({ ok: true });
}
