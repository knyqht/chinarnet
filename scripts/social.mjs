// ChinarNet on Instagram: makes posts from ChinarNet's own data, writes captions, posts them through
// Instagram's official API, collects reach and engagement, and favours what works.
//
// Runs on GitHub Actions (.github/workflows/instagram.yml). Needs Node 22+, Google Chrome and ffmpeg.
// Posting happens only when social/config.json has "enabled": true AND the IG_ACCESS_TOKEN secret is set.
// Otherwise it only makes drafts: social/drafts (images and captions) and out/social (also the videos).
//
//   node scripts/social.mjs --plan [--type=news_reel|weather_reel|ca_carousel|idea_card|exam_alert|weekly_roundup]
//   node scripts/social.mjs --make

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as L from '../social/lib.mjs';
import * as W from '../social/wide.mjs';

const ROOT = process.cwd();
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true] }));
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) } catch { return d } };
// the site's data, with the disturbance tracker's two files (scripts/disturb.mjs); the reels work without them
const siteData = () => Object.assign(readJSON('data.json', {}), { disturb: readJSON('disturb.json', null), disturbNow: readJSON('disturb-now.json', null) });
const writeJSON = (f, o) => fs.writeFileSync(path.join(ROOT, f), JSON.stringify(o, null, 1) + '\n');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const cfg = readJSON('social/config.json', {});
const state = readJSON('social/state.json', {});
state.posts ??= []; state.used ??= {}; for (const k of ['stories', 'exams', 'ideas', 'weather']) state.used[k] ??= [];
state.token ??= {}; state.followers ??= []; state.errors ??= []; state.retry ??= [];
let TOKEN = process.env.IG_ACCESS_TOKEN || '';
const LIVE = cfg.enabled === true && !!TOKEN;
// after Instagram blocks the account ("We restrict certain activity"), Instagram posting waits 24 hours: more tries only lengthen a block
// (social/config.json "igPauseUntil" holds it by hand as well)
const igOn = () => LIVE && ![state.igPauseUntil, cfg.igPauseUntil].some(t => t && Date.now() < Date.parse(t));
const BLOCKED = /restrict certain activity|action (was |is )?blocked|temporarily blocked|try again later/i;
// Two kinds of key work: an Instagram-login key (starts "IG", lasts 60 days, renewed here) goes to graph.instagram.com;
// a system-user key from Facebook Login for Business (never expires) goes to graph.facebook.com with the account id in config.igUserId.
const IG_LOGIN = TOKEN.startsWith('IG');
const API = `https://graph.${IG_LOGIN ? 'instagram' : 'facebook'}.com/${cfg.apiVersion || 'v24.0'}`;
const REPO = process.env.GITHUB_REPOSITORY || 'knyqht/chinarnet';
const now = Date.now();
const problem = msg => { log('PROBLEM:', msg); state.errors.push({ time: new Date().toISOString(), msg: String(msg).slice(0, 300) }); state.errors = state.errors.slice(-20) };

/* ---------- phone notifications through ntfy (https://ntfy.sh), free, no account ----------
   The topic name is kept in the NTFY_TOPIC secret: anyone who knows it can read the messages, so it is long and random.
   A notification failing never stops a post. */
const NTFY = process.env.NTFY_TOPIC || '';
async function notify(title, message, { tags = [], click = '', priority = 3 } = {}) {
  if (!NTFY) return;
  try {
    const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: NTFY, title, message: String(message).slice(0, 3500), tags, priority, ...(click ? { click } : {}) }) });
    if (!r.ok) log('notification not sent:', r.status);
  } catch (e) { log('notification not sent:', e.message) }
}
const KIND = t => ({ aspirant_reel: 'Aspirant reel', explained_reel: 'Kashmir explained reel', ready_reel: 'Ready-made reel', track_reel: 'Forecast map reel', explainer_reel: 'Explainer reel', intro_reel: 'Introduction reel', news_reel: 'News reel', district_reel: 'District reel', weather_reel: 'Weather reel', alert_reel: 'Weather alert reel', region_reel: 'Region forecast reel', imd_reel: 'IMD data reel', morning_brief: 'Morning brief', brief_reel: 'Morning brief reel', agromet_reel: 'Farm advisory reel', jobs_card: 'Exams & jobs', roads_card: 'Roads status', startup_card: 'Startups & jobs', tomorrow_card: 'Tomorrow\'s weather', ca_carousel: 'Round-up carousel', weekly_roundup: 'Weekly round-up', exam_alert: 'Exam alert', idea_card: 'Startup idea', idea_reel: 'Startup idea reel' }[t] || t);

/* ---------- YouTube Shorts: the same reels, uploaded with the YouTube Data API ---------- */
// Needs the YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN secrets and config.youtube.enabled.
const YTC = cfg.youtube || {};
const YT = { id: process.env.YT_CLIENT_ID || '', secret: process.env.YT_CLIENT_SECRET || '', refresh: process.env.YT_REFRESH_TOKEN || '' };
const YT_ON = YTC.enabled === true && !!(YT.id && YT.secret && YT.refresh);
let ytAccess = '';
async function ytToken() {
  if (ytAccess) return ytAccess;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: YT.id, client_secret: YT.secret, refresh_token: YT.refresh, grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('YouTube key: ' + (j.error_description || j.error || r.status));
  return ytAccess = j.access_token;
}
const ytClean = (s, n) => { s = String(s || '').replace(/[<>]/g, '').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s };
// YouTube's own cap per channel ("The user has exceeded the number of videos they may upload"; hit on 20 Dec 2026 after
// 9 Shorts in 4½ hours) is far below 100 for a new channel. On it, YouTube waits until the oldest upload of the last 24 hours
// is a day old, and the number that got through becomes the cap for 3 days (state.ytCap), so the robot stops short of it;
// after that it tries the configured maxPerDay again (verifying the channel raises YouTube's limit).
const YT_LIMIT = /exceeded the number of videos|uploadLimitExceeded/i;
const ytUp = () => YT_ON && !(state.ytPauseUntil && Date.now() < Date.parse(state.ytPauseUntil));
const ytDay = () => state.posts.filter(p => p.youtube && p.youtube.id && Date.parse(p.time) > Date.now() - 24 * 3600e3);
const ytCap = () => Math.min(YTC.maxPerDay || 5, state.ytCap && Date.now() - Date.parse(state.ytCap.at) < 3 * 864e5 ? state.ytCap.n : Infinity);
const ytLeft = () => ytUp() ? Math.max(0, ytCap() - ytDay().length) : 0;
const istTime = t => new Date(t + 5.5 * 3600e3).toISOString().replace('T', ' ').slice(5, 16) + ' IST';
async function postShort(it, file) {
  const tok = await ytToken(), buf = fs.readFileSync(file);
  const yt = L.ytMeta(it, it.title || (it.story && it.story.title) || (it.weather && it.weather.title) || 'J&K news today'), title = ytClean(yt.title, 100);
  const description = ytClean(it.caption.replace(/Follow (@\S+|ChinarNet) for/, 'Subscribe to ChinarNet for').replace(/(#\w+)(?![\s\S]*#\w)/, '$1 #Shorts'), 4900);
  const meta = { snippet: { title, description, categoryId: '25', defaultLanguage: 'en', tags: yt.tags },
    status: { privacyStatus: YTC.privacy || 'private', selfDeclaredMadeForKids: false, embeddable: true } };
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST',
    headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(buf.length) },
    body: JSON.stringify(meta) });
  if (!init.ok) throw new Error(`YouTube upload start ${init.status}: ${(await init.text()).slice(0, 200)}`);
  const up = await fetch(init.headers.get('location'), { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(buf.length) }, body: buf });
  const j = await up.json().catch(() => ({}));
  if (!up.ok || !j.id) throw new Error(`YouTube upload ${up.status}: ${JSON.stringify(j.error || j).slice(0, 200)}`);
  return { id: j.id, url: 'https://youtube.com/shorts/' + j.id, privacy: (j.status && j.status.privacyStatus) || meta.status.privacyStatus };
}
async function ytCollect() {
  const due = state.posts.filter(p => p.youtube && p.youtube.id && now - Date.parse(p.time) > 2 * 3600e3 && now - Date.parse(p.time) < 45 * 864e5
    && !(p.youtube.metricsAt && now - Date.parse(p.youtube.metricsAt) < 6 * 3600e3)).slice(-50);
  if (!due.length) return;
  const r = await fetch('https://www.googleapis.com/youtube/v3/videos?part=statistics,status&id=' + due.map(p => p.youtube.id).join(','), { headers: { Authorization: 'Bearer ' + await ytToken() } });
  const j = await r.json(); if (!r.ok) throw new Error('YouTube stats: ' + JSON.stringify(j.error || j).slice(0, 200));
  for (const v of j.items || []) {
    const p = due.find(x => x.youtube.id === v.id); if (!p) continue;
    const s = v.statistics || {};
    Object.assign(p.youtube, { views: +s.viewCount || 0, likes: +s.likeCount || 0, comments: +s.commentCount || 0, privacy: v.status && v.status.privacyStatus, metricsAt: new Date().toISOString() });
  }
}

