// "Notify me" on the website: tells each phone that asked, once, that the new update is on the site.
// Runs in GitHub Actions after the new data is saved. Needs VAPID_PRIVATE_KEY and PUSH_LIST_KEY, like push.mjs.
// A phone that asked has the topic "next:<time>" in its list; it is taken off again here, so nobody is told twice.
import fs from 'node:fs';
import * as webpush from 'web-push';

const SB_URL = 'https://fqexpikqnnprdcmuugxa.supabase.co';
const SB_KEY = 'sb_publishable_EQXMX7PdP0D3zUD__xg6Sg_Rst7lhPP';
const VAPID_PUBLIC = 'BM8H1Q3X3CJVmENFXN4qUiQW8LACO3kUcN-ZFdI_-lQ9qVjhG5ChO1F1d3KVAXqS66A6gEIsj2N2vcfwddhFyvs';
const SITE = 'https://knyqht.github.io/chinarnet/';

const { VAPID_PRIVATE_KEY, PUSH_LIST_KEY } = process.env;
if (!VAPID_PRIVATE_KEY || !PUSH_LIST_KEY) { console.log('Notification secrets not set; skipping.'); process.exit(0); }
webpush.setVapidDetails('https://github.com/knyqht/chinarnet', VAPID_PUBLIC, VAPID_PRIVATE_KEY);

const rpc = (fn, body) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});
// only the browsers' own push services are ever contacted (same rule as push.mjs)
const PUSH_HOSTS = /^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?notify\.windows\.com|(.+\.)?push\.apple\.com)$/;
const pushOk = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && PUSH_HOSTS.test(u.hostname) } catch { return false } };
const asked = t => /^next:\d{13}$/.test(t);

const r = await rpc('list_push_subs', { p_key: PUSH_LIST_KEY });
if (!r.ok) { console.log('Could not read subscribers:', r.status); process.exit(0); }
const who = (await r.json()).filter(s => pushOk(s.endpoint) && (s.topics || []).some(asked));
if (!who.length) { console.log('Nobody asked about this update.'); process.exit(0); }

// wait until visitors can really see the new data (the website is rebuilt after each save)
const mine = Date.parse(JSON.parse(fs.readFileSync('data.json', 'utf8')).updated), until = Date.now() + 5 * 6e4;
let live = false;
while (!live && Date.now() < until) {
  try { live = Date.parse((await (await fetch(`${SITE}data.json?${Date.now()}`, { cache: 'no-store' })).json()).updated) >= mine } catch { }
  if (!live) await new Promise(ok => setTimeout(ok, 10000));
}
if (!live) { console.log('The site does not show the new data yet; the next run will tell them.'); process.exit(0); }

const payload = JSON.stringify({ title: 'ChinarNet is updated', body: 'The newest news, weather and roads are ready.', url: SITE + '#/home', tag: 'update' });
let ok = 0, gone = 0, failed = 0;
for (let i = 0; i < who.length; i += 50) await Promise.all(who.slice(i, i + 50).map(async s => {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { timeout: 15000, TTL: 1500, urgency: 'normal', topic: 'update' });
    ok++;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { gone++; await rpc('delete_push_sub', { p_endpoint: s.endpoint }); return; }
    failed++;
  }
  const rest = s.topics.filter(t => !asked(t));             // asked for this one only: the address is deleted
  if (rest.length) await rpc('save_push_sub', { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth, p_topics: rest, p_district: s.district });
  else await rpc('delete_push_sub', { p_endpoint: s.endpoint });
}));
console.log(`Told ${ok} phone(s) that asked; ${gone} expired removed, ${failed} failed.`);
