// Sends ChinarNet push notifications after each 30-minute update.
// Runs in GitHub Actions. Needs the secrets VAPID_PRIVATE_KEY and PUSH_LIST_KEY.
// Remembers what it already sent in push-sent.json, so nothing is sent twice.
import fs from 'node:fs';
import * as webpush from 'web-push';

const SB_URL = 'https://fqexpikqnnprdcmuugxa.supabase.co';
const SB_KEY = 'sb_publishable_EQXMX7PdP0D3zUD__xg6Sg_Rst7lhPP';
const VAPID_PUBLIC = 'BM8H1Q3X3CJVmENFXN4qUiQW8LACO3kUcN-ZFdI_-lQ9qVjhG5ChO1F1d3KVAXqS66A6gEIsj2N2vcfwddhFyvs';
const SITE = 'https://knyqht.github.io/chinarnet/';
const DAILY_CAP = { alerts: 3, jobs: 3, top: 2 };   // most per topic per day (India time)

const { VAPID_PRIVATE_KEY, PUSH_LIST_KEY } = process.env;
if (!VAPID_PRIVATE_KEY || !PUSH_LIST_KEY) { console.log('Notification secrets not set; skipping.'); process.exit(0); }
webpush.setVapidDetails('https://github.com/knyqht/chinarnet', VAPID_PUBLIC, VAPID_PRIVATE_KEY);

const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const STATE_FILE = 'push-sent.json';
const firstRun = !fs.existsSync(STATE_FILE);
const state = firstRun ? { sent: {}, days: {} } : JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
const today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
state.days[today] ||= { alerts: 0, jobs: 0, top: 0 };
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
const clip = (s, n) => (s = String(s || '').trim()).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

// 1. What is new and worth a notification
const cands = [];
for (const a of data.alerts || []) {
  if (a.level !== 'high') continue;
  cands.push({ key: 'a:' + hash(a.text.replace(/\d+/g, '')), topic: 'alerts', title: 'Alert', body: clip(a.text, 180), url: SITE + '#/weather', urgent: true });
}
for (const j of data.jobs || []) {
  const u = (j.updates || [])[0]; if (!u) continue;
  cands.push({ key: 'j:' + hash(j.advert + '|' + (u.label || '') + '|' + (u.when || j.latest)), topic: 'jobs',
    title: `${j.org || 'JKSSB'}: ${u.label || 'Update'}`, body: clip((j.posts ? j.posts + '. ' : '') + (u.text || ''), 180), url: SITE + '#/prep/jobs' });
}
// exam notices for aspirants: answer keys, admit cards, exam dates and results from the last two days
const EXAM_KINDS = { key: 'Answer key out', admit: 'Admit cards out', exam: 'Exam dates', result: 'Result out' };
for (const e of data.exams || []) {
  if (!EXAM_KINDS[e.kind] || (Date.now() - new Date(e.date + 'T12:00:00+05:30')) / 36e5 > 48) continue;
  cands.push({ key: 'e:' + hash(e.url), topic: 'jobs', title: `${e.org}: ${EXAM_KINDS[e.kind]}`, body: clip(e.title, 180), url: SITE + '#/prep/' + ({ key: 'keys', result: 'results', interview: 'interviews' }[e.kind] || 'exams') });
}
const hrs = s => (Date.now() - new Date(s.latest)) / 36e5;
for (const s of (data.stories || []).filter(s => (s.label === 'official' || s.label === 'corroborated') && s.sources.length >= 6 && hrs(s) < 3)
  .sort((a, b) => b.sources.length - a.sources.length).slice(0, 2)) {
  cands.push({ key: 's:' + hash(s.link), topic: 'top', title: 'Top story', body: clip(s.title, 180), url: SITE + '#/home', image: s.image && s.image.url });
}

const fresh = cands.filter(c => !state.sent[c.key]);
const toSend = [];
for (const c of fresh) {
  state.sent[c.key] = Date.now();
  if (firstRun) continue;                                  // first run: just remember what exists
  if (state.days[today][c.topic] >= DAILY_CAP[c.topic]) continue;
  state.days[today][c.topic]++;
  toSend.push(c);
}

// Forget old entries so the file stays small
for (const k of Object.keys(state.sent)) if (Date.now() - state.sent[k] > 14 * 864e5) delete state.sent[k];
for (const d of Object.keys(state.days)) if (d < new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)) delete state.days[d];
fs.writeFileSync(STATE_FILE, JSON.stringify(state));

if (!toSend.length) { console.log(firstRun ? 'First run: recorded current items, sent nothing.' : 'Nothing new to send.'); process.exit(0); }

// 2. Who wants what
const rpc = (fn, body) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});
const r = await rpc('list_push_subs', { p_key: PUSH_LIST_KEY });
if (!r.ok) { console.log('Could not read subscribers:', r.status, await r.text()); process.exit(0); }
// Anyone can register an address (the site has no sign-in for this), so only the browsers' own push services are ever contacted
const PUSH_HOSTS = /^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?notify\.windows\.com|(.+\.)?push\.apple\.com)$/;
const pushOk = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && PUSH_HOSTS.test(u.hostname) } catch { return false } };
const all = await r.json(), subs = all.filter(s => pushOk(s.endpoint));
if (subs.length < all.length) console.log(`${all.length - subs.length} address(es) skipped: not a browser push service.`);

// 3. Send
let ok = 0, gone = 0, failed = 0;
for (const c of toSend) {
  const payload = JSON.stringify({ title: c.title, body: c.body, url: c.url, image: c.image, tag: c.topic });
  const to = subs.filter(s => (s.topics || []).includes(c.topic));
  for (let i = 0; i < to.length; i += 50) await Promise.all(to.slice(i, i + 50).map(async s => {   // 50 at a time
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { timeout: 15000, TTL: c.urgent ? 3 * 3600 : 12 * 3600, urgency: c.urgent ? 'high' : 'normal', topic: c.topic });
      ok++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { gone++; await rpc('delete_push_sub', { p_endpoint: s.endpoint }); }
      else failed++;
    }
  }));
}
console.log(`Sent ${toSend.length} notification(s): ${ok} delivered, ${gone} expired removed, ${failed} failed, ${subs.length} subscribers.`);