/* ---------- Instagram API (the key is never printed) ---------- */
async function ig(method, p, params = {}) {
  const u = new URL(p.startsWith('http') ? p : API + p);
  let body;
  if (method === 'GET') { for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); u.searchParams.set('access_token', TOKEN) }
  else body = new URLSearchParams({ ...params, access_token: TOKEN });
  const r = await fetch(u, { method, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Instagram ${method} ${p.replace(/\?.*/, '')}: ${(j.error && (j.error.error_user_msg || j.error.message)) || r.status}`);
  return j;
}
async function igAccount() {
  if (!IG_LOGIN && !cfg.igUserId) throw new Error('config.igUserId is missing (needed with a system-user key)');
  const me = IG_LOGIN ? await ig('GET', '/me', { fields: 'user_id,username,followers_count,media_count' })
    : await ig('GET', '/' + cfg.igUserId, { fields: 'id,username,followers_count,media_count' });
  return { id: IG_LOGIN ? (me.user_id || me.id) : cfg.igUserId, username: me.username, followers: me.followers_count ?? null };
}
async function waitReady(container, maxMs) {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    const s = await ig('GET', '/' + container, { fields: 'status_code,status' });
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error('Instagram could not process the media: ' + (s.status || s.status_code));
    await sleep(8000);
  }
  throw new Error('Instagram took too long to process the media');
}
// Instagram sometimes answers media_publish with an error (such as "We restrict certain activity") but publishes anyway:
// before calling it a failure, look for the post on the account. Without this, every "failed" try was a duplicate post.
const capKey = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 150);
// the account's post with this caption made after `since`, the first one after it if there are several; `skip`: ids already matched
async function findPublished(acc, caption, since, skip = new Set()) {
  const j = await ig('GET', `/${acc.id}/media`, { fields: 'id,caption,timestamp,permalink,media_type', limit: '20' });
  const at = x => Date.parse(String(x.timestamp).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
  const m = (j.data || []).filter(x => !skip.has(x.id) && at(x) >= since - 60e3 && capKey(x.caption) === capKey(caption)).sort((a, b) => at(a) - at(b))[0];
  return m ? { mediaId: m.id, permalink: m.permalink || '', mediaType: m.media_type || '' } : null;
}
// "failed" Instagram posts of the last day and a half that are on the account after all: mark them posted and cancel their retries
async function reconcileIG() {
  const open = state.posts.filter(p => p.status === 'failed' && !p.mediaId && p.caption && Date.now() - Date.parse(p.time) < 36 * 3600e3).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  if (!open.length) return;
  try {
    const acc = await igAccount(), skip = new Set(state.posts.map(p => p.mediaId).filter(Boolean));
    for (const p of open) {
      const up = await findPublished(acc, p.caption, Date.parse(p.time), skip);
      if (!up) continue;
      skip.add(up.mediaId);
      Object.assign(p, up, { status: 'published', igWarning: p.igError }); delete p.igError;
      state.retry = state.retry.filter(r => !(r.id === p.id && r.platform === 'instagram'));
      log('On Instagram after all:', p.id, up.permalink);
    }
  } catch (e) { log('Instagram check of failed posts:', e.message) }
}
async function publish(acc, container, caption) {
  const t0 = Date.now();
  let r;
  try { r = await ig('POST', `/${acc.id}/media_publish`, { creation_id: container }) }
  catch (e) {
    if (!caption) throw e;   // stories have no caption and are not listed with the feed
    await sleep(20000);
    const up = await findPublished(acc, caption, t0).catch(() => null);
    if (!up) throw e;
    log('Instagram reported an error but the post is up:', e.message);
    return Object.assign(up, { igWarning: e.message.slice(0, 200) });
  }
  const m = await ig('GET', '/' + r.id, { fields: 'permalink,timestamp,media_type' }).catch(() => ({}));
  return { mediaId: r.id, permalink: m.permalink || '', mediaType: m.media_type || '' };
}
async function postImages(acc, urls, caption) {
  let container;
  if (urls.length === 1) container = (await ig('POST', `/${acc.id}/media`, { image_url: urls[0], caption })).id;
  else {
    const kids = [];
    for (const u of urls) { const k = (await ig('POST', `/${acc.id}/media`, { image_url: u, is_carousel_item: 'true' })).id; kids.push(k) }
    for (const k of kids) await waitReady(k, 120e3);
    container = (await ig('POST', `/${acc.id}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption })).id;
  }
  await waitReady(container, 180e3);
  return publish(acc, container, caption);
}
async function postReel(acc, file, caption, coverMs = 6000) {
  return uploadVideo(acc, file, { media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: 'true', thumb_offset: String(coverMs) });
}
// the same post shared to the account's story too: the reel's video, or a card post's first picture
async function postStory(acc, it, urls) {
  if (it.type.endsWith('_reel')) {   // Instagram sometimes refuses a second video upload straight after the reel: wait, then try up to 3 times
    for (let i = 0; ; i++) {
      await sleep(i ? 45000 : 20000);
      try { return await uploadVideo(acc, it.files[0], { media_type: 'STORIES', upload_type: 'resumable' }) }
      catch (e) { if (i >= 2) throw e; log('Story upload refused, trying again: ' + e.message) }
    }
  }
  return storyImage(acc, urls[0]);
}
async function storyImage(acc, url) {
  const c = (await ig('POST', `/${acc.id}/media`, { media_type: 'STORIES', image_url: url })).id;
  await waitReady(c, 180e3);
  return publish(acc, c);
}
// exam alerts, jobs and startup cards go to the story only (each slide its own frame), not to the feed; social/config.json "storyOnly" changes the list
const storyOnly = it => !it.type.endsWith('_reel') && (cfg.storyOnly || ['exam_alert', 'jobs_card', 'idea_card', 'startup_card']).includes(it.type);
// A reel Instagram will not take (a "ProcessingFailedError" on 18 Dec 2026, though YouTube took the same file) gets two more tries,
// both before anything is published, so a post never goes up twice:
//   1. the video re-encoded with plain settings, sent again;  2. that copy shared at a public link (jsDelivr, from this repository)
//      for Instagram to fetch itself. The shared copy is deleted again; the "Save state" step commits the deletion.
async function uploadVideo(acc, file, params) {
  let container;
  try { container = await sendVideo(acc, file, params) }
  catch (e) {
    if (params.media_type !== 'REELS' || !/Video upload failed|could not process/.test(e.message)) throw e;
    log('Instagram refused the video:', e.message, '· sending it again, re-encoded');
    const safe = file.replace(/\.mp4$/, '') + '-safe.mp4';
    await safeEncode(file, safe);
    try { container = await sendVideo(acc, safe, params) }
    catch (e2) {
      log('Instagram refused the re-encoded video too:', e2.message, '· letting Instagram fetch it from a link');
      // the re-encoded copy can come out over the link limit when the original is not: then the original is shared
      try { container = await sendByLink(acc, fs.statSync(safe).size > 19e6 && fs.statSync(file).size <= 19e6 ? file : safe, params) }
      catch (e3) { throw new Error(`${e.message} · re-encoded: ${e2.message} · by link: ${e3.message}`) }
    }
  }
  return publish(acc, container, params.caption);
}
async function sendVideo(acc, file, params) {   // one-piece upload to Meta; returns the finished container
  const c = await ig('POST', `/${acc.id}/media`, params);
  const buf = fs.readFileSync(file);
  const uri = c.uri || `https://rupload.facebook.com/ig-api-upload/${cfg.apiVersion || 'v24.0'}/${c.id}`;
  const up = await fetch(uri, { method: 'POST', headers: { Authorization: 'OAuth ' + TOKEN, offset: '0', file_size: String(buf.length) }, body: buf });
  const uj = await up.json().catch(() => ({}));
  if (!up.ok || uj.success === false) throw new Error(`Video upload failed (${params.media_type}, HTTP ${up.status}): ` + ((uj.debug_info && [uj.debug_info.type, uj.debug_info.message].filter(Boolean).join(' · ')) || JSON.stringify(uj).slice(0, 200)));
  await waitReady(c.id, 600e3);
  return c.id;
}
function safeEncode(src, out) {   // H.264 main profile, steady 30 fps, a keyframe every 2 s, AAC 44.1 kHz, no extra metadata
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'main', '-level', '4.0',
      '-pix_fmt', 'yuv420p', '-vf', 'scale=1080:1920,setsar=1', '-r', '30', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0', '-b:v', '3500k', '-maxrate', '4M', '-bufsize', '8M',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-map_metadata', '-1', '-movflags', '+faststart', out], { stdio: ['ignore', 'inherit', 'inherit'] });
    ff.on('error', reject); ff.on('close', c => c === 0 ? resolve() : reject(new Error('ffmpeg (safe copy) exited with ' + c)));
  });
}
function gitRun(...args) {
  return new Promise((resolve, reject) => { let out = '', err = ''; const g = spawn('git', args, { cwd: ROOT });
    g.stdout.on('data', d => out += d); g.stderr.on('data', d => err += d); g.on('error', reject);
    g.on('close', c => c === 0 ? resolve(out) : reject(new Error(`git ${args[0]}: ${err.trim().slice(0, 200)}`))) });
}
async function sendByLink(acc, file, params) {
  if (fs.statSync(file).size > 19e6) throw new Error('video too large to share by link (jsDelivr takes up to 20 MB)');
  const rel = `social/tmp/${path.basename(path.dirname(file))}.mp4`, abs = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.copyFileSync(file, abs);
  try {
    await gitRun('add', rel); await gitRun('commit', '-q', '-m', 'Instagram: video shared for a link upload (removed after posting)', '--', rel);
    let pushed = false;
    for (let i = 0; i < 4 && !pushed; i++) { try { await gitRun('pull', '-q', '--rebase', '--autostash', 'origin', 'main'); await gitRun('push', '-q', 'origin', 'HEAD:main'); pushed = true } catch (e) { log('push for link upload:', e.message); await sleep(6000) } }
    if (!pushed) throw new Error('could not share the video');
    const sha = (await gitRun('rev-parse', 'HEAD')).trim(), url = `https://cdn.jsdelivr.net/gh/${process.env.GITHUB_REPOSITORY || 'knyqht/chinarnet'}@${sha}/${rel}`;
    // the link must work before Instagram is asked to fetch it
    let ready = false;
    for (let i = 0; i < 10 && !ready; i++) { const r = await fetch(url, { method: 'HEAD' }).catch(() => null); ready = !!(r && r.ok && /video/.test(r.headers.get('content-type') || '')); if (!ready) await sleep(6000) }
    if (!ready) throw new Error('the shared link did not work: ' + url);
    log('link upload from', url);
    const p = { ...params, video_url: url }; delete p.upload_type;
    const c = await ig('POST', `/${acc.id}/media`, p);
    await waitReady(c.id, 600e3);
    return c.id;
  } finally { fs.rmSync(abs, { force: true }) }
}

/* ---------- keeping the key fresh (it lasts 60 days) ---------- */
async function refreshToken() {
  if (!IG_LOGIN) { state.token = { kind: 'system-user', expiresAt: 'never' }; return }   // never expires: nothing to renew
  const last = state.token.refreshedAt ? Date.parse(state.token.refreshedAt) : 0;
  if (now - last < 7 * 864e5) return;
  const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(TOKEN)}`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { problem('Could not refresh the Instagram key: ' + ((j.error && j.error.message) || r.status)); return }
  state.token.refreshedAt = new Date().toISOString();
  state.token.expiresAt = new Date(now + (j.expires_in || 5184000) * 1000).toISOString();
  state.token.warning = '';
  if (j.access_token !== TOKEN) {
    // GitHub hides only the secrets it already knows in its logs: tell it to hide the renewed key too
    if (process.env.GITHUB_ACTIONS) console.log('::add-mask::' + j.access_token);
    if (process.env.IG_SECRETS_TOKEN) {
      try { await saveSecret('IG_ACCESS_TOKEN', j.access_token); TOKEN = j.access_token; log('Saved the renewed Instagram key') }
      catch (e) { state.token.warning = 'renewed key could not be saved: ' + e.message }
    } else state.token.warning = 'Instagram gave a renewed key but there is no IG_SECRETS_TOKEN to save it. Renew the key by hand before it expires.';
    TOKEN = j.access_token;
  }
}
async function saveSecret(name, value) {
  const sodium = (await import('libsodium-wrappers')).default; await sodium.ready;
  const gh = async (method, p, body) => {
    const r = await fetch('https://api.github.com' + p, { method, headers: { Authorization: 'Bearer ' + process.env.IG_SECRETS_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'chinarnet-social', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error('GitHub ' + r.status); return r.status === 204 || r.status === 201 ? {} : r.json();
  };
  const pk = await gh('GET', `/repos/${REPO}/actions/secrets/public-key`);
  const enc = sodium.crypto_box_seal(sodium.from_string(value), sodium.from_base64(pk.key, sodium.base64_variants.ORIGINAL));
  await gh('PUT', `/repos/${REPO}/actions/secrets/${name}`, { encrypted_value: sodium.to_base64(enc, sodium.base64_variants.ORIGINAL), key_id: pk.key_id });
}

/* ---------- reach and engagement ---------- */
async function collect(acc) {
  const today = L.istDate(now);
  if (acc.followers != null) { state.followers = state.followers.filter(f => f.d !== today); state.followers.push({ d: today, n: acc.followers }); state.followers = state.followers.slice(-120) }
  // posts deleted in the Instagram app: no longer in the account's media list, so marked "deleted" (not counted or shown as live)
  try {
    const live = new Set(); let next = `/${acc.id}/media`, params = { fields: 'id', limit: '100' };
    for (let page = 0; next && page < 5; page++) { const j = await ig('GET', next, params); (j.data || []).forEach(m => live.add(String(m.id))); next = j.paging && j.paging.next; params = {} }
    if (live.size) for (const p of state.posts) if (p.status === 'published' && p.mediaId && !live.has(String(p.mediaId)) && now - Date.parse(p.time) > 15 * 60e3) {
      p.status = 'deleted'; p.deletedSeen = new Date().toISOString(); log('deleted on Instagram:', p.type, p.permalink || p.mediaId);
    }
  } catch (e) { log('could not list the account\'s posts:', e.message) }
  let noFigures = 0;
  for (const p of state.posts) {
    if (p.status !== 'published' || !p.mediaId) continue;
    const age = now - Date.parse(p.time);
    if (age < 2 * 3600e3 || age > 45 * 864e5) continue;
    if (p.metricsAt && now - Date.parse(p.metricsAt) < 6 * 3600e3) continue;
    const want = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'total_interactions'].concat(p.mediaType === 'REELS' || p.type.endsWith('_reel') ? ['ig_reels_avg_watch_time'] : []);
    const got = {}; let why = '';
    const read = j => (j.data || []).forEach(x => { const v = x.total_value ? x.total_value.value : x.values && x.values[0] && x.values[0].value; if (typeof v === 'number') got[x.name] = v });
    try { read(await ig('GET', `/${p.mediaId}/insights`, { metric: want.join(',') })) }
    catch (e) { why = e.message; for (const m of want) { try { read(await ig('GET', `/${p.mediaId}/insights`, { metric: m })) } catch (e2) { why = e2.message } } }
    // why Instagram gave no figures is kept for social/report.md (never the key), and after 3 posts in a row without any the rest wait for the next run
    if (Object.keys(got).length) { p.metrics = got; p.metricsAt = new Date().toISOString(); state.insights = { ok: true, at: p.metricsAt }; noFigures = 0 }
    else { state.insights = { ok: false, at: new Date().toISOString(), error: (TOKEN ? String(why || 'empty answer').split(TOKEN).join('[key]') : 'no key').slice(0, 200) }; log('no Instagram figures:', state.insights.error); if (++noFigures >= 3) break }
  }
}

/* ---------- pictures from outside: freely licensed place photos, NASA satellite imagery ---------- */
async function dataUrl(u, type) {
  const r = await fetch(u, { headers: { 'User-Agent': 'ChinarNet-social/1.0 (https://github.com/knyqht/chinarnet)' } });
  if (!r.ok) throw new Error('download ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()); if (b.length < 2000) throw new Error('image too small');
  return `data:${type || r.headers.get('content-type') || 'image/jpeg'};base64,` + b.toString('base64');
}
// iPhone photos (HEIC/HEIF) made into JPEG with libheif's heif-dec (called heif-convert in older versions).
// It turns the picture upright and keeps the date and GPS (EXIF), with the orientation reset to normal.
const isHeic = p => /\.hei[cf]$/i.test(p);
function heicToJpeg(buf, name) {
  const dir = path.join(ROOT, 'out/social/heic'); fs.mkdirSync(dir, { recursive: true });
  const src = path.join(dir, name + '.heic'), out = path.join(dir, name + '.jpg');
  fs.writeFileSync(src, buf);
  const mine = () => fs.readdirSync(dir).filter(f => f.startsWith(name));
  try {
    let done = false;
    for (const tool of ['heif-dec', 'heif-convert']) {
      try { execFileSync(tool, ['-q', '88', src, out], { stdio: 'pipe' }); done = true; break }
      catch (e) { if (e.code !== 'ENOENT') throw new Error(tool + ': ' + String(e.stderr || e.message).trim().split('\n')[0]) }
    }
    if (!done) { const e = new Error('HEIC converter not installed'); e.retry = true; throw e }
    // a file holding several pictures gives name-1.jpg, name-2.jpg…; depth or other helper images are not wanted
    const jpg = mine().filter(f => f.endsWith('.jpg') && !/-(depth|aux|alpha|hdr|gain)/i.test(f)).sort()[0];
    if (!jpg) throw new Error('HEIC gave no picture');
    return fs.readFileSync(path.join(dir, jpg));
  } finally { for (const f of mine()) fs.rmSync(path.join(dir, f), { force: true }) }
}
// a photographer's photo as a data URL for the drawing page (HEIC is made into JPEG, which Chrome can show)
async function mediaSrc(m) {
  if (!isHeic(m.path)) return dataUrl(m.url);
  const r = await fetch(m.url); if (!r.ok) throw new Error('download ' + r.status);
  return 'data:image/jpeg;base64,' + heicToJpeg(Buffer.from(await r.arrayBuffer()), m.sha).toString('base64');
}
// A stock clip made ready for the drawing page: 1080×1920, 30 fps, 20 s (looped if shorter), no sound, WebM so any Chrome plays it.
// Returns the path the page loads it from (served by staticServer).
async function videoClip(u, id) {
  let b;
  if (/^https?:/.test(u)) { const r = await fetch(u); if (!r.ok) throw new Error('video download ' + r.status); b = Buffer.from(await r.arrayBuffer()) }
  else b = fs.readFileSync(path.join(ROOT, u));   // the owner's own clip, kept in the repository (social/clips)
  if (b.length < 100000) throw new Error('video too small');
  if (b.length > 200e6) throw new Error('video too large');
  const dir = path.join(ROOT, 'out/social', id); fs.mkdirSync(dir, { recursive: true });
  const src = path.join(dir, 'stock.mp4'), out = path.join(dir, 'stock.webm'); fs.writeFileSync(src, b);
  const run = vf => new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-stream_loop', '-1', '-i', src, '-t', '20', '-an',
      '-vf', vf, '-c:v', 'libvpx', '-b:v', '8M', '-deadline', 'realtime', '-cpu-used', '4', '-auto-alt-ref', '0', out], { stdio: 'inherit' });
    ff.on('error', reject); ff.on('close', c => c === 0 ? resolve() : reject(new Error('ffmpeg (stock clip) exited with ' + c)));
  });
  const fit = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30';
  // HDR footage (iPhone HLG / Dolby Vision, or HDR10) is brought to normal colours first, or it looks grey and faded
  let hdr = '';
  try { hdr = ((JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer', '-print_format', 'json', src], { encoding: 'utf8' })).streams || [])[0] || {}).color_transfer || '' } catch { }
  if (/arib-std-b67|smpte2084/.test(hdr)) {
    const tone = 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,';
    try { await run(tone + fit); log('HDR clip (' + hdr + ') changed to normal colours') }
    catch (e) { log('HDR colour change failed, using the clip as it is:', e.message); await run(fit) }
  } else await run(fit);
  fs.rmSync(src, { force: true });
  return '/' + path.relative(ROOT, out).split(path.sep).join('/');
}
// Today's official bulletins from IMD Meteorological Centre Srinagar, as text (pdftotext from poppler-utils), then read by social/lib.mjs
async function imdData(stateOnly = false) {
  const dir = path.join(ROOT, 'out/social/imd'); fs.mkdirSync(dir, { recursive: true });
  const text = async name => {
    const r = await fetch(`https://mausam.imd.gov.in/srinagar/mcdata/${name}.pdf`, { headers: { 'User-Agent': 'Mozilla/5.0 (ChinarNet-social/1.0)' } });
    if (!r.ok) throw new Error(`IMD ${name}.pdf: ${r.status}`);
    const pdf = path.join(dir, name + '.pdf'); fs.writeFileSync(pdf, Buffer.from(await r.arrayBuffer()));
    execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', pdf, pdf.replace(/\.pdf$/, '.txt')]);
    return fs.readFileSync(pdf.replace(/\.pdf$/, '.txt'), 'utf8');
  };
  try {
    const st = L.parseImdState(await text('state'));
    if (stateOnly) return st;
    const brief = L.imdBrief(L.parseImdDaily(await text('daily')), st, L.istDate(now));
    log('IMD:', brief.problem || brief.title);
    return brief;
  } catch (e) { return { problem: e.message } }
}
/* ---------- the photographer's uploads (social/config.json "media": {"repo": "owner/name"}) ----------
   The file list comes from a blob-less clone (no API limits); each new file is downloaded once and read with ffprobe
   (size, length, upright or sideways, date, GPS) and, for JPEGs, its EXIF. The results stay in social/media.json. */
const MC = cfg.media || {};
let MEDIA = null;
async function media() {
  if (MEDIA) return MEDIA;
  MEDIA = [];
  if (!MC.repo) return MEDIA;
  const cat = readJSON('social/media.json', { items: [] });
  try {
    const dir = path.join(ROOT, 'out/social/media-repo'); fs.rmSync(dir, { recursive: true, force: true });
    execFileSync('git', ['clone', '-q', '--depth', '1', '--filter=blob:none', '--no-checkout', '--branch', MC.branch || 'main', `https://github.com/${MC.repo}.git`, dir], { stdio: 'pipe' });
    const files = execFileSync('git', ['-C', dir, 'ls-tree', '-r', '-l', 'HEAD'], { encoding: 'utf8' }).split('\n')
      .map(l => l.match(/^\d+ blob ([0-9a-f]+)\s+(\d+)\t(.+)$/)).filter(Boolean).map(m => ({ sha: m[1], size: +m[2], path: m[3] }))
      .filter(f => /\.(jpe?g|png|hei[cf]|mp4|mov|m4v|webm)$/i.test(f.path));
    const known = new Map((cat.items || []).map(i => [i.path + '@' + i.sha, i]));
    let fresh = 0;
    for (const f of files) {
      const k = known.get(f.path + '@' + f.sha);
      if (k) { MEDIA.push(k); continue }
      if (fresh >= 12) continue;   // a big upload is read over a few runs
      fresh++;
      try { MEDIA.push(await analyse(f)); log('media: read', f.path) }
      catch (e) { log('media: could not read', f.path, e.message); if (e.retry) continue; MEDIA.push({ path: f.path, sha: f.sha, bad: e.message.slice(0, 120) }) }
    }
    writeJSON('social/media.json', { note: 'The photographer\'s photos and videos as the robot read them (scripts/social.mjs). Made automatically: do not edit.', repo: MC.repo, scanned: new Date().toISOString(), items: MEDIA });
  } catch (e) { log('media repository not read:', String(e.message).split('\n')[0]); MEDIA = (cat.items || []).slice() }
  return MEDIA;
}
const rawUrl = p => `https://raw.githubusercontent.com/${MC.repo}/${MC.branch || 'main'}/${p.split('/').map(encodeURIComponent).join('/')}`;
async function analyse(f) {
  if (f.size > 100e6) throw new Error('over 100 MB');
  const r = await fetch(rawUrl(f.path)); if (!r.ok) throw new Error('download ' + r.status);
  let buf = Buffer.from(await r.arrayBuffer());
  const heic = isHeic(f.path);
  if (heic) buf = heicToJpeg(buf, f.sha);   // read as the JPEG it becomes (already upright)
  const dir = path.join(ROOT, 'out/social/media-scan'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, f.sha + (heic ? '.jpg' : path.extname(f.path).toLowerCase())); fs.writeFileSync(file, buf);
  let pr; try { pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { encoding: 'utf8' })) } finally { fs.rmSync(file, { force: true }) }
  const video = /\.(mp4|mov|m4v|webm)$/i.test(f.path), v = (pr.streams || []).find(s => s.codec_type === 'video') || {};
  let w = v.width || 0, h = v.height || 0;
  const rot = Math.abs(+((v.tags && v.tags.rotate) || ((v.side_data_list || []).find(d => d.rotation != null) || {}).rotation || 0));
  if (rot === 90 || rot === 270) [w, h] = [h, w];
  const tg = { ...((pr.format && pr.format.tags) || {}), ...(v.tags || {}) };
  let date = '', lat = null, lon = null;
  const ct = tg['com.apple.quicktime.creationdate'] || tg.creation_time;
  if (ct && !isNaN(Date.parse(ct))) date = L.istDate(Date.parse(ct));
  const loc = String(tg['com.apple.quicktime.location.ISO6709'] || tg.location || '').match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
  if (loc) { lat = +loc[1]; lon = +loc[2] }
  if (!video) { const ex = L.exif(buf); if (ex.date) date = ex.date; if (ex.lat != null) { lat = ex.lat; lon = ex.lon } if (ex.orientation >= 5 && !heic) [w, h] = [h, w] }
  if (!w || !h) throw new Error('not a readable picture');
  if (Math.min(w, h) < 600) throw new Error(`too small (${w}×${h})`);
  const tags = L.mediaTags(f.path);
  return { path: f.path, sha: f.sha, kind: video ? 'video' : 'photo', w, h, portrait: h > w, dur: video ? Math.round(+(pr.format && pr.format.duration) || 0) : 0,
    date: date || L.istDate(now), dateFrom: date ? 'file' : 'upload', lat, lon, place: L.mediaPlace(tags, lat, lon), tags, url: rawUrl(f.path) };
}
// files already used: a video never twice, a photo not again within 30 days
const usedMedia = kind => (state.used.media || []).filter(u => kind === 'video' || now - Date.parse(u.d) < 30 * 864e5).map(u => u.p);
async function addPictures(it) {
  it.mediaUsed = [];
  // a story from outside J&K: NASA's satellite picture of the place (no borders); without it the reel would show Kashmir, so it is held
  if (it.type === 'news_reel' && it.story.scope) {
    const m = W.satelliteUrl(it.story.at);
    for (let i = 0; i < 3 && !it.geo; i++) try { it.geo = { src: await dataUrl(m.url, 'image/jpeg'), x: m.x, y: m.y } } catch (e) { log('no satellite picture:', e.message); await new Promise(r => setTimeout(r, 4000)) }
    if (!it.geo) (it.problems = it.problems || []).push('no satellite picture of ' + it.story.at.name);
    return;
  }
  // the forecast map reel: NASA's Blue Marble from the Mediterranean to Tibet (no borders); without it the reel is held
  if (it.type === 'track_reel') {
    for (let i = 0; i < 3 && !it.base; i++) try { it.base = await dataUrl(W.BASE_URL, 'image/jpeg') } catch (e) { log('no satellite picture:', e.message); await sleep(4000) }
    if (!it.base) (it.problems = it.problems || []).push('no satellite picture for the map');
    return;
  }
  // the photographer's video for a news reel: same place or topic, taken in the last 14 days
  if (!(it.clip && it.clip.file) && it.type === 'news_reel' && MC.repo) {
    const text = L.cleanTitle(it.story.title) + ' ' + L.lede(it.story), place = L.findPlace(text, false);
    const m = L.pickMedia(await media(), { kind: 'video', text, place: place && place.name, days: 14, used: usedMedia('video'), now });
    if (m) {
      try {
        const when = m.date === L.istDate(now) ? 'TODAY' : L.niceDate(m.date).toUpperCase();
        it.video = { credit: MC.credit || 'Video: ChinarNet', short: MC.credit || 'Video: ChinarNet', tag: `OUR CAMERA · ${when}`, src: await videoClip(m.url, it.id) };
        it.mediaUsed.push(m.path); log('photographer video:', m.path); return;
      } catch (e) { log('photographer video not used:', e.message); delete it.video }
    }
  }
  // the owner's own footage (social/request.json "clip"): it is the reel's moving background, credited to ChinarNet
  if (it.clip && it.clip.file && it.type === 'news_reel') {
    it.video = { credit: it.clip.credit || 'Video: ChinarNet', short: it.clip.credit || 'Video: ChinarNet', tag: it.clip.tag ?? 'OUR CAMERA', src: await videoClip(it.clip.file, it.id) };
    log('own clip:', it.clip.file); return;
  }
  // the photo the owner chose (social/request.json "photo": a Wikimedia Commons file name)
  if (it.reqPhoto && it.type === 'news_reel' && !it.video) {
    const text = L.cleanTitle(it.story.title) + ' ' + L.lede(it.story);
    try { const p = await L.commonsFile(it.reqPhoto, L.findTopic(text)); it.photo = { ...p, src: await dataUrl(p.url) }; log('chosen photo:', p.title, p.credit); return }
    catch (e) { log('chosen photo not used:', e.message) }
  }
  if (it.type === 'news_reel' && cfg.photos !== false) {
    const text = L.cleanTitle(it.story.title) + ' ' + L.lede(it.story);
    const topic = L.findTopic(text), place = L.findPlace(text, false);
    // 1. a moving clip for the topic (free stock video), 2. a photo of the topic itself, 3. a photo of the place
    if (topic && cfg.video !== false && process.env.PIXABAY_API_KEY) {
      try { const v = await L.stockVideo(topic, it.key, process.env.PIXABAY_API_KEY); if (v) { it.video = { ...v, src: await videoClip(v.url, it.id) }; log('video:', v.query, v.credit) } }
      catch (e) { log('no video:', e.message); delete it.video }
    }
    if (!it.video && topic && topic.commons) { try { const p = await L.commonsPhoto(topic.commons, it.key, fetch, undefined, topic); if (p) { it.photo = { ...p, src: await dataUrl(p.url) }; log('topic photo:', p.title, p.credit) } } catch (e) { log('no topic photo:', e.message) } }
    if (!it.video && !it.photo && place) { try { const p = await L.commonsPhoto(place.name, it.key); if (p) { it.photo = { ...p, src: await dataUrl(p.url) }; log('photo:', p.title, p.credit) } } catch (e) { log('no photo:', e.message) } }
  }
  if ((it.type === 'ca_carousel' || it.type === 'weekly_roundup') && cfg.photos !== false) {
    // a freely licensed photo for each story whose headline names a place; never the same photo twice in one post
    const titles = it.type === 'weekly_roundup' ? it.week.map(x => x.t) : it.stories.map(s => s.title);
    const used = new Set(); it.photos = [];
    for (const [i, t] of titles.entries()) {
      const place = L.findPlace(L.cleanTitle(t), false), topic = L.findTopic(L.cleanTitle(t)); it.photos[i] = null;
      // the photographer's own photo of that place or topic first (taken in the last 120 days)
      if (MC.repo) {
        const m = L.pickMedia(await media(), { kind: 'photo', text: L.cleanTitle(t), place: place && place.name, days: 120, used: [...usedMedia('photo'), ...it.mediaUsed], now });
        if (m) try { it.photos[i] = { url: m.url, page: '', tag: (topic && topic.tag) || (m.place || '').toUpperCase(), credit: MC.photoCredit || 'Photo: ChinarNet', short: '© ChinarNet', title: m.path, src: await mediaSrc(m) }; it.mediaUsed.push(m.path); used.add(m.url); log('photographer photo', i + 1, m.path); continue }
          catch (e) { log('photographer photo not used:', e.message) }
      }
      // a photo of the story's topic first (the tunnel, the airport), then of its place
      const tries = [...(topic && topic.commons ? [[topic.commons, topic]] : []), ...(place ? [[place.name, null]] : [])];
      for (const [term, tp] of tries) {
        for (const seed of [it.key + i, it.key + i + 'b']) {
          try { const p = await L.commonsPhoto(term, seed, fetch, undefined, tp); if (p && !used.has(p.url)) { used.add(p.url); it.photos[i] = { ...p, src: await dataUrl(p.url) }; log('photo', i + 1, p.title); break } }
          catch (e) { log('no photo for', term, e.message); break }
        }
        if (it.photos[i]) break;
      }
    }
  }
  // district reel: today's temperatures for the district's towns from Open-Meteo (no key needed); the reel goes ahead without them if this fails
  if (it.type === 'district_reel' && (it.district.towns || []).length) {
    const T = it.district.towns, D = it.district.eve ? 1 : 0;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${T.map(t => t[1]).join(',')}&longitude=${T.map(t => t[2]).join(',')}&daily=temperature_2m_min,temperature_2m_max,snowfall_sum&timezone=Asia%2FKolkata&forecast_days=2`);
      if (!r.ok) throw new Error('Open-Meteo ' + r.status);
      const j = [].concat(await r.json());
      it.townPins = T.map((t, i) => { const d = (j[i] || {}).daily || {}; return { name: t[0], lat: t[1], lon: t[2], min: (d.temperature_2m_min || [])[D], max: (d.temperature_2m_max || [])[D], snow: Math.round(((d.snowfall_sum || [])[D] || 0) * 10) / 10 } })
        .filter(p => typeof p.min === 'number' && typeof p.max === 'number');
      log('town temperatures for', it.district.name + ':', it.townPins.length);
    } catch (e) { log('town temperatures', e.message) }
  }
  if (it.type === 'weather_reel' || it.type === 'alert_reel') {
    const bbox = [29.0, 72.7, 36.8, 78.0];   // south, west, north, east
    const wms = (layer, fmt, date) => `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&CRS=EPSG:4326&BBOX=${bbox.join(',')}&WIDTH=1100&HEIGHT=1950&FORMAT=${fmt}&TRANSPARENT=TRUE&TIME=${date}`;
    for (const back of [1, 2, 3]) {   // the newest clear-ish day NASA has
      const d = L.istDate(now - back * 864e5);
      try {
        const tc = await dataUrl(wms('VIIRS_NOAA20_CorrectedReflectance_TrueColor', 'image/jpeg', d), 'image/jpeg');
        if (tc.length < 60000) continue;
        const snow = await dataUrl(wms('VIIRS_NOAA20_NDSI_Snow_Cover', 'image/png', it.weather.snowDate || d), 'image/png').catch(() => null);
        it.sat = { bbox, truecolor: tc, snow, date: d }; log('satellite picture of', d); break;
      } catch (e) { log('satellite', d, e.message) }
    }
  }
}

// a finished video (social/ready.json), kept as a GitHub release file of this repository, never in git; it must be exactly the approved one
async function fetchReady(it) {
  const R = it.ready, dir = path.join(ROOT, 'out/social', it.id), f = path.join(dir, 'reel.mp4');
  if (!R.video.startsWith(`https://github.com/${REPO}/releases/download/`)) throw new Error('ready reel: the video must be a release file of this repository');
  fs.mkdirSync(dir, { recursive: true });
  const r = await fetch(R.video); if (!r.ok) throw new Error('ready reel: video not found, HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (createHash('sha256').update(buf).digest('hex') !== R.sha256) throw new Error('ready reel: not the approved video');
  fs.writeFileSync(f, buf); it.files = [f]; it.cover = path.join(dir, 'cover.jpg');
  const small = path.join(dir, 'small.jpg'), at = String((R.coverMs ?? 6000) / 1000);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', at, '-i', f, '-frames:v', '1', it.cover]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', it.cover, '-vf', 'scale=360:-2', small]);
  it.thumb = fs.readFileSync(small); log('ready video', buf.length, 'bytes');
}

/* ---------- drawing posts in Chrome ---------- */
function staticServer() {
  const types = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webm': 'video/webm' };
  const srv = http.createServer((req, res) => {
    const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    // only files inside the project, never its .git folder (which holds the run's GitHub key)
    if (!p.startsWith(ROOT + path.sep) || /[\\/]\.git([\\/]|$)/.test(p.slice(ROOT.length)) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const c of ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (fs.existsSync(c)) return c;
  throw new Error('Chrome not found');
}
async function render(it) {
  const puppeteer = (await import('puppeteer-core')).default;
  const srv = await staticServer();
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    const pageErrors = [];
    page.on('pageerror', e => { log('page error:', e.message); pageErrors.push('drawing error: ' + e.message) });
    // colours follow the season build.ps1 found from Srinagar's weather (data.json); a test can pass it.season
    const season = it.season || L.seasonOf(readJSON('data.json', {}));
    await page.goto(`http://127.0.0.1:${srv.address().port}/social/render.html?season=${season}`, { waitUntil: 'networkidle0', timeout: 60e3 });
    await page.evaluate(() => window.R.ready);
    const dir = path.join(ROOT, 'out/social', it.id); fs.mkdirSync(dir, { recursive: true });
    const sp = Object.assign(L.spec(it), { photo: it.photo || null, sat: it.sat || null, geo: it.geo || null, forStory: storyOnly(it), ...(it.type === 'track_reel' ? { base: it.base, grid: it.grid } : {}) });
    if (sp.kind === 'reel') {
      const info = await page.evaluate(s => window.R.reel(s), sp);
      it.files = [path.join(dir, 'reel.mp4')]; it.cover = path.join(dir, 'cover.jpg');
      fs.writeFileSync(it.cover, Buffer.from((await page.evaluate(c => window.R.frame(c, .9), info.cover || 7)).split(',')[1], 'base64'));
      const pins = await page.evaluate(() => typeof RS !== 'undefined' && RS.pins ? RS.pins.length : 0).catch(() => 0);
      await encode(page, info, it.files[0], { mood: sp.sound || 'news', season, pins, seed: parseInt(L.hashStr(it.id), 36), outro: info.outro, cues: info.cues, suite: info.suite });
    } else {
      const urls = await page.evaluate(s => window.R.cards(s), sp);
      it.files = urls.map((u, i) => { const f = path.join(dir, `${i + 1}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f });
      // story frames at 1080 x 1920: every slide for a story-only post, the first slide for a feed post
      const st = await page.evaluate(u => window.R.story(u), storyOnly(it) ? urls.slice(0, 8) : urls.slice(0, 1));
      it.storyFiles = st.map((u, i) => { const f = path.join(dir, `s${i + 1}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f });
    }
    // small preview for the drafts page in the repository
    const first = it.cover || it.files[0];
    it.thumb = Buffer.from((await page.evaluate((s, w) => window.R.small(s, w), 'data:image/jpeg;base64,' + fs.readFileSync(first).toString('base64'), 360)).split(',')[1], 'base64');
    // what the drawing itself found wrong (text that does not fit, a photo that did not load)
    it.problems = [...(it.problems || []), ...pageErrors, ...(await page.evaluate(() => window.R.problems || []))];
    log('made', it.type, it.files.length, 'file(s)');
  } finally { await browser.close(); srv.close() }
}
async function encode(page, info, out, snd) {
  const fps = info.fps, dur = info.duration, frames = Math.round(fps * dur);
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-'];
  if (cfg.audio !== 'none') {
    const { soundtrack, seasonSuite } = await import('../social/sound.mjs');
    const wav = path.join(path.dirname(out), 'sound.wav');
    fs.writeFileSync(wav, (snd.suite ? seasonSuite : soundtrack)({ ...snd, parts: snd.suite, duration: dur }));   // a suite: one season's sound after another (the introduction reel)
    args.push('-i', wav, '-map', '0:v', '-map', '1:a', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', dur > 30 ? '128k' : '160k', '-ar', '48000');
  } else args.push('-an');
  const long = dur > 30;   // a long reel (the 89 s farm advisory) is kept small: Instagram's one-piece upload failed on a 45 MB file
  args.push('-c:v', 'libx264', '-preset', long ? 'medium' : 'slow', '-crf', long ? '23' : '16', '-maxrate', long ? '3M' : '20M', '-bufsize', long ? '6M' : '40M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(fps), '-shortest', '-movflags', '+faststart', out);
  await new Promise(async (resolve, reject) => {
    const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
    ff.on('error', reject);
    ff.on('close', code => code === 0 ? resolve() : reject(new Error('ffmpeg exited with ' + code)));
    try {
      for (let i = 0; i < frames; i++) {
        const du = await page.evaluate(t => window.R.frame(t, .92), i / fps);
        if (!ff.stdin.write(Buffer.from(du.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
      }
      ff.stdin.end();
    } catch (e) { ff.kill(); reject(e) }
  });
}
/* ---------- putting images where Instagram can fetch them ---------- */
function git(...a) { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim() }
async function hostImages(it) {
  const rel = `social/media/${it.id}`;
  fs.mkdirSync(path.join(ROOT, rel), { recursive: true });
  const names = [...it.files, ...(it.storyFiles || [])].map(f => { const n = path.basename(f); fs.copyFileSync(f, path.join(ROOT, rel, n)); return n });
  git('add', rel); git('commit', '-q', '-m', `Instagram images for ${it.id}`);
  for (let i = 0; ; i++) { try { git('pull', '-q', '--rebase', '--autostash', 'origin', 'main'); git('push', '-q', 'origin', 'HEAD:main'); break } catch (e) { if (i >= 3) throw e; await sleep(4000) } }
  const sha = git('rev-parse', 'HEAD');
  const urls = names.map(n => `https://raw.githubusercontent.com/${REPO}/${sha}/${rel}/${n}`);
  for (const u of urls) { for (let i = 0; i < 20; i++) { const r = await fetch(u, { method: 'HEAD' }); if (r.ok) break; await sleep(3000) } }
  // the post's own images first, then its story frames (s1.jpg …)
  const all = urls; return { urls: all.filter(u => !/\/s\d+\.jpg$/.test(u)), storyUrls: all.filter(u => /\/s\d+\.jpg$/.test(u)) };
}
function pruneMedia() {
  const dir = path.join(ROOT, 'social/media'); if (!fs.existsSync(dir)) return;
  const keep = new Date(now + 5.5 * 3600e3 - 3 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  for (const d of fs.readdirSync(dir)) if (d.slice(0, 8) < keep) fs.rmSync(path.join(dir, d), { recursive: true, force: true });
}

/* ---------- the run ----------
   --plan : decide whether there is something to post now (fast, no Chrome needed); writes out/social/plan.json
   --make : make the planned post, save it as a draft, and post it when posting is on */
const PLAN = path.join(ROOT, 'out/social/plan.json');
async function main() {
  fs.mkdirSync(path.join(ROOT, 'out/social'), { recursive: true });
  if (!arg.make) {
    log(`Posting is ${LIVE ? 'ON' : 'OFF (drafts only)'}${TOKEN ? '' : ', no Instagram key set'}.`);
    if (LIVE) { try { await refreshToken(); const acc = await igAccount(); log('Account @' + acc.username, acc.followers, 'followers'); await collect(acc) } catch (e) { problem(e.message) } }
    log(`YouTube Shorts are ${YT_ON ? 'ON (' + (YTC.privacy || 'private') + ')' : 'OFF'}.`);
    if (YT_ON) { try { await ytCollect() } catch (e) { problem(e.message) } }
    const data = siteData(), ca = readJSON('ca-archive.json', {});
    // a new season changes every colour: say so once on the phone
    const season = L.seasonOf(data);
    if (state.season && state.season !== season) {
      const S = L.SEASONS[season];
      log('Season changed to', season);
      await notify(`ChinarNet is now in ${S.name} colours`, `${S.name} (${S.local}) has begun: ${(data.season && data.season.why) || 'new season'}. The website, reels and posts now use the ${S.name.toLowerCase()} colours.`, { tags: ['art'] });
    }
    state.season = season;
    // social/request.json {"date": "YYYY-MM-DD", "types": [...]}: posts asked for by the owner that day, made one per run, each once
    const lastPost = Math.max(0, ...state.posts.filter(p => !p.ytOnly).map(p => Date.parse(p.time)));
    const tooSoon = t => t === 'ready_reel' && !req.now && now - lastPost < ((cfg.pacing || {}).minGapMinutes ?? 180) * 60e3;   // a ready reel keeps the usual gap, unless the owner said "now"
    let force = arg.type && arg.type !== true ? arg.type : '', requested = false;
    const req = readJSON('social/request.json', {});
    if (!force && req.date === L.istDate(now) && Array.isArray(req.types) && L.istHour(now) < (req.until ?? 22)) {
      // a type listed twice is made twice: count what was already made for the request today
      // (made once, failed or not: a platform that failed gets its own single retry, below)
      const made = {}; state.posts.filter(p => L.istDate(p.time) === req.date && p.requested).forEach(p => { made[p.type] = (made[p.type] || 0) + 1 });
      const seen = {}; force = req.types.find(t => { seen[t] = (seen[t] || 0) + 1; return L.TYPES.includes(t) && !((req.after || {})[t] > istTime(now).slice(6, 11)) && !tooSoon(t) && seen[t] > (made[t] || 0) }) || '';
      if (force) { log('Asked for by the owner today:', force); requested = true }
    }
    // the big stories from the rest of India, the subcontinent and the world (social/wide.mjs), read only when a post could go out now
    const hr = L.istHour(now);
    if ((cfg.wide || {}).enabled && (requested || hr >= 7 && hr < 23 && (now - lastPost) / 60e3 >= ((cfg.pacing || {}).minGapMinutes ?? 180))) {
      try { data.wide = W.unposted(W.wideStories(await W.readFeeds(fetch, log), now, { minOutlets: cfg.wide.minOutlets ?? 3 }), state, now); log('Big stories outside J&K:', data.wide.length, data.wide.slice(0, 3).map(s => s.title).join(' | ')) }
      catch (e) { log('wider news not read:', e.message) }
    }
    const { items, note } = L.plan({ data, ca, state, config: cfg, now, force, ideas: readJSON('social/ideas.json', { ideas: [] }).ideas, storyMatch: requested && force === 'news_reel' ? req.story : '', again: requested && !!req.again, ready: requested && force === 'ready_reel' ? readJSON('social/ready.json', null) : null, districtName: requested && force === 'district_reel' ? req.district : null });
    if (requested) items.forEach(i => { i.requested = true; if (req.clip && i.type === 'news_reel') i.clip = req.clip; if (req.photo && i.type === 'news_reel') i.reqPhoto = req.photo; const o = req.only && (typeof req.only === 'string' ? req.only : req.only[i.type]); if (o === 'instagram' || o === 'youtube') i.only = o });
    if (note) log(note);
    // Instagram and YouTube are separate: a platform that failed gets ONE more try on a later run the same day,
    // for that platform only; it never holds up new posts or the other platform. Expired retries are dropped.
    const h = L.istHour(now);
    state.retry = state.retry.filter(r => L.istDate(Date.parse(r.at)) === L.istDate(now) && h >= 7 && h < 23
      && (r.platform === 'instagram' ? igOn() : ytUp()) && state.posts.some(p => p.id === r.id)
      && !(Array.isArray(req.stop) && req.stop.includes(r.item && r.item.type)));   // request.json "stop": post types the owner stopped, second tries included
    const due = state.retry.find(r => now >= Date.parse(r.after));
    if (due) {
      state.retry = state.retry.filter(r => r !== due);
      items.unshift(Object.assign(JSON.parse(JSON.stringify(due.item)), { retryOf: due.id, only: due.platform }));
      log(`Second try on ${due.platform}:`, due.item.type);
    }
    // YouTube only: every new checked story from config.youtube.newsMinScore, made after the main post (not one it already covers)
    // (only as many as YouTube still takes in the last 24 hours, one place kept for the main post)
    if (YT_ON && !arg.type) {
      const left = Math.max(0, ytLeft() - (items.length ? 1 : 0));
      if (!ytUp()) log('YouTube on hold after its upload limit until', istTime(Date.parse(state.ytPauseUntil)));
      const yt = L.ytNews(data, state, now, cfg).filter(y => !items.some(i => i.key === y.key)).slice(0, left);
      if (yt.length) { log('YouTube-only news reels:', yt.length); items.push(...yt) }
    }
    const stamp = new Date(now + 5.5 * 3600e3).toISOString().slice(0, 16).replace(/[-:T]/g, '');
    items.forEach((it, n) => { it.id = `${stamp}-${it.type}${it.retryOf ? '-retry' : ''}${it.ytOnly ? '-yt' + n : ''}` });
    fs.writeFileSync(PLAN, JSON.stringify(items));
    if (items.length) log('Planned:', items.map(i => i.type).join(', '));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `make=${items.length ? 1 : 0}\n`);
    return save();
  }
  const items = JSON.parse(fs.readFileSync(PLAN, 'utf8')), data = siteData();   // data: the forecast in news captions
  if (LIVE && items.length) await reconcileIG();
  for (const it of items) {
    const orig = JSON.stringify(it);   // the plan as it was, kept for a retry
    // a retry redoes one platform for a post already made (its record is updated, not added again)
    const retryRec = it.retryOf ? state.posts.find(p => p.id === it.retryOf) : null;
    if (it.retryOf && !retryRec) continue;
    if (retryRec && it.only === 'instagram' && retryRec.status === 'published') { log('Already on Instagram, no second try:', retryRec.id); continue }
    const doIG = !it.only || it.only === 'instagram', doYT = !it.only || it.only === 'youtube';
    if (it.type === 'imd_reel') {
      it.imd = await imdData();
      // not out yet (IMD is late) or not readable: try again on a later run, and give up after 3:30 pm
      if (it.imd.problem && !/read wrongly/.test(it.imd.problem)) {
        log('IMD reel skipped:', it.imd.problem);
        if (!it.retryOf && L.istHour(now) >= 14) { L.markUsed(state, it); problem('IMD reel skipped today: ' + it.imd.problem) }
        else state.imdWait = new Date(now + 55 * 60e3).toISOString();   // try again in an hour; other posts go out meanwhile (plan() in lib.mjs)
        continue;
      }
      it.title = it.imd.title || 'IMD weather data';
    }
    if (it.type === 'morning_brief' || it.type === 'brief_reel') {
      // IMD's 7-day outlook, explained: today's bulletin is not out at 9 am, so yesterday's (or today's if early) is used
      try { const st = await imdData(true); if (st && st.days && st.date >= L.istDate(now - 864e5)) it.brief.imd = st; else log('morning brief: no recent IMD outlook') } catch (e) { log('morning brief: IMD', e.message) }
      it.title = 'Morning brief · ' + L.niceDate(it.brief.date);
    }
    if (it.type === 'agromet_reel') { it.agro = readJSON('social/agromet.json', {}); it.title = it.agro.title || 'Agromet advisory for J&K farmers' }
    // the forecast map reel: the tracker's figures as they are now, and its forecast grid for the drawing (kept out of the plan and state files)
    if (it.type === 'track_reel') { it.track = L.trackBrief(data, now); if (it.track) { it.title = it.track.title; it.grid = data.disturb.grid } else { log('forecast map reel: nothing likely on its way'); continue } }
    if (it.type === 'jobs_card') it.title = 'Exams & jobs · ' + L.niceDate(it.date);
    if (it.type === 'roads_card') it.title = 'Highway status · ' + L.niceDate(it.date);
    if (it.type === 'startup_card') it.title = 'Startups & jobs in J&K · ' + L.niceDate(it.date);
    if (it.type === 'tomorrow_card') it.title = 'Tomorrow’s weather · ' + L.niceDate(it.fc.date);
    if (it.type !== 'ready_reel') await addPictures(it);
    it.caption = L.caption(it, cfg, data, now);
    await (it.type === 'ready_reel' ? fetchReady(it) : render(it));
    const rec = retryRec || { id: it.id, type: it.type, time: new Date().toISOString(), title: it.title || (it.story && it.story.title) || (it.idea && it.idea.title) || (it.weather && it.weather.title) || '', caption: it.caption, status: 'draft', requested: !!it.requested, ...(it.ytOnly ? { ytOnly: true } : {}), ...(it.story && it.story.scope ? { scope: it.story.scope } : {}) };
    // preview and caption kept in the repository (social/drafts); full files in the run's download
    const dd = path.join(ROOT, 'social/drafts'); fs.mkdirSync(dd, { recursive: true });
    if (!retryRec) fs.writeFileSync(path.join(dd, it.id + '.jpg'), it.thumb);
    // checks before posting: anything wrong holds the post (kept as a draft with the reasons), nothing goes out
    // (a retry is checked without its own earlier record, which would look like a repeat of itself)
    const others = retryRec ? { ...state, posts: state.posts.filter(p => p !== retryRec) } : state;
    const issues = [...new Set([...(it.problems || []), ...L.check(it, it.caption, others, now)])];
    const retryLater = platform => state.retry.push({ platform, id: rec.id, item: JSON.parse(orig), at: new Date().toISOString(), after: new Date(Date.now() + 25 * 60e3).toISOString() });
    const lines = [];   // one line per platform for the phone
    let ok = 0, bad = 0;
    if (issues.length) {
      if (retryRec) { problem(`${it.type} second try on ${it.only} stopped by the checks: ${issues.join('; ')}`); continue }
      rec.status = 'held'; rec.held = issues;
      problem(`${it.type} held back, not posted: ${issues.join('; ')}`);
    } else {
      // Instagram, on its own: a failure here changes nothing for YouTube
      // Instagram's own daily cap (social/config.json pacing.igMaxPerDay): past it, a reel goes to YouTube only
      const igToday = state.posts.filter(p => p !== rec && p.status === 'published' && p.permalink && L.istDate(p.time) === L.istDate(now)).length;
      const igFull = !retryRec && cfg.pacing && cfg.pacing.igMaxPerDay && igToday >= cfg.pacing.igMaxPerDay;
      if (doIG && igOn() && igFull) lines.push(`Instagram: daily limit of ${cfg.pacing.igMaxPerDay} reached, kept as a draft`);
      else if (doIG && igOn()) {
        try {
          const acc = await igAccount(); rec.followersAtPost = acc.followers || 0;
          const hosted = it.type.endsWith('_reel') ? null : await hostImages(it);
          if (hosted && storyOnly(it)) {
            // story only: every frame in order; the post counts as made if at least the first frame went up
            const ids = [];
            for (const [i, u] of hosted.storyUrls.entries()) {
              try { ids.push((await storyImage(acc, u)).mediaId) }
              catch (e) { log(`story frame ${i + 1} failed:`, e.message); if (!ids.length) throw e; rec.storyError = e.message.slice(0, 160); break }
            }
            Object.assign(rec, { status: 'published', mediaType: 'STORY', story: { ids } }); delete rec.igError; ok++;
            log('story posted', it.type, ids.length, 'frame(s)'); lines.push(`Instagram story: ${ids.length} of ${hosted.storyUrls.length} frame(s) posted`);
          } else {
            const res = hosted ? await postImages(acc, hosted.urls, it.caption) : await postReel(acc, it.files[0], it.caption, it.ready && it.ready.coverMs);
            Object.assign(rec, res, { status: 'published' }); delete rec.igError; ok++;
            if (res.igWarning && BLOCKED.test(res.igWarning)) { state.igPauseUntil = new Date(Date.now() + 24 * 3600e3).toISOString(); lines.push('Instagram flagged the account: Instagram posting is on hold for 24 hours.') }
            log('posted', it.type, res.permalink); lines.push(res.igWarning ? 'Instagram: posted (Instagram answered with an error, but the post is up)' : 'Instagram: posted');
            // and to the story: a failure here is only noted, the post itself stands
            if (cfg.stories !== false) try { const s = await postStory(acc, it, hosted && hosted.storyUrls); rec.story = { id: s.mediaId }; lines.push('Instagram story: shared') }
              catch (e) { rec.story = { error: e.message.slice(0, 160) }; log('story not shared:', e.message); lines.push('Instagram story: not shared') }
          }
        } catch (e) {
          rec.status = 'failed'; rec.igError = e.message.slice(0, 200); rec.igTries = (rec.igTries || 0) + 1; bad++;
          problem(`instagram ${it.type}: ${e.message}`);
          const blocked = BLOCKED.test(e.message);
          if (blocked) { state.igPauseUntil = new Date(Date.now() + 24 * 3600e3).toISOString(); state.retry = state.retry.filter(r => r.platform !== 'instagram') }
          else if (rec.igTries < 2) retryLater('instagram');
          lines.push(blocked ? `Instagram: blocked by Instagram (${rec.igError}). Instagram posting is on hold for 24 hours, with no more tries. Check the Instagram app: Settings > Account Status.`
            : `Instagram: failed (${rec.igError}). ${rec.igTries < 2 ? 'One more try on a later run.' : 'Given up for this post.'}`);
        }
      } else if (doIG && !retryRec) lines.push(LIVE ? `Instagram: on hold after Instagram's block until ${new Date(Math.max(...[state.igPauseUntil, cfg.igPauseUntil].map(t => Date.parse(t) || 0)) + 5.5 * 3600e3).toISOString().replace('T', ' ').slice(5, 16)} IST, kept as a draft` : 'Instagram: paused, kept as a draft');
      // YouTube, on its own: a failure here changes nothing for Instagram
      if (doYT && YT_ON && it.type.endsWith('_reel')) {
        if (state.posts.some(p => p !== rec && p.type === it.type && p.title === rec.title && p.youtube && p.youtube.id)) { log('YouTube: this reel is already on YouTube, skipped'); lines.push('YouTube: already uploaded, skipped') }
        else if (!ytUp()) { log('YouTube: on hold after its upload limit'); lines.push(`YouTube: on hold after YouTube's upload limit until ${istTime(Date.parse(state.ytPauseUntil))}, skipped`) }
        else if (!ytLeft()) { log('YouTube: daily limit reached, skipped'); lines.push(`YouTube: ${ytCap()} Shorts in the last 24 hours (the most YouTube takes), skipped`) }
        else try {
          rec.youtube = await postShort(it, it.files[0]); ok++;
          log('YouTube', rec.youtube.privacy, rec.youtube.url); lines.push(`YouTube Short (${rec.youtube.privacy}): ${rec.youtube.url}`);
        } catch (e) {
          const tries = ((rec.youtube && rec.youtube.tries) || 0) + 1; bad++;
          rec.youtube = { status: 'failed', error: e.message.slice(0, 200), tries };
          problem(`youtube ${it.type}: ${e.message}`);
          if (YT_LIMIT.test(e.message)) {
            const ups = ytDay(), first = Math.min(Date.now(), ...ups.map(p => Date.parse(p.time)));
            state.ytPauseUntil = new Date(Math.max(first + 24 * 3600e3, Date.now() + 3 * 3600e3)).toISOString();
            state.ytCap = { n: Math.max(1, ups.length), at: new Date().toISOString() };
            state.retry = state.retry.filter(r => r.platform !== 'youtube');
            lines.push(`YouTube: YouTube's upload limit reached (${ups.length} Shorts in 24 hours). No more tries: YouTube waits until ${istTime(Date.parse(state.ytPauseUntil))}, then keeps under ${state.ytCap.n} a day. Nothing to do; verifying the channel in YouTube Studio raises the limit.`);
          } else {
            if (tries < 2) retryLater('youtube');
            lines.push(`YouTube: failed (${rec.youtube.error}). ${tries < 2 ? 'One more try on a later run.' : 'Given up for this post.'}`);
          }
        }
      }
    }
    // a new post is always marked as made, so a failure never holds up the next one
    if (!retryRec) { L.markUsed(state, it); state.posts.push(rec) }
    if (rec.status === 'published' && (it.mediaUsed || []).length) { rec.media = it.mediaUsed; state.used.media = [...(state.used.media || []), ...it.mediaUsed.map(p => ({ p, d: new Date().toISOString() }))].slice(-500) }
    // tell the phone what happened
    const what = L.cleanTitle(rec.title || String(it.caption || '').split('\n')[0]);
    const again = retryRec ? ' (second try)' : '';
    const click = (rec.status === 'published' && rec.permalink) || (rec.youtube && rec.youtube.url) || `https://github.com/${REPO}/actions`;
    if (it.ytOnly && !bad) log('YouTube-only news reel:', rec.status === 'held' ? 'held: ' + rec.held.join('; ') : lines.join(' | '));   // many a day: the phone hears only of failures
    else if (rec.status === 'held') await notify(`Held back: ${KIND(it.type)}`, `${what}\n\nNot posted because:\n- ${rec.held.join('\n- ')}`, { tags: ['warning'], priority: 4, click: `https://github.com/${REPO}/blob/main/social/report.md` });
    else if (ok || bad) await notify(`${bad ? (ok ? 'Partly posted' : 'Posting failed') : 'Posted'}${again}: ${KIND(it.type)}`, `${what}\n\n${lines.join('\n')}`, { tags: [bad ? (ok ? 'warning' : 'x') : 'white_check_mark'], priority: bad ? 4 : 3, click });
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${it.type}${again} (${rec.status})\n\n${lines.join('  \n')}\n\n\`\`\`\n${it.caption}\n\`\`\`\n\n`);
  }
  save();
}
function save() {
  state.posts = state.posts.slice(-400);
  state.live = LIVE; delete state.lastRun;
  pruneMedia(); writeDrafts();
  writeJSON('social/state.json', state);
  fs.writeFileSync(path.join(ROOT, 'social/report.md'), L.report(state, now));
  log('done');
}
function writeDrafts() {
  const dd = path.join(ROOT, 'social/drafts'); fs.mkdirSync(dd, { recursive: true });
  const recent = state.posts.filter(p => p.status !== 'failed' || (p.youtube && p.youtube.id)).slice(-20).reverse();
  const keep = new Set(recent.map(p => p.id + '.jpg'));
  for (const f of fs.readdirSync(dd)) if (f.endsWith('.jpg') && !keep.has(f)) fs.rmSync(path.join(dd, f));
  const md = ['# Latest Instagram posts and drafts', '', LIVE ? 'Posting is ON.' : 'Posting is OFF: nothing is posted. The full images and videos are in the "instagram-drafts" download on each run of the "Instagram posts" workflow (Actions tab).', ''];
  for (const p of recent) {
    md.push(`## ${L.istDate(p.time)} ${new Date(Date.parse(p.time) + 5.5 * 3600e3).toISOString().slice(11, 16)} \u00b7 ${p.type.replace('_', ' ')} \u00b7 ${p.status}${p.permalink ? ` \u00b7 [open](${p.permalink})` : ''}`, '');
    if (fs.existsSync(path.join(dd, p.id + '.jpg'))) md.push(`![](${p.id}.jpg)`, '');
    if (p.held) md.push('**Held back, not posted:**', '', ...p.held.map(h => '- ' + h), '');
    md.push('```', p.caption || '', '```', '');
  }
  fs.writeFileSync(path.join(dd, 'README.md'), md.join('\n'));
}
main().catch(e => { problem(e.message); try { writeJSON('social/state.json', state) } catch { } console.error(e); process.exit(1) });