// ChinarNet Instagram: choosing what to post, captions, scoring and the report.
// Plain JavaScript with no Node imports, so scripts/social.mjs and a browser test can both use it.

/** ChinarNet's colours for each Kashmiri season. build.ps1 decides the season from Srinagar's weather
 *  (data.json -> season.name); the reels, posts and website all follow it.
 *  accent: tags and bars · hi: highlighted words · word: the "Net" of the name · glow/glow2: logo halo
 *  road/roadGlow: road lines on maps · dot: town markers · logo: which leaf (icons/logo<logo>.svg) */
export const SEASONS = {
  autumn: { name: 'Autumn', local: 'Harud', accent: '#e0242b', hi: '#ffc93c', word: ['#c41e2e', '#e2452a', '#ef7a2c', '#f2a13a'],
    glow: [212, 42, 38], glow2: [247, 165, 60], road: '255,201,80', roadGlow: '255,170,60', dot: '255,90,80', logo: '' },
  winter: { name: 'Winter', local: 'Wandeh', accent: '#2f6bff', hi: '#9fdcff', word: ['#2f6bff', '#4f8cff', '#7fb8ff', '#bfe6ff'],
    glow: [47, 107, 255], glow2: [159, 220, 255], road: '159,220,255', roadGlow: '90,160,255', dot: '120,180,255', logo: '-winter' },
  spring: { name: 'Spring', local: 'Sonth', accent: '#c93d7a', hi: '#f7b6cf', word: ['#c23a74', '#d94f8a', '#ec7fae', '#f7b6cf'],
    glow: [217, 79, 138], glow2: [123, 201, 111], road: '247,182,207', roadGlow: '236,127,174', dot: '240,110,160', logo: '-spring' },
  summer: { name: 'Summer', local: 'Grishm', accent: '#0f8f7e', hi: '#5ee0c8', word: ['#0f8f7e', '#1aa88f', '#3fc9a8', '#b7e36b'],
    glow: [15, 143, 126], glow2: [94, 224, 200], road: '94,224,200', roadGlow: '30,170,150', dot: '70,210,180', logo: '-summer' },
};
// the introduction reel's four scenes, in the order of the year: the season, a picture of it, and what ChinarNet gives then
export const INTRO = [
  { season: 'spring', place: 'Pulwama', head: 'Blossoms on the hills, exams on the calendar', hi: 4, icon: '!', feature: 'JKSSB and JKPSC exam alerts, the day they are out' },
  { season: 'summer', place: 'Srinagar', head: 'Long days on the Dal, long hours of study', hi: 5, icon: '≡', feature: 'J&K current affairs every day, ready for revision' },
  { season: 'autumn', place: 'Budgam', head: 'Chinars turn red, the news keeps moving', hi: 4, icon: '✓', feature: 'J&K news, checked against many reports' },
  { season: 'winter', place: 'Gulmarg', head: 'Snow on the passes, updates through the day', hi: 4, icon: '❄', feature: 'Live weather, snow and road updates' },
];
// real figures and examples for the introduction reel, from the latest update: how many reports were checked, and one of
// each thing ChinarNet makes (a news story confirmed by several outlets, an exam notice, current affairs, the weather)
const SAD = /police|ndps|drug|seiz|crime|court|jail|kill|dead|died|death|dies|accident|attack|terror|militant|injur|arrest|murder|suicide|drown|blast|encounter|crash|rape|missing/i;
export function introFacts(data = {}, ca = {}, now = Date.now()) {
  const st = data.stats || {}, blank = { used: { stories: [], exams: [], ideas: [], weather: [] }, posts: [] };
  const news = storyCandidates(data, blank, now, { minScore: 0, hours: 36 }).filter(s => !s.sensitive && !SAD.test(s.title) && (s.sources || []).length >= 2)
    .sort((a, b) => b.sources.length - a.sources.length || b.score - a.score)[0];
  const e = examCandidates(data, blank, now).find(x => !SAD.test(x.title)) || (data.exams || [])[0];
  const caT = ((ca && ca.items) || []).filter(x => x.t && !SAD.test(x.t)).sort((a, b) => (b.d || '').localeCompare(a.d || '') || (b.s || 0) - (a.s || 0)).slice(0, 4).map(x => cleanTitle(x.t));
  const W = ['Srinagar', 'Gulmarg', 'Pahalgam', 'Jammu'].map(n => (data.weather || []).find(w => w.place === n)).filter(w => w && w.days && w.days[0])
    .map(w => ({ name: w.place, min: Math.round(w.days[0].min), max: Math.round(w.days[0].max), snow: w.days[0].snow || 0 }));
  return {
    stats: { fetched: st.fetched || 0, sources: st.sources || 0, stories: st.stories || 0, duplicates: st.duplicates || 0, lowQuality: st.lowQuality || 0, held: st.held || 0 },
    news: news ? { title: cleanTitle(news.title), n: news.sources.length, sources: news.sources.map(s => s.name).slice(0, 4) } : null,
    exam: e ? { org: e.org, label: e.label || e.kind, title: words(e.title, 22), site: e.site || ORGS[e.org] || '' } : null,
    ca: caT, weather: W };
}
export const seasonOf = data => (data && data.season && SEASONS[data.season.name]) ? data.season.name : 'autumn';

export const PLACES = [
  ['Srinagar', 74.80, 34.08], ['Baramulla', 74.34, 34.20], ['Anantnag', 75.15, 33.73], ['Pulwama', 74.93, 33.87],
  ['Shopian', 74.83, 33.72], ['Kulgam', 75.02, 33.64], ['Budgam', 74.72, 34.02], ['Ganderbal', 74.78, 34.23],
  ['Bandipora', 74.64, 34.42], ['Kupwara', 74.25, 34.53], ['Sonamarg', 75.29, 34.30], ['Gulmarg', 74.38, 34.05],
  ['Pahalgam', 75.33, 34.01], ['Gurez', 74.83, 34.63], ['Zojila', 75.47, 34.28], ['Jammu', 74.86, 32.73],
  ['Kathua', 75.52, 32.37], ['Samba', 75.12, 32.56], ['Udhampur', 75.14, 32.92], ['Reasi', 74.83, 33.08],
  ['Rajouri', 74.31, 33.38], ['Poonch', 74.09, 33.77], ['Doda', 75.55, 33.15], ['Kishtwar', 75.77, 33.31],
  ['Ramban', 75.19, 33.24], ['Banihal', 75.20, 33.43], ['Kargil', 76.13, 34.56], ['Leh', 77.58, 34.16]
].map(([name, lon, lat]) => ({ name, lon, lat }));

// Not news: radio bulletins, live blogs and similar.
const NOT_NEWS = /news on air|bulletin|\blive\b|live updates|horoscope|quiz/i;
// Too minor for a reel or a round-up slide: ceremonies, gifts, greetings, courtesy visits, wishes.
export const TRIVIAL = /\bgift(s|ed|ing)?\b|felicitat|\bgreet(s|ed|ings)?\b|condol|birthday|anniversary|pays? (rich )?tribute|courtesy (call|visit)|\bcalls? on\b|congratulat|extends? wishes|\bwishes\b|hosts? (dinner|lunch|reception)|bids? farewell|photo ?op|selfie|celebrit|bollywood|\bactor\b|\bactress\b|reel star|influencer|souvenir|memento|shawl|\bhonou?rs?\b (him|her)|lauds?\b|hails?\b|praises?\b/i;
// What makes a story matter to an aspirant or to daily life in J&K: a reel needs one of these (or a category that always matters)
const MATTERS = /recruit|vacanc|\bposts?\b.*(advertis|notif|fill)|exam|result|answer key|admit card|syllabus|merit list|jkssb|jkpsc|jkbose|\bboard\b|university|admission|scholarship|scheme|policy|budget|cabinet|\border(s|ed)?\b|\bban(s|ned)?\b|closed|closure|suspend|reopen|highway|\broads?\b|tunnel|bridge|railway|\btrain|flight|airport|snow|rain|weather|advisory|alert|warning|flood|landslide|avalanche|earthquake|\bfire\b|accident|rescue|stranded|power|electricity|water supply|ration|\bfares?\b|price|\btax|court|verdict|election|bypoll|assembly|\blg\b|lieutenant governor|chief minister|cabinet|launch|project|hospital|health|doctor|vaccin|school|teacher|student|farmer|crop|horticult|apple|saffron|tourism|tourist|record|census|survey|gi tag|security|\bopen(s|ed|ing)?\b|inaugurat|reservation|domicile|\bland\b|statehood|internet|\bfraud\b|arrest|chargesheet|terror|encounter|militan|attack|border|ceasefire|crore|lakh/i;
const ALWAYS = new Set(['weather', 'roads', 'education', 'employment']);
export const matters = s => !TRIVIAL.test(s.title) && (ALWAYS.has(s.cat) || MATTERS.test(s.title + ' ' + lede(s)));

/* Topics with their own freely licensed photos (Wikimedia Commons) and stock video search words (Pixabay).
   [what the story says, Commons search, words the photo title must have, tag on screen, Pixabay search] */
export const TOPICS = [
  [/markhor/i, 'Markhor Capra falconeri', /markhor|capra.falconeri/i, 'MARKHOR', 'wild goat mountain'],
  [/hangul|kashmir stag/i, 'Hangul Kashmir stag Cervus hanglu', /hangul|hanglu|kashmir.stag/i, 'HANGUL', 'deer forest'],
  [/zoji-?la tunnel/i, 'Zojila tunnel', /zoji-?la/i, 'ZOJILA TUNNEL', 'tunnel snow'],
  [/z-?morh|sonamarg tunnel/i, 'Z-Morh tunnel Sonamarg', /z-?morh|sonamarg/i, 'Z-MORH TUNNEL', 'tunnel snow'],
  [/chenab (rail(way)? )?bridge|anji (khad )?bridge/i, 'Chenab Rail Bridge', /chenab/i, 'CHENAB BRIDGE', 'railway bridge'],
  [/\b(rail(way)?|trains?|vande bharat|usbrl)\b/i, 'Kashmir railway train', /rail|train|station/i, 'KASHMIR RAIL', 'train snow'],
  [/mughal road/i, 'Mughal Road', /mughal road/i, 'MUGHAL ROAD', 'road snow'],
  [/jammu[- ]srinagar|srinagar[- ]jammu|nh[- ]?44|national highway|ramban|banihal/i, 'Jammu Srinagar National Highway', /highway|nh|road|banihal|ramban/i, 'NATIONAL HIGHWAY 44', 'highway mountains'],
  [/srinagar[- ]leh|leh highway|zoji-?la/i, 'Zojila pass road', /zoji-?la|leh|highway|road/i, 'SRINAGAR–LEH HIGHWAY', 'snowy mountain road'],
  [/airport|flights?\b|indigo|air india|airline/i, 'Srinagar airport', /airport/i, 'SRINAGAR AIRPORT', 'airplane runway'],
  [/dal lake/i, 'Dal Lake', /\bdal\b/i, 'DAL LAKE', 'lake boats'],
  [/wular/i, 'Wular Lake', /wular/i, 'WULAR LAKE', 'lake mountains'],
  [/saffron/i, 'Saffron Pampore', /saffron|crocus/i, 'SAFFRON', 'crocus'],
  [/apple|orchard|horticult/i, 'Kashmir apple orchard', /apple|orchard/i, 'ORCHARDS', 'apple orchard'],
  [/tulip/i, 'Tulip garden Srinagar', /tulip/i, 'TULIP GARDEN', 'tulips'],
  [/university of kashmir|kashmir university/i, 'University of Kashmir', /kashmir university|university of kashmir/i, 'UNIVERSITY OF KASHMIR', 'library books'],
  [/jammu university|university of jammu/i, 'University of Jammu', /jammu university|university of jammu/i, 'UNIVERSITY OF JAMMU', 'library books'],
  [/skuast/i, 'SKUAST Kashmir Shalimar', /skuast|shalimar/i, 'SKUAST', 'agriculture field'],
  [/avalanche|snow(fall|bound)?|blizzard|cold wave|freez|chillai/i, 'Kashmir snow', /snow|winter/i, 'WINTER IN J&K', 'snowfall'],
  [/power|electricity|kpdcl|jpdcl|transformer/i, null, null, '', 'power lines'],
  [/recruit|vacanc|exam|jkssb|jkpsc|jkbose|result|admit card|answer key|syllabus|merit list/i, null, null, '', 'writing exam'],
  [/flood|heavy rain|downpour|cloudburst/i, null, null, '', 'heavy rain'],
  [/hospital|health|doctor|vaccin/i, null, null, '', 'hospital'],
].map(([re, commons, must, tag, video]) => ({ re, commons, must, tag, video }));
export const findTopic = text => TOPICS.find(t => t.re.test(text)) || null;
const STOP = new Set('the a an and or of to in on at for by with from as is are was were be been this that these those its it into over under after before about amid than then new says said will would can could has have had not no yes his her their our your j&k jk jammu kashmir kashmir\'s srinagar ladakh govt government'.split(' '));

/* ---------- time in India ---------- */
const IST = 5.5 * 3600e3;
export const istDate = t => new Date(new Date(t).getTime() + IST).toISOString().slice(0, 10);
export const istHour = t => { const d = new Date(new Date(t).getTime() + IST); return d.getUTCHours() + d.getUTCMinutes() / 60 };
export const istDow = t => new Date(new Date(t).getTime() + IST).getUTCDay();
export const niceDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const shortDay = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/* ---------- small helpers ---------- */
export function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
export function seeded(seed) { let a = parseInt(hashStr(seed), 36) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
export const cleanTitle = t => {
  // a quoted opening ('Zero applicants …': Entrepreneur …) keeps both its marks, as curly quotes; a title wrapped whole in quotes loses them
  let s = clean(t).replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, '').replace(/\s+·\s+[^·]{2,40}$/, '').replace(/^['‘]([^'’]{3,}?)['’](?=[:,\s])/, '“$1”').replace(/^"([^"]{3,}?)"(?=[:,\s])/, '“$1”').replace(/\s*(\.\.\.|…)$/, '');
  if (/^["“].*["”]$/.test(s) && (s.match(/["“”]/g) || []).length === 2) s = s.slice(1, -1);
  s = s.replace(/^['‘]+|['’]+$/g, '');
  // a quote mark left without its partner ("Cold, dry weather … Dec 16”: MeT" loses only the first one above): drop the stray one
  if ((s.match(/["“”]/g) || []).length % 2) s = s.replace(/["“”]/, '');
  return s.replace(/\s+([:;,])/g, '$1').trim();
};
// Shortens text to about n words, ending at a full sentence when one ends far enough in;
// only a first sentence that is itself too long is cut mid-way, with "…".
const ABBR = /\b(?:Dr|No|Nos|Mr|Mrs|Ms|Rs|St|Lt|Col|Gen|Prof|Sh|Smt|Er|vs|Hon|Govt|Dept|Jr|Sr|[A-Z])$/;
const lastEnd = t => { let end = -1; for (const m of t.matchAll(/[.!?]["”’]?(?=\s|$)/g)) if (!ABBR.test(t.slice(0, m.index))) end = m.index + m[0].length; return end };
export function words(s, n) {
  let t = clean(s).replace(/([a-z]{2})\.([A-Z][a-z])/g, '$1. $2');   // "Celsius.As per" -> "Celsius. As per"
  // a feed's own cut-off preview ("… recording an overall pass…"): keep its complete sentences when there are any
  if (/(…|\.\.\.)$/.test(t)) { const e = lastEnd(t.replace(/(…|\.\.\.)$/, '')); if (e > 0 && t.slice(0, e).split(' ').length >= 8) t = t.slice(0, e) }
  const w = t.split(' '); if (w.length <= n) return t;
  const head = w.slice(0, n).join(' '), end = lastEnd(head);
  if (end > 0 && head.slice(0, end).split(' ').length >= n * 0.4) return head.slice(0, end);
  return head.replace(/[,;:.\-–]+$/, '') + '…';
}
const wordSet = t => new Set(clean(t).toLowerCase().match(/[a-z0-9]{4,}/g) || []);
function overlap(a, b) { const A = wordSet(a), B = wordSet(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size) }
export function findPlace(text, fallback = true) {
  const t = String(text || '').replace(/Jammu\s*(and|&|-)\s*Kashmir/gi, ' ');
  // Road names like "Srinagar-Leh" or "Jammu–Srinagar" say where a road runs, not where the story is: look past them first.
  const roads = /\b[A-Z][a-z]+(\s*[-–]\s*[A-Z][a-z]+)+\b/g;
  const first = s => { let best = null, at = Infinity; for (const p of PLACES) { const m = new RegExp('\\b' + p.name + '\\b', 'i').exec(s); if (m && m.index < at) { best = p; at = m.index } } return best };
  return first(t.replace(roads, ' ')) || first(t) || (fallback ? PLACES[0] : null);
}
/* ---------- summaries that say more than the headline ----------
   A summary may mention the headline's words (most good ones do, then add the details). It only "repeats" the headline
   when it adds almost nothing new: fewer than 5 new words, or under a quarter of its words new. Numbers count as words
   (a weather reading or a date is news). */
const infoSet = t => new Set(clean(t).toLowerCase().match(/[a-z]{4,}|\d+(?:\.\d+)?/g) || []);
const freshWords = (body, title) => { const T = infoSet(title); return [...infoSet(body)].filter(w => !T.has(w)).length };
export function repeatsHeadline(body, title) {
  const A = infoSet(body); if (!A.size) return false;
  const f = freshWords(body, title); return f < 5 || f / A.size < 0.25;
}
// Sentences (not split inside numbers like 2.5 or at "Dr. ").
const sentences = t => String(t || '').split(/(?<=[.!?]["”’]?)(?<!\b(?:Dr|Mr|Mrs|Ms|No|Nos|Rs|St|Lt|Col|Gen|Prof|Sh|Smt|Er|vs|Govt|Dept|Jr|Sr|[A-Z])\.)\s+(?=[A-Z0-9“"‘(])/).map(x => x.trim()).filter(Boolean);
// Drops the sentences that only restate the headline (fewer than 4 new words), keeping the ones that add something.
export function trimRepeats(body, title) {
  const ss = sentences(body); if (ss.length < 2) return String(body || '').trim();
  const keep = ss.filter(x => freshWords(x, title) >= 4);
  return (keep.length ? keep : ss).join(' ');
}
// The best summary of a story for a post, never just the headline again:
// 1. every outlet's summary is tried (with its headline-restating sentences dropped); the one adding the most wins;
// 2. else the other outlets' own headlines, which often carry details this one lacks;
// 3. else who reported it and exactly when.
export function summary(s, n = 34) {
  const ist = s.first ? new Date(Date.parse(s.first) + 5.5 * 3600e3) : null;
  const day = ist ? WEEKDAYS[ist.getUTCDay()] : '';
  const when = ist ? `${day}, ${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} at ${(ist.getUTCHours() % 12) || 12}:${String(ist.getUTCMinutes()).padStart(2, '0')} ${ist.getUTCHours() < 12 ? 'am' : 'pm'}` : '';
  const wrongDay = t => day && WEEKDAYS.some(w => w !== day && new RegExp('\\b' + w + '\\b').test(t));
  const all = [...new Set([lede(s), ...(s.sources || []).map(x => tidyLede(x.lede))].filter(Boolean))];
  const pool = all.filter(t => !wrongDay(t)).length ? all.filter(t => !wrongDay(t)) : all;
  let best = '', score = -1;
  for (const l of pool) for (const t of [l, trimRepeats(l, s.title)]) {
    const shown = words(t, n), f = freshWords(shown, s.title);
    if (!repeatsHeadline(shown, s.title) && f > score) { best = t; score = f }
  }
  if (best) return best;
  const by = sourcesLine(s), k = (s.sources || []).length;
  const line = s.label === 'official' ? `From the official notice${when ? ', issued ' + when : ''}.`
    : by ? `${k > 1 ? `Confirmed by ${k} reports (${by})` : 'Reported by ' + by}${when ? ', first on ' + when : ''}.` : '';
  const alts = [];
  for (const x of s.sources || []) {
    const t = cleanTitle(x.title || '');
    if (t && x.name && freshWords(t, s.title) >= 3 && !alts.some(a => overlap(a.t, t) >= 0.6)) alts.push({ t, name: x.name });
    if (alts.length === 2) break;
  }
  if (alts.length) return words(alts.map(a => `${a.name}: “${a.t.replace(/[.\s]+$/, '')}.”`).join(' ') + ' ' + line, n);
  return line;
}
/** Which word of a headline to print in gold: a number if there is one, else the most telling word. */
export function highlightIndex(title) {
  const w = title.split(' ');
  const num = w.findIndex(x => /\d/.test(x));
  if (num >= 0) return num;
  let best = -1, bl = 0;
  w.forEach((x, i) => { const k = x.toLowerCase().replace(/[^a-z&']/g, ''); if (k.length >= 5 && !STOP.has(k) && k.length > bl) { best = i; bl = k.length } });
  return best;
}
// Summaries without datelines such as "Srinagar, Dec 13:"
// a summary naming a different weekday from the story's own day (an outlet's slip, like "on Tuesday" for Wednesday's news) is used only if no other source has one
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const lede = s => { const all = (s.sources || []).map(x => x.lede).filter(Boolean), day = s.first ? WEEKDAYS[new Date(Date.parse(s.first) + 5.5 * 3600e3).getUTCDay()] : ''; const l = all.find(t => !day || !WEEKDAYS.some(w => w !== day && new RegExp('\\b' + w + '\\b').test(t))) || all[0]; return tidyLede(l) };
function tidyLede(l) { return clean(String(l || '').replace(/\b[A-Z][a-z]+(\s[A-Z][a-z]+)?,\s(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s\d{1,2}\s?[:–—-]\s*/g, '. ').replace(/^\.\s*/, '').replace(/([.!?])\.\s/g, '$1 ')) };
function sourcesLine(s) {
  const names = [...new Set((s.sources || []).map(x => x.name).filter(Boolean))];
  if (!names.length) return '';
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}
const fmtT = v => (v < 0 ? '−' : '') + Math.abs(Math.round(v * 10) / 10) + '°C';

/* ---------- what is available to post ---------- */
// Good new articles: confirmed (official, or 2+ outlets), high score, first seen recently, not a repeat.
// youtube: the YouTube-only news step (every new story from config.youtube.newsMinScore): its own list of stories used, and
// it sees every post; the main plan ignores YouTube-only posts, so a story there can still go to Instagram later
// single: also stories from one outlet (YouTube only, owner 20 Dec 2026), never sensitive ones or crime, arrest, accident and the like
export function storyCandidates(data, state, now, { hours = 8, minScore = 85, again = false, youtube = false, single = false } = {}) {
  const used = new Set([...(state.used.stories || []), ...(youtube ? state.used.ytStories || [] : [])]);
  const recent = (state.posts || []).filter(p => (youtube || !p.ytOnly) && now - Date.parse(p.time) < 3 * 864e5 && p.title).map(p => p.title);
  const cut = now - hours * 3600e3;
  return (data.stories || []).filter(s => (s.label === 'official' || s.label === 'corroborated' || single && s.label === 'reported' && (s.sources || []).length && !s.sensitive && !SAD.test(s.title + ' ' + lede(s))) && s.score >= minScore &&
    new Date(s.first).getTime() > cut && cleanTitle(s.title).split(' ').length >= 6 &&
    !NOT_NEWS.test(s.title) && matters(s) && (again || !used.has(s.link) && !recent.some(t => overlap(t, s.title) >= 0.5)))
    .sort((a, b) => Date.parse(b.first) - Date.parse(a.first) || b.score - a.score);   // newest first (owner, 19 Dec 2026)
}
export function digestStories(data, now) {
  const out = [];
  for (const s of (data.stories || []).filter(s => (s.label === 'official' || s.label === 'corroborated') && now - Date.parse(s.latest) < 30 * 3600e3 &&
    !NOT_NEWS.test(s.title) && !TRIVIAL.test(s.title) && cleanTitle(s.title).split(" ").length >= 6).sort((a, b) => b.score - a.score)) {
    if (!out.some(o => overlap(o.title, s.title) >= 0.5)) out.push(s);
    if (out.length >= 5) break;
  }
  return out;
}
// Alerts only for what aspirants act on: a new advertisement (JKSSB, JKPSC, universities, medical colleges and hospitals),
// exam dates and admit cards. Results, answer keys, deficiency lists and similar notices are not posted.
export const ALERT_KINDS = ['new', 'exam', 'admit'];
export function examCandidates(data, state, now) {
  const used = new Set(state.used.exams || []);
  const today = istDate(now), yday = istDate(now - 864e5), fresh = d => d === today || d === yday;
  const exams = (data.exams || []).filter(e => ALERT_KINDS.includes(e.kind));
  const jkssb = (data.jobs || []).flatMap(j => (j.updates || []).filter(u => u.kind === 'new').map(u => ({ org: j.org || 'JKSSB', kind: 'new', label: 'New jobs',
    title: `${clean(j.posts)}${j.advert ? ` (Advertisement No. ${j.advert})` : ''}`, date: u.date, url: u.url })));
  const inst = (data.instJobs || []).map(x => ({ org: x.short, kind: 'new', label: x.walkin ? 'Walk-in interview' : 'New recruitment', title: x.title, date: x.date, url: x.url, last: x.last || '', site: x.site, full: x.org }));
  // an old advertisement (e.g. "No. 4 of 2022") with a new notice is not a new opening: only this year's adverts, or last year's in January
  const yr = +today.slice(0, 4), minYear = today.slice(5, 7) === '01' ? yr - 1 : yr;
  const oldAdvert = e => { const m = String(e.title).match(/(?:advertisement|advt\.?|advert|notification)\s*(?:notice\s*)?no\.?\s*[\w-]+\s*(?:of|\/)\s*(20\d\d)/i); return !!m && +m[1] < minYear };
  return [...jkssb, ...exams, ...inst].filter(e => fresh(e.date) && !used.has(e.url) && !(e.kind === 'new' && oldAdvert(e))).sort((a, b) => b.date.localeCompare(a.date));
}
/** The next startup idea to post: one never posted, else the one posted longest ago. */
export function nextIdea(ideas, state) {
  const used = (state.used && state.used.ideas) || [];
  const fresh = ideas.filter(i => !used.includes(i.id));
  if (fresh.length) return fresh[0];
  return [...ideas].sort((a, b) => used.lastIndexOf(a.id) - used.lastIndexOf(b.id))[0] || null;
}
export const BUDGET = { small: 'Small: under about ₹2 lakh', medium: 'Medium: about ₹2–10 lakh', large: 'Larger: ₹10 lakh and up' };
export function weekItems(ca, now) {
  const from = istDate(now - 7 * 864e5), out = [];
  for (const x of ((ca && ca.items) || []).filter(x => x.d >= from).sort((a, b) => b.s - a.s)) {
    if (!out.some(o => overlap(o.t, x.t) >= 0.5)) out.push(x);
    if (out.length >= 7) break;
  }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
const IDEA = /startup|start-up|entrepreneur|founder|business|self-employ|self-help|\bshg|msme|side hustle|creator|enterprise|gig|freelanc|cyber|kesar|saffron|artisan|handicraft|export|hire|hiring|jobs?\b|skills?|career|employ|wage|income|upskill|ai\b|university|universit|college|school/i;
// job-loss and unemployment news teaches nothing to act on: left out unless it is J&K's own figures
export const JOBS_GLOOM = /unemploy|jobless|lay-?offs?|laid off|job cuts?|job losses|lose (their )?jobs|retrench|redundanc|hiring freeze|out of work/i;
export const JK_WORDS = /kashmir|j&k|jammu|ladakh|srinagar/i;
/* What an idea post can say about its story: a summary (from the publisher's own feed or our Kashmir feeds)
   and how other outlets headlined the same story. Matching counts shared uncommon words, and shared numbers twice. */
const COMMON = new Set(['kashmir', 'kashmiri', 'jammu', 'srinagar', 'india', 'indian', 'says', 'said', 'with', 'from', 'that', 'this', 'will', 'have', 'their', 'after', 'over', 'into', 'more', 'about', 'report', 'news', 'year', 'years', 'what', 'when', 'than', 'they', 'were', 'been', 'just']);
const toks = t => { const s = clean(t).toLowerCase(); return { w: new Set((s.match(/[a-z]{4,}/g) || []).filter(x => !COMMON.has(x)).map(x => x.replace(/(ies|es|s)$/, ''))), n: new Set((s.match(/\d+(?:[.,]\d+)?/g) || []).filter(x => x.length > 1 || x.includes('.'))) } };
function sameStory(a, b) { const A = toks(a), B = toks(b); let n = 0; for (const w of A.w) if (B.w.has(w)) n++; for (const x of A.n) if (B.n.has(x)) n += 2; return n }
const cutTitle = t => { t = cleanTitle(t); return t.length >= 100 && !/[.!?)"”’]$/.test(t) ? t.replace(/[\s;,:-]+\S*$/, '') + '…' : t };
export function ideaContext(g, data) {
  const pool = [...(data.global || []).map(x => ({ title: x.title, source: x.source || '', lede: x.lede || '', link: x.link })),
    ...(data.stories || []).flatMap(s => (s.sources || []).map(x => ({ title: x.title || s.title, source: x.name || '', lede: x.lede || '', link: x.link || s.link })))];
  const near = pool.filter(x => x.link !== g.link && x.title && sameStory(g.title, x.title) >= 3);
  const summary = clean(g.lede || (near.find(x => x.lede) || {}).lede || '');
  const seen = new Set([g.source]), related = [];
  for (const x of near.sort((a, b) => sameStory(g.title, b.title) - sameStory(g.title, a.title))) {
    if (!x.source || seen.has(x.source) || cleanTitle(x.title) === cleanTitle(g.title)) continue;
    seen.add(x.source); related.push({ title: cutTitle(x.title), source: x.source }); if (related.length >= 3) break;
  }
  return { summary, related };
}
// a story that argues or questions something (rather than describing an idea) gets "what do you think", not "could this work here"
export const isDebate = t => /\?|question|narrative|debate|myth|argue|claims?\b|versus|\bvs\.?\s|^["“‘']/i.test(clean(t));
const WHY = {
  startup: "Small, low-cost business models like this can be tried in J&K's towns and villages.",
  selfemp: 'Self-employment is one of the quickest ways for young people in J&K to start earning.',
  ai: 'AI is changing which skills employers pay for, and many of them can be learned online for free.',
  cyber: 'Cyber security jobs are growing fast, and many can be done remotely from J&K.',
  kmarket: "It shows where J&K's own market is creating work, and where it is short of people.",
  edu: 'What students learn today decides which jobs are open to them tomorrow.',
};
const WHY_DEBATE = { kmarket: 'Many young people in J&K wait years for government jobs, while some skilled private work finds few takers. Is the gap in jobs, in pay, or in skills?' };
export function ideaCandidates(data, state, now) {
  const used = new Set(state.used.ideas || []);
  const postedTitles = (state.posts || []).filter(p => p.type === 'idea_card' || p.type === 'news_reel').map(p => p.title || '');   // the same story from another outlet is not posted again
  // startup ideas and ways to earn rank first, then AI/cyber careers and Kashmir's market; event announcements last
  const TOPIC = { startup: 3, selfemp: 3, kmarket: 3, ai: 2, cyber: 2, edu: 0 };
  const rank = g => (g.topic != null ? TOPIC[g.topic] ?? 0 : 0) + (/startup|entrepreneur|business|\bshg|self-employ|freelanc|scheme|model|how |why |idea|skills?/i.test(g.title) ? 2 : 0)
    - (/to host|conclave|summit|webinar|ceremony|inaugurat|felicitat/i.test(g.title) ? 3 : 0)
    - (/\braises?\b|\braised\b|funding round|\bipo\b|unicorn|valuation/i.test(g.title) ? 2 : 0);   // deal news teaches little
  return (data.global || []).filter(g => g.trusted !== false && IDEA.test(g.title) && !used.has(g.link) && now - Date.parse(g.when) < 6 * 864e5 && rank(g) >= 0
      && !(JOBS_GLOOM.test(g.title) && !JK_WORDS.test(g.title))
      && !postedTitles.some(t => sameStory(g.title, t) >= 3)
      && (c => c.summary || c.related.length)(ideaContext(g, data)))   // a post must be able to explain its story
    .sort((a, b) => rank(b) - rank(a) || Date.parse(b.when) - Date.parse(a.when));
}export const ideaKind = (t, topic) => ({ startup: 'STARTUP IDEA', selfemp: 'SELF-EMPLOYMENT', ai: 'AI CAREERS', cyber: 'CYBER CAREERS', kmarket: "KASHMIR'S MARKET", edu: 'EDUCATION TREND' })[topic]
  || (/startup|start-up|entrepreneur|founder|business|self-employ|\bshg|enterprise|gig/i.test(t) ? 'STARTUP IDEA' : /school|college|universit|education|student/i.test(t) ? 'EDUCATION TREND' : 'JOBS TREND');

/** Weather summary for a reel: what to expect across J&K today and tomorrow. */
// weather alerts from the website (data.alerts): heavy snow, snow, severe cold, rain. Never road alerts (they are guesses from news,
// and the owner wants no road-closure reels). One reel per kind of alert a day (snow / cold / rain / other), high level first.
const ROAD_ALERT = /road|highway|zojila|mughal|nh-?44|tunnel|traffic/i;
export function alertCandidates(data, state, today) {
  const fam = t => /snow/i.test(t) ? 'snow' : /cold|freez|frost/i.test(t) ? 'cold' : /rain|thunder|storm|wind|flood/i.test(t) ? 'rain' : 'other', R = { high: 0, medium: 1 };
  const used = (state.used && state.used.weather) || [];
  return (data.alerts || []).map(a => ({ level: a.level || 'medium', text: clean(String(a.text || '')).replace(/�/g, '°') }))
    .filter(a => a.text && a.level in R && !ROAD_ALERT.test(a.text))
    .map(a => ({ ...a, kind: /heavy snow/i.test(a.text) ? 'heavy snow' : fam(a.text), key: `alert-${today}:${fam(a.text)}` }))
    .filter(a => !used.includes(a.key))
    .sort((a, b) => R[a.level] - R[b.level]);
}
// the weather reel's map and district panel, with the alert as its headline
export function alertWeather(w, a) {
  const m = a.text.match(/^([^:]{6,80}):\s*(.+)$/), list = m ? m[2].replace(/\.\s.*$|\.$/, '').split(/,\s*/).map(x => x.replace(/\s*\((.+?)\)/, ' $1')) : [];
  const title = m ? `${m[1].replace(/ in the next two days/i, ' in 48 hours')}: ${list.slice(0, 2).join(', ')}` : words(a.text.split(/\.\s/)[0], 14);
  const intro = { 'heavy snow': 'SNOW ALERT', snow: 'SNOW ALERT', cold: 'COLD ALERT', rain: 'RAIN ALERT' }[a.kind] || 'ALERT';
  return { ...w, title, intro, alert: a.text, now: false, body: [a.text, w.body].join(' ') };
}
// region forecast reels (owner, 20 Dec 2026): one region at a time, its districts and hill stations over the next 3 days.
// (regionBrief zooms the map so all of a region's places fit)
export const REGIONS = [
  { id: 'north', name: 'North Kashmir', places: ['Kupwara', 'Bandipora', 'Baramulla', 'Gulmarg', 'Gurez'] },
  { id: 'central', name: 'Central Kashmir', places: ['Srinagar', 'Budgam', 'Ganderbal', 'Sonamarg'] },
  { id: 'south', name: 'South Kashmir', places: ['Anantnag', 'Pulwama', 'Shopian', 'Kulgam', 'Pahalgam'] },
  { id: 'jammu', name: 'Jammu', places: ['Jammu', 'Samba', 'Kathua', 'Udhampur', 'Reasi', 'Rajouri', 'Poonch'] },
  { id: 'chenab', name: 'Chenab Valley', places: ['Doda', 'Kishtwar', 'Ramban', 'Banihal'] },
  { id: 'ladakh', name: 'Ladakh', places: ['Leh', 'Kargil'] },
];
export function regionBrief(data, R, now) {
  const W = R.places.map(n => (data.weather || []).find(w => w.place === n)).filter(w => w && (w.days || []).length >= 3 && w.days.slice(0, 3).every(d => typeof d.min === 'number' && typeof d.max === 'number'));
  if (W.length < Math.min(2, R.places.length)) return null;
  const from = istHour(now) < 15 ? 0 : 1, D = w => w.days.slice(from, from + 3).filter(Boolean);
  if (W.some(w => D(w).length < 3)) return null;
  const r1 = v => Math.round(v * 10) / 10, sum = (w, k) => r1(D(w).reduce((s, d) => s + (d[k] || 0), 0));
  const snow = W.filter(w => sum(w, 'snow') >= 0.5).sort((a, b) => sum(b, 'snow') - sum(a, 'snow'));
  const rain = W.filter(w => sum(w, 'rain') >= 1).sort((a, b) => sum(b, 'rain') - sum(a, 'rain'));
  const cold = W.slice().sort((a, b) => D(a)[0].min - D(b)[0].min)[0];
  const when = from ? 'from tomorrow' : 'next 3 days';
  const title = snow.length ? `${R.name} forecast: snow in ${listNames(snow.slice(0, 2).map(w => w.place))}, up to ${Math.round(sum(snow[0], 'snow'))} cm in 3 days`
    : rain.length ? `${R.name} forecast: rain in ${listNames(rain.slice(0, 2).map(w => w.place))}; ${cold.place} down to ${fmtT(D(cold)[0].min)}`
    : `${R.name} forecast: dry days ahead; ${cold.place} down to ${fmtT(D(cold)[0].min)}`;
  const body = [`${from ? 'Tomorrow' : 'Today'}: ${W.map(w => `${w.place} ${fmtT(D(w)[0].min)} to ${fmtT(D(w)[0].max)}`).join(', ')}.`,
    snow.length ? `Snow (3 days): ${snow.slice(0, 4).map(w => `${w.place} ${sum(w, 'snow')} cm`).join(', ')}.` : '',
    rain.length ? `Rain (3 days): ${rain.slice(0, 4).map(w => `${w.place} ${sum(w, 'rain')} mm`).join(', ')}.` : ''].filter(Boolean).join(' ');
  const pins = W.map(w => ({ name: w.place, lon: w.lon, lat: w.lat, min: D(w)[0].min, max: D(w)[0].max, snow: sum(w, 'snow') }));
  const districts = W.map(w => ({ name: w.place, days: D(w).map(d => ({ date: d.date, code: d.code, min: d.min, max: d.max, snow: r1(d.snow || 0), rain: r1(d.rain || 0) })) }));
  // zoom so every place fits the map band above the headline (about 560 x 330 px), centred in it
  const lo = pins.map(p => p.lon), la = pins.map(p => p.lat), cLat = (Math.min(...la) + Math.max(...la)) / 2;
  const kx = (Math.max(...lo) - Math.min(...lo)) * 111 * Math.cos(cLat * Math.PI / 180) || 1, ky = (Math.max(...la) - Math.min(...la)) * 111 || 1;
  const at = { name: R.name, lon: (Math.min(...lo) + Math.max(...lo)) / 2, lat: cLat, pk: Math.min(8, 520 / kx, 300 / ky), cy: 530 };
  return { region: R.id, name: R.name, title, intro: R.name.toUpperCase(), when, body, pins, districts, mapAt: at, panelTitle: `${R.name.toUpperCase()} · 3-DAY FORECAST`, slot: 'am', now: false };
}
export function weatherBrief(data, slot = 'am', { roads = true } = {}) {
  const W = (data.weather || []).filter(w => w.days && w.days.length);
  if (!W.length) return null;
  const snow = W.map(w => ({ w, cm: (w.days[0].snow || 0) + ((w.days[1] && w.days[1].snow) || 0) })).filter(x => x.cm >= 0.5).sort((a, b) => b.cm - a.cm);
  const cold = W.slice().sort((a, b) => a.days[0].min - b.days[0].min);
  const sx = W.find(w => w.place === 'Srinagar') || W[0], jm = W.find(w => w.place === 'Jammu');
  // snow falling right now, from the live readings (weather codes 71-77 and 85-86); the plains of the valley lead the title
  const KIND = { 71: 'light', 73: 'moderate', 75: 'heavy', 77: 'light', 85: 'light', 86: 'heavy' }, RANK = { heavy: 3, moderate: 2, light: 1 };
  const snowNow = W.filter(w => KIND[w.code]).map(w => ({ w, k: KIND[w.code] })).sort((a, b) => RANK[b.k] - RANK[a.k]);
  const plains = snowNow.filter(x => x.w.group === 'Kashmir');
  let title, intro;
  if (snowNow.length) {
    const lead = (plains.length ? plains : snowNow).map(x => x.w.place);
    title = `Snow falling now in ${lead.length > 3 ? lead.slice(0, 3).join(', ') + ' and more' : listNames(lead)}`; intro = 'SNOW';
  }
  else if (snow.length) { title = `Snow likely in ${listNames(snow.slice(0, 3).map(x => x.w.place))} in the next 48 hours`; intro = 'SNOW' }
  else if (cold[0].days[0].min <= -5) { title = `${cold[0].place} freezes at ${fmtT(cold[0].days[0].min)} as cold grips J&K`; intro = 'COLD' }
  else { title = `Dry weather across J&K; Srinagar ${fmtT(sx.days[0].max)} by day`; intro = 'WEATHER' }
  let parts = [`Coldest tonight: ${cold.slice(0, 3).map(w => `${w.place} ${fmtT(w.days[0].min)}`).join(', ')}.`,
    `Srinagar ${fmtT(sx.days[0].min)} to ${fmtT(sx.days[0].max)}${jm ? `, Jammu ${fmtT(jm.days[0].min)} to ${fmtT(jm.days[0].max)}` : ''}.`];
  // three reels a day, each with its own angle: the morning forecast (above), the afternoon's live readings, the evening's night and tomorrow
  let live = false;
  const at = data.updated ? new Date(Date.parse(data.updated) + 5.5 * 3600e3).toISOString().slice(11, 16) : '';
  if (slot === 'pm') {
    live = true;
    const now = W.filter(w => typeof w.temp === 'number'), coldNow = now.filter(w => w !== sx).sort((a, b) => a.temp - b.temp)[0];
    if (!snowNow.length && coldNow && typeof sx.temp === 'number') { title = `Right now: Srinagar ${fmtT(sx.temp)}, ${coldNow.place} ${fmtT(coldNow.temp)}`; intro = 'NOW' }
    else if (snowNow.length && typeof sx.temp === 'number') title = `${at ? `Live at ${at}` : 'Live'}: snow in ${listNames((plains.length ? plains : snowNow).slice(0, 2).map(x => x.w.place))}, Srinagar ${fmtT(sx.temp)}`;
    parts = [`${at ? `At ${at}: ` : 'Now: '}${now.sort((a, b) => (b === sx) - (a === sx) || a.temp - b.temp).slice(0, 5).map(w => `${w.place} ${fmtT(w.temp)}${typeof w.feels === 'number' && Math.abs(w.feels - w.temp) >= 2 ? ` (feels ${fmtT(w.feels)})` : ''}`).join(', ')}.`, parts[1]];
  } else if (slot === 'eve') {
    const D = w => w.days[1] || w.days[0], night = W.slice().sort((a, b) => D(a).min - D(b).min);
    const snowTmw = W.filter(w => (D(w).snow || 0) >= 0.5).sort((a, b) => D(b).snow - D(a).snow);
    if (snowNow.length) { title = `Snow continues tonight in ${listNames((plains.length ? plains : snowNow).slice(0, 3).map(x => x.w.place))}`; intro = 'SNOW' }
    else { title = `Tonight: ${night[0].place} set to drop to ${fmtT(D(night[0]).min)}`; intro = 'TONIGHT' }
    parts = [`Coldest by morning: ${night.slice(0, 3).map(w => `${w.place} ${fmtT(D(w).min)}`).join(', ')}.`,
      `Tomorrow in Srinagar ${fmtT(D(sx).min)} to ${fmtT(D(sx).max)}${jm ? `, Jammu ${fmtT(D(jm).min)} to ${fmtT(D(jm).max)}` : ''}.`,
      snowTmw.length ? `Snow tomorrow: ${snowTmw.slice(0, 4).map(w => `${w.place} ${Math.round(D(w).snow * 10) / 10} cm`).join(', ')}.` : 'No snow expected tomorrow.'];
  }
  if (snowNow.length) {
    const at = data.updated ? `At ${new Date(Date.parse(data.updated) + 5.5 * 3600e3).toISOString().slice(11, 16)}, snow` : 'Snow';
    const by = ['heavy', 'moderate', 'light'].map(k => [k, snowNow.filter(x => x.k === k).map(x => x.w.place)]).filter(([, a]) => a.length);
    parts.unshift(`${at} was ${listNames(by.map(([k, a]) => `${k} in ${listNames(a)}`))}.`);
  }
  if (snow.length && slot !== 'eve') parts.push(`Snow expected: ${snow.slice(0, 4).map(x => `${x.w.place} ${Math.round(x.cm * 10) / 10} cm`).join(', ')}.`);
  const road = roads && (data.alerts || []).find(a => /road|highway|zojila|mughal/i.test(a.text));
  if (road) parts.push(words(road.text.replace(/Check with traffic police before travel\.?/i, ''), 14));
  const pins = W.filter(w => ['Srinagar', 'Gulmarg', 'Sonamarg', 'Pahalgam', 'Gurez', 'Kupwara', 'Qazigund', 'Banihal', 'Jammu', 'Kargil', 'Leh', 'Kishtwar', 'Bandipora', 'Anantnag', 'Baramulla'].includes(w.place))
    .map(w => ({ name: w.place, lon: w.lon, lat: w.lat, min: (slot === 'eve' && w.days[1] ? w.days[1] : w.days[0]).min, max: (slot === 'eve' && w.days[1] ? w.days[1] : w.days[0]).max, snow: Math.round(((w.days[0].snow || 0) + ((w.days[1] && w.days[1].snow) || 0)) * 10) / 10 }))
    .sort((a, b) => (b.name === 'Srinagar') - (a.name === 'Srinagar') || ((b.snow >= .5 ? b.snow : 0) - (a.snow >= .5 ? a.snow : 0)) || (a.min - b.min));
  // the forecast district by district, north to south: the valley's ten district towns over the next 3 days
  // (from today in the morning, from tomorrow after noon); a panel in the reel and a list in the caption
  const from = slot === 'am' ? 0 : 1;
  const districts = ['Kupwara', 'Bandipora', 'Baramulla', 'Ganderbal', 'Srinagar', 'Budgam', 'Pulwama', 'Shopian', 'Kulgam', 'Anantnag'].map(n => W.find(w => w.place === n)).filter(w => w && w.days.length >= from + 3)
    .map(w => ({ name: w.place, days: w.days.slice(from, from + 3).map(d => ({ date: d.date, code: d.code, min: d.min, max: d.max, snow: Math.round((d.snow || 0) * 10) / 10, rain: Math.round((d.rain || 0) * 10) / 10 })) }))
    .filter(d => d.days.every(x => typeof x.min === 'number' && typeof x.max === 'number'));
  return { title, intro, now: snowNow.length > 0 || live, slot, body: parts.join(' '), pins, districts, snowDate: (data.layers || {}).snow || null, key: istDate(Date.now()) + ':' + hashStr(title) };
}
function listNames(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] }
/* ---------- the disturbance tracker's data in posts (owner, 29 Dec 2026) ----------
   disturb.json (every 6 h: chance of rain or snow from about 120 forecast runs, wet spells) and disturb-now.json (official warnings), read by
   scripts/social.mjs into data.disturb and data.disturbNow. Old or odd data is left out, and the post is made without it. */
const partOfDay = h => h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
// "Saturday evening"; the hours after midnight belong to the night before
function whenWords(t) { const h = istHour(t), d = istDate(h < 5 ? t - 6 * 3600e3 : t); return { d, txt: `${WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()]} ${partOfDay(h)}` } }
export function lookAhead(data, now, { eve = false } = {}) {
  const D = (data && data.disturb) || null, N = (data && data.disturbNow) || null, out = {};
  if (D && now - D.at < 15 * 3600e3) {
    const v = (D.places || []).find(p => p.id === 'valley'), from = istDate(now + (eve ? 864e5 : 0));
    const days = ((v && v.days) || []).filter(d => d.d >= from && d.p1 >= 0 && d.p1 <= 100).slice(0, 7).map(d => ({ date: d.d, p: d.p1 }));
    if (days.length >= 4) {
      out.days = days; out.runs = Math.max(...v.days.map(d => d.n || 0));
      const s = (D.spells || []).find(s => s.to > now + 6 * 3600e3 && s.from < now + 7 * 864e5 && s.chance >= 50 && s.mm > 0 && s.mm < 400);
      if (s) {
        const a = whenWords(s.from), b = whenWords(s.to), on = s.from <= now + 3 * 3600e3, amt = (s.totals || []).find(x => x.id === 'valley');
        const same = a.txt === b.txt && a.d === b.d;
        out.spell = { on, from: s.from, to: s.to, chance: s.chance, grade: s.grade, mm: s.mm, start: a.txt,
          when: on ? `until ${b.txt}, ${niceDate(b.d)}` : same ? `on ${a.txt}, ${niceDate(a.d)}` : `from ${a.txt} (${shortDay(a.d)}) to ${b.txt} (${shortDay(b.d)})`,
          amount: amt && amt.lo != null && amt.hi >= 1 ? `${Math.round(amt.lo)} to ${Math.round(amt.hi)} mm` : '', seas: (s.seas || []).slice(0, 2) };
      }
    }
  }
  if (N && now - N.at < 4 * 3600e3) {
    const W = (N.warnings || []).filter(w => (!w.lang || w.lang === 'en') && /^(red|orange)$/i.test(w.colour || '') && w.to > now + 3600e3 && (!w.from || w.from < now + 864e5) && w.text && !/https?:|www\.|\uFFFD/i.test(w.text) && !ROAD_ALERT.test(w.text))
      .sort((a, b) => /ladakh/i.test(a.by) - /ladakh/i.test(b.by) || /red/i.test(b.colour) - /red/i.test(a.colour));
    const L = W.map(w => {
      const by = clean(w.by || 'NDMA'), m = clean(w.text).match(/^Avalanche with (\w+) danger level is likely to occur above (\d+) met(?:re|er)s over (.+?) in next/i);
      if (!m) return { text: `${clean(w.type)}: ${words(clean(w.text), 28)}`, tag: clean(w.type), places: clean(w.area), by };
      const names = m[3].split(/,\s*/).filter(Boolean), lv = m[1].toLowerCase();
      return { text: `Avalanche danger ${lv} above ${(+m[2]).toLocaleString('en-IN')} m in ${listNames(names)}`, tag: `Avalanche danger ${lv}`, places: names.join(', '), by };
    }).filter((w, i, a) => a.findIndex(x => x.text === w.text) === i).slice(0, 3);
    if (L.length) out.warnings = L;
  }
  return out.days || out.warnings ? out : null;
}
const withAhead = (w, A) => w && A ? { ...w, ahead: A } : w;
/** For a weather or travel story's caption: an official avalanche warning when the story is about one, and the next wet spell in Kashmir. */
function aheadFor(s, data, now) {
  const t = cleanTitle(s.title), A = /snow|\brain|weather|avalanche|flight|highway|mughal road|zoji-?la/i.test(t) && lookAhead(data, now);
  if (!A) return '';
  const w = /avalanche/i.test(t) && (A.warnings || []).filter(w => /^Avalanche/.test(w.text)).slice(0, 2).map(w => `Official warning: ${w.text} (${w.by}).`).join(' ');
  return [w, spellLine(A.spell)].filter(Boolean).join(' ');
}
/** The same in words, for captions. */
export const spellLine = s => s ? (s.on ? `Rain or snow at times in Kashmir ${s.when}` : `Next rain or snow likely in Kashmir ${s.when}`) + (s.grade ? `; the spell looks ${s.grade}` : '') + '.' : '';
const RUNS_BY = 'forecast runs of ECMWF, NOAA and DWD';
export function aheadText(A) {
  if (!A) return '';
  const wd = d => WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3), out = [];
  if (A.warnings) out.push(`⚠️ Official warnings:\n${A.warnings.map(w => `${w.text} (${w.by}).`).join('\n')}`);
  if (A.days) {
    const s = A.spell;
    out.push(`📅 Days ahead: ${s ? `${spellLine(s)}${s.amount ? ` In the valley: about ${s.amount}, counted as water.` : ''}${s.seas.length ? ` Moisture comes from ${listNames(s.seas)}.` : ''}` : 'no clear wet spell in sight for Kashmir.'}\nChance of rain or snow in the valley: ${A.days.map(d => `${wd(d.date)} ${d.p}%`).join(', ')} (up to ${A.runs} ${RUNS_BY}).`);
  }
  return out.join('\n\n') + '\n\n';
}
// the evening reel leads with a coming wet spell once: likely, not a trace, 12 hours to 4 days away, and no weather reel said so in the last 3 days
const LEAD = 'Rain or snow likely in Kashmir';
function leadAhead(w, state, now) {
  const s = w && w.ahead && w.ahead.spell;
  if (!s || s.on || w.slot !== 'eve' || w.intro === 'SNOW' || s.chance < 70 || s.mm < 4 || s.from < now + 12 * 3600e3 || s.from > now + 96 * 3600e3) return w;
  if ((state.posts || []).some(p => now - Date.parse(p.time) < 72 * 3600e3 && String(p.title || '').startsWith(LEAD))) return w;
  const top = w.ahead.days.slice().sort((a, b) => b.p - a.p)[0];
  return { ...w, title: `${LEAD} from ${s.start}`, intro: 'COMING UP', body: (top.p >= 50 ? `${WEEKDAYS[new Date(top.date + 'T00:00:00Z').getUTCDay()]} looks wettest: ${top.p}% chance in the valley. ` : '') + w.body };
}


/* ---------- the forecast map reel (owner, 30 Dec 2026): a disturbance's way to Kashmir on the map, the chances, and how often such
   forecasts came true. Made on request (social/request.json "track_reel"); drawn by social/track.js. Null when nothing likely is coming. ---------- */
const AREAS = [['the western Mediterranean', 21, 36], ['Greece', 23, 39], ['the eastern Mediterranean', 30, 34], ['Türkiye', 34, 39], ['the Black Sea', 35, 43.5], ['Egypt', 29, 27], ['the Red Sea', 37, 22], ['Syria and Iraq', 41, 34], ['Saudi Arabia', 44, 25], ['the Caucasus', 45, 42], ['the Caspian Sea', 51, 41], ['western Iran', 49, 33], ['the Persian Gulf', 51, 27.5], ['eastern Iran', 58, 32.5], ['Oman and the Arabian Sea', 60, 22], ['Turkmenistan', 59, 39], ['Kazakhstan', 66, 46], ['Uzbekistan', 65, 41], ['Afghanistan', 66, 34], ['Balochistan', 65, 28.5]];
const kmApart = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) };
export function trackBrief(data, now) {
  const D = data && data.disturb, H6 = 6 * 3600e3; if (!D || !D.grid || !D.tracks || now - D.at > 15 * 3600e3) return null;
  const G = D.grid, end = G.t0 + (G.n - 1) * H6;
  const s = (D.spells || []).find(s => s.from > now + 6 * 3600e3 && s.peak < end && s.chance >= 55 && s.mm >= 2 && s.mm < 400 && s.track != null && D.tracks[s.track]);
  if (!s) return null;
  const line = i => (D.tracks[i] ? D.tracks[i].pts : []).map(([k, lo, la, v]) => [G.t0 + k * H6, lo, la, v]);
  const main = line(s.track); if (main[main.length - 1][0] < now + 12 * 3600e3 || main[0][0] > now + 24 * 3600e3) return null;
  const areaOf = (lo, la) => kmApart([lo, la], [74.8, 34.1]) < 620 ? 'at Kashmir’s door' : 'over ' + AREAS.reduce((b, a) => { const d = kmApart([lo, la], [a[1], a[2]]); return d < b[1] ? [a[0], d] : b }, ['', 1e9])[0];
  // where it is, step by step; a place it only touches for one step is left out
  const st = []; for (const p of main) { if (p[0] < now - H6) continue; const a = areaOf(p[1], p[2]); if (st.length && st[st.length - 1].a === a) st[st.length - 1].n++; else st.push({ t: p[0], a, n: 1 }) }
  const stages = st.filter((x, i) => !i || x.n > 1 || /Kashmir/.test(x.a)).filter((x, i, A) => !i || A[i - 1].a !== x.a).map(x => ({ t: x.t, a: x.a }));
  // the forecast centres: 2 mm or more for Srinagar during the spell; a centre counts only if it looks as far as the peak
  const M = D.models, ia = istDate(s.from), ib = istDate(s.to), pd = istDate(s.peak); let centres = [];
  if (M) { const ix = M.days.map((d, i) => d >= ia && d <= ib ? i : -1).filter(i => i >= 0), pk = M.days.indexOf(pd);
    centres = pk < 0 ? [] : M.rows.filter(r => r.mm[pk] != null).map(r => { const mm = ix.reduce((a, i) => a + (r.mm[i] || 0), 0); return { n: r.n, c: r.c, mm: Math.round(mm * 10) / 10, yes: mm >= 2 } }) }
  // the record for this many days ahead: how many of the wet days it forecast came true
  const lead = Math.max(1, Math.min(5, Math.round((Date.parse(pd) - Date.parse(istDate(now))) / 864e5)));
  const record = (D.record || []).filter(r => r.said >= 5 && r.hit <= r.said).map(r => ({ lead: r.lead, days: r.days, said: r.said, hit: r.hit, wet: r.wet }));
  const places = (D.places || []).map(p => { const d = p.days.find(d => d.d === pd); return d && { name: p.name, p1: d.p1, p10: d.p10, lo: d.lo, hi: d.hi } }).filter(Boolean);
  if (centres.length < 4 || record.length < 3 || !record.some(r => r.lead === lead) || places.length < 5 || !(D.members >= 40)) return null;
  const fz = (D.freezing || []).filter(([t]) => t >= s.from && t <= s.to).map(x => x[1]), r50 = v => Math.max(0, Math.round(v / 50) * 50);
  const line2 = fz.length ? { lo: r50(Math.min(...fz) - 300), hi: r50(Math.max(...fz) - 300) } : null, V = (s.totals || []).find(x => x.id === 'valley') || {}, mt = (s.totals || []).find(x => x.id === 'gulmarg') || {};
  const nx = (D.spells || []).find(x => x.from > s.to && x.chance >= 45), a = whenWords(s.from), b = whenWords(s.to), k = whenWords(s.peak);
  const m = +pd.slice(5, 7), west = (m >= 10 || m <= 5) && main[0][1] < 62;
  return {
    now, at: D.at, title: `Rain or snow ${s.chance >= 70 ? 'likely' : 'possible'} in Kashmir from ${a.txt}`, name: west ? 'western disturbance' : 'disturbance',
    from: s.from, to: s.to, peak: s.peak, chance: s.chance, grade: s.grade, runs: D.members, seas: (s.seas || []).slice(0, 2), path: s.path || [],
    main, also: (s.also || []).map(line).filter(L => L.length), stages, prob: D.prob, day: pd, days: Math.round((Date.parse(ia) - Date.parse(istDate(now))) / 864e5),
    fromTxt: `${a.txt} (${shortDay(a.d)})`, toTxt: `${b.txt} (${shortDay(b.d)})`, peakTxt: `${k.txt}, ${niceDate(k.d)}`,
    amount: V.lo != null && V.hi >= 1 ? [Math.round(V.lo), Math.round(V.hi)] : null, hills: mt.lo != null && mt.hi >= 1 ? [Math.round(mt.lo), Math.round(mt.hi)] : null, snow: line2,
    centres, lead, record, places, next: nx ? { chance: nx.chance, txt: (w => `${w.txt.split(' ')[0]}, ${shortDay(w.d)}`)(whenWords(nx.peak)) } : null
  };
}
/** Rain or snow, in words, from the snow line during the spell (metres). */
export const snowWords = L => !L ? '' : L.hi <= 1500 ? 'Cold enough for snow down to the valley floor.' : L.lo >= 3600 ? 'Rain for most; snow only on the highest passes.' : L.lo <= 1600 ? `Snow above about ${L.hi.toLocaleString('en-IN')} m. Lower down, Srinagar included, it can be rain or snow.` : `Snow above about ${L.hi.toLocaleString('en-IN')} m, rain lower down.`;
const cameTrue = r => `${r.hit} of ${r.said}`;
function trackCaption(T, item, bio) {
  const yes = T.centres.filter(c => c.yes).length, r = T.record.find(r => r.lead === T.lead), no = T.centres.filter(c => !c.yes).map(c => c.n), mm = a => `${a[0]} to ${a[1]} mm`;
  return [`🛰️ ${niceDate(item.date)} ${item.date.slice(0, 4)} | A ${T.name} ${T.stages[0] ? `now ${T.stages[0].a}` : 'far to the west'} is on its way to Kashmir. Rain or snow is ${T.chance >= 70 ? 'likely' : 'possible'} from ${T.fromTxt} to ${T.toTxt}, with the peak around ${T.peakTxt}.`,
    `📊 The chances\n${T.chance}% chance of rain or snow in Kashmir at the peak, from ${T.runs} forecast runs.\nFor ${niceDate(T.day)} (1 mm or more): ${T.places.map(p => `${p.name} ${p.p1}%`).join(', ')}.`,
    [T.amount && `❄️ How much: about ${mm(T.amount)} in the valley${T.hills ? ` and ${mm(T.hills)} at Gulmarg` : ''} over the whole spell, counted as water (1 mm is roughly 1 cm of fresh snow).`, snowWords(T.snow)].filter(Boolean).join(' '),
    `✅ How sure is it\n${yes} of ${T.centres.length} forecast centres agree${no.length ? ` (${listNames(no)} ${no.length > 1 ? 'stay' : 'stays'} mostly dry)` : ''}. Over the last ${r.days} days, when the ECMWF forecast called a wet day in Srinagar ${T.lead} day${T.lead > 1 ? 's' : ''} ahead, it came true ${cameTrue(r)} times, checked against its own later runs, not rain gauges. Timing and amounts can still change.`,
    T.next && `🔭 After that: another wet spell is possible around ${T.next.txt} (${T.next.chance}%).`,
    'Planning a journey? Save this, and follow IMD and the traffic police for official warnings.',
    'Forecast: ECMWF, NOAA, DWD and other centres, through Open-Meteo. Map picture: NASA.', bio].filter(Boolean).join('\n\n');
}

/* ---------- what people watch and pass on (owner, 24 Dec 2026) ----------
   Every candidate has already passed the checks and the minimum score; this only decides which of them goes first.
   From our own Shorts of 14–23 Dec: travel and road news 124 views (median), routine administration 28. Instagram
   says watch time, likes and sends decide reach, so news that changes someone's day, or is a first or a rarity, leads. */
const PULL = [
  [/\b(flights?|airlift(ed|s)?|airport|highway|tunnel|trains?|railway|zojila|mughal road|helicopter|stranded|fares?|reopen(s|ed)?)\b/i, 6],
  [/\b(first|record|coldest|heaviest|lowest|highest|rare|historic|longest|biggest|largest|season's)\b/i, 5],
  [/\b(rescued?|saved|markhor|hangul|leopard|bear|snow leopard|wins?|won|medal|tops|topper|unesco)\b/i, 5],
  [/\b(jkssb|jkpsc|jkbose|neet|jee|recruitment|vacanc(y|ies)|posts|exams?|results?|admit cards?|scholarships?|holidays?|winter vacations?)\b/i, 5],
  [/\b(snowfall|heavy snow|avalanche|power|electricity|water supply|prices?|ration)\b/i, 3],
  [/\b(gifts?|greets?|greetings|condoles?|reviews?|chairs?|inaugurates?|flags off|calls on|calls for|felicitat\w+|meeting|delegation|seeks?|urges?|demands?|lauds?|hails?|stresses|directs|workshop|seminar|awareness)\b/i, -7],
];
export function pull(s, now) {
  const t = cleanTitle(s.title);
  let n = Math.min(s.score || 0, 100) - 90 + Math.min((s.sources || []).length, 5) - Math.max(0, (now - Date.parse(s.first)) / 36e5) * 0.75;
  for (const [re, w] of PULL) if (re.test(t)) n += w;
  if (!hasBriefing(s)) n -= 4;
  return Math.round(n * 10) / 10;
}

/* ---------- learning: which posts do well, and when ---------- */
// Instagram's figures when it gives them; until then YouTube's views (state.insights says why Instagram's are missing)
const hasReach = p => p.metrics && p.metrics.reach != null;
export const signalOf = state => (state.posts || []).filter(hasReach).length >= 8 ? 'instagram' : 'youtube';
const ytScore = p => { const y = p.youtube || {}; return y.views == null ? null : y.views + 10 * ((y.likes || 0) + (y.comments || 0)) };
export function scorePost(p) {
  const m = p.metrics || {};
  if (m.reach == null) return null;
  const raw = (m.reach || 0) + 4 * ((m.shares || 0) + (m.saved || 0)) + 2 * (m.comments || 0) + (m.likes || 0);
  return Math.round(raw / ((p.followersAtPost || 0) + 100) * 1000) / 10;
}
export function typeStats(state, now) {
  const by = {}, hours = {}, signal = signalOf(state);
  for (const p of state.posts || []) {
    if (signal === 'instagram' && p.status !== 'published' || p.status === 'deleted' || now - Date.parse(p.time) < 48 * 3600e3) continue;
    const s = signal === 'instagram' ? scorePost(p) : ytScore(p); if (s == null) continue;
    (by[p.type] = by[p.type] || []).push(s);
    const h = Math.floor(istHour(p.time) / 3) * 3; (hours[h] = hours[h] || []).push(s);
  }
  const avg = v => Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10;
  const types = {}; for (const k in by) types[k] = { n: by[k].length, mean: avg(by[k]) };
  const hrs = {}; for (const k in hours) hrs[k] = { n: hours[k].length, mean: avg(hours[k]) };
  const all = Object.values(by).flat(); return { types, hours: hrs, overall: all.length ? avg(all) : null, signal };
}
/** Daily limit per type, lowered for types that keep doing much worse than average; never above the owner's number. */
export function typeLimit(type, base, stats) {
  if (!(base > 0)) return 0;   // 0 in config: never posted, however well the type did
  const t = stats.types[type];
  if (!t || t.n < 4 || stats.overall == null) return base;
  if (t.mean < stats.overall * 0.4) return Math.max(1, Math.floor(base / 2));
  return base;
}

/* ---------- the plan for one run (called after every data update) ---------- */
export const TYPES = ['exam_alert', 'news_reel', 'weather_reel', 'imd_reel', 'ca_carousel', 'idea_card', 'idea_reel', 'weekly_roundup', 'morning_brief', 'jobs_card', 'roads_card', 'startup_card', 'tomorrow_card', 'brief_reel', 'agromet_reel', 'district_reel', 'explainer_reel', 'intro_reel', 'alert_reel', 'region_reel', 'track_reel', 'ready_reel', 'aspirant_reel', 'explained_reel'];
export function plan({ data, ca, state, config, now, force, storyMatch, again = false, ideas = [], districtName = null, ready = null }) {
  state.used = state.used || {}; ['stories', 'exams', 'ideas', 'weather'].forEach(k => state.used[k] = state.used[k] || []);
  const P = config.pacing || {};
  const today = istDate(now), h = istHour(now), dow = istDow(now);
  // every post made uses its turn, failed ones too: a failed post gets one retry of its own, never a fresh copy on the next run
  // (Instagram can report a failure for a post that did go up, so remaking it posted duplicates)
  const posts = (state.posts || []).filter(p => !p.ytOnly);   // YouTube-only news reels do not count against the main plan
  const todays = posts.filter(p => istDate(p.time) === today);
  const countToday = t => todays.filter(p => p.type === t).length;
  const last = posts.length ? Math.max(...posts.map(p => Date.parse(p.time))) : 0;
  const stats = typeStats(state, now);
  const limits = Object.assign({ aspirant_reel: 0, explained_reel: 0, ready_reel: 0, track_reel: 0, explainer_reel: 0, intro_reel: 0, alert_reel: 2, region_reel: 6, exam_alert: 3, news_reel: 6, weather_reel: 3, imd_reel: 1, ca_carousel: 1, idea_card: 1, idea_reel: 1, weekly_roundup: 1, morning_brief: 1, jobs_card: 1, roads_card: 1, startup_card: 1, tomorrow_card: 1, brief_reel: 1, agromet_reel: 1, district_reel: 1 }, P.perType || {});
  const can = t => countToday(t) < typeLimit(t, limits[t], stats);
  const quiet = h >= (P.quietFrom ?? 23) || h < (P.quietTo ?? 7);
  const gapMin = (now - last) / 60e3;
  if (!force) {
    if (quiet) return { items: [], note: 'Quiet hours' };
    if (todays.length >= (P.maxPerDay ?? 8)) return { items: [], note: 'Daily limit reached' };
  }
  const slot = h < 12 ? 'am' : h < 17 ? 'pm' : 'eve', ah = lookAhead(data, now, { eve: slot === 'eve' }), wb = leadAhead(withAhead(weatherBrief(data, slot), ah), state, now), dg = digestStories(data, now), wk = weekItems(ca, now);
  // what each kind of post would be right now (null when there is nothing good enough)
  const build = {
    // snow falling now makes a reel of its own, apart from the morning forecast reel
    weather_reel: () => { const k = today + ':' + slot; return wb && !state.used.weather.includes(k) && !(slot === 'am' && state.used.weather.includes(today)) && { type: 'weather_reel', weather: wb, key: k } },
    imd_reel: () => !state.used.weather.includes('imd-' + today) && { type: 'imd_reel', key: 'imd-' + today },
    // the forecast for one region (North, Central, South Kashmir, Jammu, Chenab valley, Ladakh), each once a day in that order;
    // never two region reels in a row, so news and other posts come in between
    region_reel: () => { if (posts.length && posts[posts.length - 1].type === 'region_reel' && !force) return null; for (const R of REGIONS) { const k = `region-${today}-${R.id}`; if (state.used.weather.includes(k)) continue; const w = regionBrief(data, R, now); if (w) return { type: 'region_reel', weather: w, key: k, title: w.title } } return null },
    // a weather alert from the website (snow, severe cold, rain; never roads): the weather reel's map with the alert as headline
    // pacing.alertLevel "high": only heavy snow and the like, not a cold night or light snow (the weather reel has those)
    alert_reel: () => { const a = alertCandidates(data, state, today).filter(x => force || P.alertLevel !== 'high' || x.level === 'high')[0], w = a && weatherBrief(data, 'am', { roads: false }); return w && { type: 'alert_reel', alert: a, key: a.key, weather: withAhead(alertWeather(w, a), ah) } },
    agromet_reel: () => !state.used.weather.includes('agromet-' + today) && { type: 'agromet_reel', key: 'agromet-' + today },
    // the forecast map reel, on request: only the headline is planned, the figures are read again when it is made (scripts/social.mjs)
    track_reel: () => { const T = (again || !state.used.weather.includes('track-' + today)) && trackBrief(data, now); return T && { type: 'track_reel', key: 'track-' + today, title: T.title } },
    // a finished video of the owner's (social/ready.json: title, video, sha256, caption), on request only; each video once
    ready_reel: () => ready && ready.video && ready.sha256 && ready.caption && !state.used.weather.includes('ready-' + ready.sha256.slice(0, 16)) && { type: 'ready_reel', key: 'ready-' + ready.sha256.slice(0, 16), title: ready.title, ready },
    // the day's notices for aspirants, and one subject in the news explained for revision (owner, 31 Dec 2026)
    aspirant_reel: () => { const b = aspirantBoard(data, again ? {} : state, now); return b && { type: 'aspirant_reel', key: b.rows[0].url, title: b.title, board: b } },
    explained_reel: () => { const x = explainPick(data, state, now, again); return x && { type: 'explained_reel', key: `explained-${x.topic.id}-${today}`, title: x.topic.head, topic: { id: x.topic.id, head: x.topic.head, facts: x.topic.facts }, story: x.story } },
    // a one-off explainer, made only when the owner asks for it (social/request.json); each topic once
    explainer_reel: () => (again || !state.used.weather.includes('explain-dhajji')) && { type: 'explainer_reel', topic: 'dhajji', key: 'explain-dhajji', title: 'Why old Kashmiri houses stood through earthquakes: dhajji dewari and taq' },
    // storyMatch (social/request.json "story"): the owner's chosen story, matched by words in its headline
    // a story the owner named (social/request.json "story") needs no minimum score: it must still be confirmed and not posted before
    // the ChinarNet introduction reel (all four seasons): made only when the owner asks for it (social/request.json)
    intro_reel: () => (again || !state.used.weather.includes('intro-seasons')) && { type: 'intro_reel', key: 'intro-seasons', title: 'ChinarNet: Kashmir news, weather and exam updates in every season', facts: introFacts(data, ca, now) },
    // a quiet day (no post for pacing.pushAfterMinutes, 3 h by default) takes a news story from pacing.pushScore (70) up, so reels keep coming
    news_reel: () => { const C = storyCandidates(data, state, now, { minScore: storyMatch ? 0 : gapMin >= (P.pushAfterMinutes ?? 180) ? (P.pushScore ?? 70) : P.minStoryScore ?? 85, again: !!(storyMatch && again), hours: storyMatch && again ? 72 : 8, single: P.newsSingle !== false }) /* single-outlet stories on Instagram too (owner, 20 Dec 2026) */, m = storyMatch && new RegExp(String(storyMatch).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); const s = m ? C.concat(data.wide || []).filter(x => m.test(x.title))[0] : C.map(x => [pull(x, now), x]).filter(x => x[0] >= (P.minPull ?? -5)).sort((a, b) => b[0] - a[0])[0]?.[1]; const reel = x => x && Object.assign({ type: 'news_reel', story: x, key: x.link, title: x.title }, storyMatch && again ? { again: true } : {});
      // the wider picture (owner, 25 Dec 2026; config "wide"): Kashmir opens the day, then one big story from India, the subcontinent or
      // the world gets a place; a second one only in the evening, when there is no Kashmir story worth posting
      const V = config.wide || {}, w = V.enabled && !force && !held && (data.wide || []).find(x => !V.examOnly || JK_WORDS.test(x.title) || background(x.title, true)), nw = todays.filter(p => p.scope).length, home = todays.filter(p => p.type === 'news_reel' && !p.scope).length;
      if (w && (home >= 1 && nw < (V.perDay ?? 1) || !s && nw < (V.quietDay ?? 2) && h >= 18)) return reel(w);   // examOnly: only what touches Kashmir or has a background line worth revising
      return reel(s) },
    exam_alert: () => { const e = examCandidates(data, state, now)[0]; return e && { type: 'exam_alert', exam: e, key: e.url } },
    // startup ideas from social/ideas.json: each once before any repeats; a card post most days, an animated reel on Wednesdays and Sundays
    idea_card: () => { const i = nextIdea(ideas, state); return i && { type: 'idea_card', startup: i, key: i.id, title: i.name } },
    idea_reel: () => { const i = nextIdea(ideas, state); return i && { type: 'idea_reel', startup: i, key: i.id, title: i.name } },
    ca_carousel: () => dg.length >= 3 && { type: 'ca_carousel', stories: dg },
    weekly_roundup: () => dow === 0 && wk.length >= 5 && { type: 'weekly_roundup', week: wk },
    morning_brief: () => { const b = morningBrief(data, now); return b && { type: 'morning_brief', brief: b, key: 'brief-' + today } },
    brief_reel: () => { const b = morningBrief(data, now); return b && { type: 'brief_reel', brief: b, key: 'briefreel-' + today } },
    jobs_card: () => { const j = jobsUpdates(data, state, now); return j.length >= 2 && { type: 'jobs_card', jobs: j, key: 'jobs-' + today } },
    roads_card: () => { const r = roadRows(data, now); return r.length >= 2 && { type: 'roads_card', roads: r, key: 'roads-' + today } },
    startup_card: () => { const s = startupStories(data, state, now); return s.length >= 2 && { type: 'startup_card', stories: s, key: 'startup-' + today } },
    tomorrow_card: () => { const f = tomorrowRows(data, now); return f && { type: 'tomorrow_card', fc: f, key: 'tomorrow-' + today } },
    // one of the valley's districts: its news of the last day and a half, and its weather (social/request.json "district" names one)
    // (not scheduled: district figures are a panel in the weather reel; made only when asked for in social/request.json)
    district_reel: () => { const d = districtReel(data, state, now, force === 'district_reel' ? districtName : null); return d && { type: 'district_reel', district: d, key: `district-${d.name}-${today}`, title: `${d.name} today: ${cleanTitle(d.stories[0].title)}` } },
  };
  if (force) { const it = build[force] ? build[force]() : null; return it ? { items: [Object.assign({ date: today }, it)] } : { items: [], note: 'Nothing to make for ' + force } }
  // posting windows (the schedule in use before and again since 15 Dec): the first post worth making whose time window is open
  // Each entry: type, window [from, to) in India hours.
  // (The other post types, such as the morning brief, are made only on request: social/request.json.)
  // Spacing (owner, 24 Dec 2026): one gap for every kind of post (pacing.minGapMinutes), and the day's places are shared out
  // (pacing.maxBefore: [hour, posts allowed before it]) so the evening, when most of our readers are free, always has room.
  // The weather reel goes out in the evening (pacing.weatherHours), for tonight and tomorrow: a morning one repeated the alert reel.
  const gap = P.minGapMinutes ?? 180;
  if (gapMin < gap) return { items: [], note: `Waiting: last post ${Math.round(gapMin)} min ago, gap ${gap} min` };
  const held = (P.maxBefore || []).find(([hour, n]) => h < hour && todays.length >= n);
  const [wFrom, wTo] = P.weatherHours || [18, 21];
  const alertLately = posts.some(p => p.type === 'alert_reel' && now - Date.parse(p.time) < 6 * 3600e3);   // it carries the same forecast
  const WINDOWS = [['exam_alert', 0, 24], ['alert_reel', 7, 21], ['aspirant_reel', 7, 23], ['explained_reel', 12, 18], ['region_reel', 8, 21], ...(alertLately ? [] : [['weather_reel', wFrom, wTo]]), ['imd_reel', 12, 16], ['ca_carousel', 18, 22],
    ['weekly_roundup', 19, 22.5], [dow === 3 || dow === 0 ? 'idea_reel' : 'idea_card', 12, 17], ['news_reel', 0, 24]];
  // IMD late with its bulletin: the robot waits an hour before trying again (state.imdWait) and posts something else meanwhile
  const imdWait = t => t === 'imd_reel' && state.imdWait && now < Date.parse(state.imdWait);
  let pick = null;
  for (const [t, from, to] of WINDOWS) if ((!held || t === 'news_reel') && h >= from && h < to && can(t) && !imdWait(t) && (t !== 'weekly_roundup' || dow === 0) && (pick = build[t]() || null)) break;
  if (!pick) return { items: [], note: 'Nothing new worth posting' };
  // the places before this hour are used up: only very big checked news (pacing.breakingScore) may still go out now
  if (held && !(pick.story.score >= (P.breakingScore ?? 97))) return { items: [], note: `Waiting: the next place opens at ${held[0]}:00` };
  return { items: [Object.assign({ date: today }, pick)] };

}
// YouTube gets every new checked story from config.youtube.newsMinScore (owner, 20 Dec 2026: from 80, was 15, as YouTube's
// own upload limit is only about 9 a day), as soon as the site updates, any hour; the most important (highest score) first,
// never two on the same event in one run; newsPerRun keeps one run short (the rest go on the next update)
export function ytNews(data, state, now, config) {
  const Y = config.youtube || {};
  if (!Y.newsAll) return [];
  state.used = state.used || {}; ['stories', 'ytStories'].forEach(k => state.used[k] = state.used[k] || []);
  const out = [];
  for (const s of storyCandidates(data, state, now, { minScore: Y.newsMinScore ?? 80, hours: Y.newsHours ?? 8, youtube: true, single: Y.newsSingle !== false })
    .sort((a, b) => b.score - a.score || Date.parse(b.first) - Date.parse(a.first)))
    if (!out.some(o => overlap(o.title, s.title) >= 0.5)) out.push(s);
  return out.slice(0, Y.newsPerRun ?? 6)
    .map(s => ({ type: 'news_reel', story: s, key: s.link, title: s.title, only: 'youtube', ytOnly: true, date: istDate(now) }));
}
/** Mark a planned item as done so it is not made again. */
export function markUsed(state, it) {
  const k = it.ytOnly ? 'ytStories' : { explained_reel: 'weather', ready_reel: 'weather', track_reel: 'weather', explainer_reel: 'weather', intro_reel: 'weather', alert_reel: 'weather', region_reel: 'weather', news_reel: 'stories', exam_alert: 'exams', idea_card: 'ideas', idea_reel: 'ideas', weather_reel: 'weather', imd_reel: 'weather', brief_reel: 'weather', district_reel: 'weather', agromet_reel: 'weather', startup_card: 'weather', morning_brief: 'weather', jobs_card: 'weather', roads_card: 'weather', tomorrow_card: 'weather' }[it.type];
  state.used = state.used || {}; ['stories', 'exams', 'ideas', 'weather', 'ytStories'].forEach(x => state.used[x] = state.used[x] || []);
  if (k && it.key) { state.used[k].push(it.key); state.used[k] = state.used[k].slice(-400) }
  if (it.type === 'aspirant_reel') { for (const r of it.board.rows) state.used.exams.push(r.url); state.used.exams = state.used.exams.slice(-400) }
  if (it.type === 'jobs_card') { for (const j of it.jobs || []) state.used.exams.push(j.url); state.used.exams = state.used.exams.slice(-400) }
  if (it.type === 'district_reel') { for (const s of it.district.stories || []) state.used.stories.push(s.link); state.used.stories = state.used.stories.slice(-400) }   // not made into a news reel of its own later
  if (it.type === 'startup_card') { for (const s of it.stories || []) state.used.stories.push(s.link); state.used.stories = state.used.stories.slice(-400) }   // no separate alert for these later
}


/* ---------- the aspirant reel and "Kashmir explained" (owner, 31 Dec 2026): both are drawn by social/board.js ---------- */
export const MOTTO = 'Kashmir Live and checked!';
// what an aspirant acts on comes first; old waiting and selection lists last
const NOTICE = { new: ['NEW POSTS', '#2fbf71', 0], postponed: ['EXAM POSTPONED', '#ff6b5a', 1], extended: ['LAST DATE EXTENDED', '#f5a524', 2], rescheduled: ['NEW DATES', '#f5a524', 2], admit: ['ADMIT CARD', '#4f9dff', 3], exam: ['EXAM DATES', '#4f9dff', 3], key: ['ANSWER KEY', '#b58cff', 4], interview: ['DOCUMENT CHECK', '#b58cff', 5], result: ['RESULT', '#9fdcff', 6] };
const noticeTitle = t => { t = clean(t).replace(/\s*Advertisement Notification No\..*$/i, '').replace(/[\s-]*regarding\.?$/i, '').replace(/,?\s*advertised under Notification.*$/i, '')
  .replace(/^(postponement|re-?scheduling|extension)\b.*?\b(for the posts? of|for)\s+/i, '').replace(/,\s*Home Department$/i, ''); t = t.charAt(0).toUpperCase() + t.slice(1); return t.length > 105 ? words(t.replace(/…$/, ''), 15) : t };
export function aspirantBoard(data, state, now, days = 3) {
  const used = new Set((state.used && state.used.exams) || []), cut = istDate(now - days * 864e5), today = istDate(now);
  const rows = [
    ...(data.jobs || []).flatMap(j => (j.updates || []).map(u => ({ org: j.org || 'JKSSB', kind: u.kind, title: noticeTitle(j.posts), ref: `Advert ${j.advert}`, date: u.date, url: u.url }))),
    ...(data.exams || []).map(e => ({ org: e.org, kind: /postpon/i.test(e.title) ? 'postponed' : e.kind, title: noticeTitle(e.title), ref: '', date: e.date, url: e.url })),
    ...(data.instJobs || []).filter(x => !x.last || x.last >= today).map(x => ({ org: x.short, kind: 'new', title: noticeTitle(x.title), ref: '', date: x.date, url: x.url, last: x.last }))
  ].filter(r => NOTICE[r.kind] && r.title && r.date >= cut && r.date <= today && !used.has(r.url));
  const seen = new Set(), L = rows.filter(r => !seen.has(r.url) && seen.add(r.url)).sort((a, b) => NOTICE[a.kind][2] - NOTICE[b.kind][2] || b.date.localeCompare(a.date)).slice(0, 5);
  if (!L.some(r => NOTICE[r.kind][2] < 5)) return null;   // only old lists and document checks: not worth a reel
  const N = L.filter(r => r.kind === 'new'), one = L[0], orgs = [...new Set(N.map(r => r.org))], since = N.map(r => r.date).sort()[0];
  const title = N.length > 1 ? `${N.length} new ${orgs.length === 1 ? orgs[0] + ' ' : ''}job adverts since ${niceDate(since)}` : `${one.org} ${{ new: 'has new posts', postponed: 'has postponed an exam', extended: 'gives more time to apply', rescheduled: 'has changed its dates', admit: 'admit cards are out', exam: 'has announced exam dates', key: 'answer key is out' }[one.kind]}`;
  return { title, hi: N.length > 1 ? 0 : -1, rows: L.map(r => ({ ...r, chip: NOTICE[r.kind][0], col: NOTICE[r.kind][1], note: [r.org, r.ref, `notice of ${shortDay(r.date)}`, r.last && `apply by ${shortDay(r.last)}`].filter(Boolean).join(' · ') })) };
}
// One subject in the news and what an exam could ask about it. Settled, checked facts only: nothing here may go out of date in a season.
export const EXPLAIN = [
  { id: 'nh44', re: /jammu[- –]srinagar|srinagar[- –]jammu|nh[- ]?44\b/i, head: 'The highway Kashmir depends on: NH-44', facts: [
    ['The longest', 'NH-44 runs from Srinagar to Kanniyakumari. It is India’s longest national highway.'],
    ['The weak link', 'The Ramban–Banihal stretch is prone to landslides and falling stones, above all in rain and snow.'],
    ['Two tunnels to know', 'Chenani–Nashri, about 9 km, opened in 2017. Banihal–Qazigund, about 8.5 km, opened in 2021.']] },
  { id: 'zojila', re: /zoji-?la|srinagar[- –]leh|leh[- –]srinagar|z-?morh|sonamarg tunnel/i, head: 'Zojila: the pass between Kashmir and Ladakh', facts: [
    ['The pass', 'Zojila, at about 3,500 metres, lies on the Srinagar–Leh highway between Sonamarg and Drass.'],
    ['Why it shuts', 'Heavy snow and avalanches regularly cut the road in winter.'],
    ['Two tunnels to know', 'Sonamarg (Z-Morh), 6.5 km, from Gagangir to Sonamarg, and Zojila, about 14 km, under the pass.']] },
  { id: 'mughal', re: /mughal road|pir ki gali/i, head: 'Mughal Road: the other way into the valley', facts: [
    ['What it links', 'Shopian in south Kashmir with Poonch and Rajouri, over the Pir Panjal mountains.'],
    ['Its highest point', 'Pir Ki Gali, at about 3,500 metres. Snow usually shuts it for part of the winter.'],
    ['Its name', 'It follows an old mountain route that the Mughals used to reach Kashmir.']] },
  { id: 'rail', re: /\busbrl\b|vande bharat|chenab (rail(way)? )?bridge|anji (khad )?bridge|kashmir rail|srinagar.*\btrains?\b/i, head: 'The railway that reached Kashmir', facts: [
    ['The line', 'Udhampur–Srinagar–Baramulla, 272 km. Its last section opened in June 2025.'],
    ['Chenab bridge', 'About 359 metres above the river in Reasi: the world’s highest railway arch bridge.'],
    ['Anji bridge', 'India’s first cable-stayed railway bridge, also in Reasi.']] },
  { id: 'avalanche', re: /avalanche/i, head: 'Avalanches: when the danger is highest', facts: [
    ['When', 'During and just after heavy snowfall, before the fresh snow has settled.'],
    ['Where', 'On steep mountain slopes, and in the gullies and valleys right below them.'],
    ['Who warns', 'The Defence Geoinformatics Research Establishment (DGRE), a DRDO laboratory in Chandigarh.']] },
  { id: 'chillai', re: /chillai|record cold|coldest|cold ?wave|freez|sub-?zero|minimum temperature/i, head: 'Chillai Kalan: Kashmir’s harshest 40 days', facts: [
    ['Chillai Kalan', 'The hardest 40 days of the winter, from 21 December to 30 January.'],
    ['Chillai Khurd', 'The next 20 days, when the cold begins to ease. Khurd means small.'],
    ['Chillai Bachha', 'The last 10 days, before spring begins to arrive.']] },
  { id: 'snow', re: /snow(fall)?\b|wet spell|western disturbance/i, head: 'Where Kashmir’s snow comes from', facts: [
    ['The cause', 'Western disturbances: weather systems that form around the Mediterranean and travel east.'],
    ['When', 'They bring most of their rain and snow to the western Himalaya in winter.'],
    ['Why it matters', 'Snow stored on the mountains feeds rivers and springs through the summer.']] },
  { id: 'saffron', re: /saffron|\bkesar\b/i, head: 'Kashmir saffron: what makes it special', facts: [
    ['Where', 'Mainly on the karewas, the raised fields around Pampore in Pulwama district.'],
    ['When', 'The flowers are picked by hand in autumn.'],
    ['GI tag', 'Kashmir saffron carries a Geographical Indication tag, which protects its name.']] },
  { id: 'wular', re: /\bwular\b/i, head: 'Wular: one of Asia’s great freshwater lakes', facts: [
    ['Where', 'In Bandipora district, north Kashmir. The Jhelum flows through it.'],
    ['Status', 'A wetland protected under the Ramsar Convention since 1990.'],
    ['Why it matters', 'It takes in the Jhelum’s high water, which eases floods.']] },
  { id: 'hangul', re: /\bhangul\b|kashmir stag/i, head: 'Hangul: Kashmir’s own deer', facts: [
    ['What', 'The hangul, or Kashmir stag, is a critically endangered deer.'],
    ['Where', 'Its main home is Dachigam National Park near Srinagar.'],
    ['How many', 'A 2023 count found only 289 of them.']] },
  { id: 'boards', re: /\bjkpsc\b|\bjkssb\b/i, head: 'JKPSC and JKSSB: who recruits for what', facts: [
    ['JKPSC', 'Selects for gazetted posts, including the Combined Competitive Examination.'],
    ['JKSSB', 'Recruits for non-gazetted posts in J&K government departments.'],
    ['In the Constitution', 'Public service commissions are set up under Article 315. JKSSB is not one of them.']] }
];
// the subject of a confirmed story of the last two days, never a tragedy; the same subject not again for two weeks
export function explainPick(data, state, now, again = false) {
  const used = (state.used && state.used.weather) || [], cut = istDate(now - 14 * 864e5);
  const C = (data.stories || []).filter(s => (s.label === 'official' || s.label === 'corroborated') && !s.sensitive && !SAD.test(s.title) && !NOT_NEWS.test(s.title) && !TRIVIAL.test(s.title) && now - Date.parse(s.first) < 48 * 3600e3)
    .sort((a, b) => b.score - a.score || Date.parse(b.first) - Date.parse(a.first));
  for (const s of C) { const x = EXPLAIN.find(e => e.re.test(cleanTitle(s.title))); if (x && (again || !used.some(k => k.startsWith(`explained-${x.id}-`) && k.slice(-10) > cut))) return { topic: x, story: s } }
  return null;
}
/* ---------- what each post looks like (read by social/render.html) ---------- */
const ORGS = { JKSSB: 'jkssb.nic.in', JKPSC: 'jkpsc.nic.in' };
export function spec(item) {
  const cta = { k: 'cta', title: 'J&K news, weather and exam updates every hour', sub: 'Follow for the morning brief, IMD weather data, exam alerts and the evening round-up. Website and app launching soon.' };
  const dayName = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  if (item.type === 'morning_brief' || item.type === 'brief_reel') {
    const reel = item.type === 'brief_reel';
    const b = item.brief, slides = [{ k: 'cover', tag: 'MORNING BRIEF · J&K', light: niceDate(b.date) + ',', bold: 'your morning brief', sub: 'Today’s weather, the IMD forecast explained, top news and exam updates.' + (reel ? '' : ' Swipe →') }];
    slides.push({ k: 'list', tag: 'TODAY’S WEATHER', title: 'Today across J&K', sub: b.alerts[0] || 'Lowest / highest temperature for today', rows: b.rows, foot: 'FORECAST: OPEN-METEO' });
    const m = b.imd;
    if (m && m.days) {
      const rows = m.days.map((d, i) => ({ d, k: m.kashmir[i], j: m.jammu[i] })).filter(x => x.d >= b.date).slice(0, 6)
        .map(x => ({ left: dayName(x.d), mid: `Kashmir: ${IMD_WORDS[x.k]}`, note: `Jammu: ${IMD_WORDS[x.j]}`, wet: x.k !== 'DRY' || x.j !== 'DRY' }));
      slides.push({ k: 'list', tag: 'IMD FORECAST, EXPLAINED', title: 'Next days by IMD', sub: [m.forecast && 'Next 24 hours: ' + m.forecast, m.warnings.length && 'Warning: ' + m.warnings.join('; ')].filter(Boolean).join(' ') || 'What IMD’s forecast means for you', rows, foot: `SOURCE: IMD MET CENTRE SRINAGAR · ISSUED ${shortDay(m.date).toUpperCase()}` });
    }
    if (b.top.length) slides.push({ k: 'list', tag: 'TOP STORIES', title: 'In the news', sub: 'Confirmed by official sources or several reports', rows: b.top.map((t, i) => ({ left: `${i + 1}. ${t}` })), foot: 'FULL ROUND-UP AT 7 PM' });
    if (b.jobs.length) slides.push({ k: 'list', tag: 'EXAMS & JOBS', title: 'Latest notices', sub: 'From the last two days', rows: b.jobs.map(j => ({ left: `${j.org} · ${j.label}`, mid: j.text, right: shortDay(j.date) })), foot: 'OFFICIAL NOTICES: JKSSB.NIC.IN · JKPSC.NIC.IN' });
    slides.push(cta);
    if (reel) return briefReel(b, m);
    return { kind: 'cards', place: PLACES[0], slides };
  }
  if (item.type === 'jobs_card') {
    return { kind: 'cards', place: PLACES[0], slides: [{ k: 'list', tag: `EXAMS & JOBS · ${shortDay(item.date).toUpperCase()}`, title: 'Latest JKSSB & JKPSC updates', sub: 'Admit cards, answer keys, results and new posts', rows: item.jobs.slice(0, 5).map(j => ({ left: `${j.org} · ${j.label}`, mid: j.text, right: shortDay(j.date) })), foot: 'OFFICIAL NOTICES: JKSSB.NIC.IN · JKPSC.NIC.IN' }] };
  }
  if (item.type === 'roads_card') {
    return { kind: 'cards', place: PLACES[0], slides: [{ k: 'list', tag: `ROADS · ${shortDay(item.date).toUpperCase()}`, title: 'Highway status', sub: 'From the latest news reports. Always check with the traffic police before you travel.', rows: item.roads.map(r => ({ left: r.left, pill: r.status, mid: r.note })), foot: 'SOURCE: NEWS REPORTS OF THE LAST 36 HOURS' }] };
  }
  if (item.type === 'startup_card') {
    return { kind: 'cards', place: PLACES[0], slides: [{ k: 'list', tag: `STARTUPS & JOBS · ${shortDay(item.date).toUpperCase()}`, title: 'Startups & jobs in J&K', sub: 'Entrepreneurship, self-employment, skills and youth jobs in the news this week', rows: item.stories.map(s => ({ left: cleanTitle(s.title), note: `${s.label === 'official' ? 'Official' : (s.sources || []).length > 1 ? `${(s.sources || []).length} reports` : 'Reported by ' + ((s.sources || [])[0] || {}).name} · ${shortDay(istDate(s.first))}` })), foot: 'SOURCES: OFFICIAL RELEASES AND NEWS REPORTS' }] };
  }
  if (item.type === 'tomorrow_card') {
    const f = item.fc;
    return { kind: 'cards', place: PLACES[0], slides: [{ k: 'list', tag: `TOMORROW · ${dayName(f.date).toUpperCase()}`, title: 'Tomorrow’s weather', sub: 'Lowest / highest temperature, and rain or snow expected', rows: f.rows, foot: 'FORECAST: OPEN-METEO' }] };
  }
  if (item.type === 'news_reel') {
    const s = item.story, t = cleanTitle(s.title), place = s.scope ? { name: s.at.name, lon: s.at.lon, lat: s.at.lat } : findPlace(t + ' ' + lede(s));
    const where = s.scope && (s.at.name === 'India' ? 'INDIA' : `${s.scope === 'india' ? 'INDIA' : s.scope === 'subcontinent' ? 'SUBCONTINENT' : 'WORLD'} · ${s.at.name.toUpperCase()}`);
    const n = (s.sources || []).length;
    return {
      kind: 'reel', place, intro: s.sensitive ? 'ALERT' : 'TODAY', tag: where || (s.sensitive ? 'BREAKING · J&K' : 'TODAY IN J&K'), strap: s.scope ? 'Kashmir first, then India and the world' : '', title: t, hi: highlightIndex(t),
      label: 'WHAT HAPPENED: ', body: dot(words(summary(s), 34)),
      foot: (s.label === 'official' ? 'OFFICIAL SOURCE' : s.label === 'reported' ? `REPORTED BY ${sourcesLine(s).toUpperCase()} · NOT YET CONFIRMED` : `CONFIRMED BY ${n} REPORTS`) + ' · ' + shortDay(istDate(s.first)).toUpperCase(),
      photo: item.photo || null, video: item.video || null, outro: 'ChinarNet', sound: s.sensitive ? 'tense' : 'news',
      // shown on glass cards over the map: how many reports confirm it, and when (IST) it was first reported
      stats: { reports: n, official: s.label === 'official', single: s.label === 'reported', first: s.first ? new Date(Date.parse(s.first) + 5.5 * 3600e3).toISOString().slice(11, 16) : '' }
    };
  }
  // a district reel: the map zoomed onto the district with its towns' temperatures, two figures, and its top stories
  if (item.type === 'district_reel') {
    const d = item.district, dg = v => (v < 0 ? '−' : '') + Math.abs(Math.round(v)) + '°';
    const heads = d.stories.map((s, i) => `${i + 1}) ${words(cleanTitle(s.title), 15).replace(/[.…]+$/, '')}.`).join(' ');
    return {
      kind: 'reel', place: { name: d.name, lon: d.lon, lat: d.lat }, mapAt: { name: d.name, lon: d.lon, lat: d.lat, pk: 5.5 },
      weather: { pins: [d.pins[0], ...(item.townPins || []), ...d.pins.slice(1)], slot: d.eve ? 'eve' : 'am', now: false, district: d.name },
      wcards: [{ col: '#9fdcff', icon: '❄', label: (d.eve ? 'Tonight · ' : 'Today · ') + d.name, value: `${dg(d.min)} / ${dg(d.max)}` },
        d.snow >= 0.5 ? { col: '#e6f4ff', icon: '❅', label: 'Snow expected', value: d.snow + ' cm' } : { col: '#f2b84b', icon: '✓', label: 'In the news', value: d.n + ' stories' }],
      intro: d.name.toUpperCase(), tag: `${d.name.toUpperCase()} DISTRICT · ${shortDay(item.date).toUpperCase()}`,
      title: `${d.name} district today`, hi: 0, label: 'IN THE NEWS: ', body: words(heads, 48),
      foot: `NEWS: ${d.reports} REPORT${d.reports === 1 ? '' : 'S'} · WEATHER: OPEN-METEO`, outro: 'ChinarNet', sound: 'news'
    };
  }
  if (item.type === 'imd_reel') {
    const m = item.imd || {};
    return {
      kind: 'reel', place: PLACES[0], imd: m, intro: 'IMD DATA', tag: `OFFICIAL IMD DATA · ${m.date ? shortDay(m.date).toUpperCase() : ''}`,
      title: m.title || '', hi: highlightIndex(m.title || ''), label: 'IMD SAYS: ', body: words(trimRepeats(m.body || '', m.title || ''), 40),
      foot: `SOURCE: IMD MET CENTRE SRINAGAR · ${m.date ? shortDay(m.date).toUpperCase() : ''}`, outro: 'ChinarNet', sound: 'weather'
    };
  }
  if (item.type === 'agromet_reel') {
    const A = item.agro || {};
    return { kind: 'reel', place: PLACES[0], agro: A, intro: 'AGROMET', tag: 'FARM ADVISORY', title: item.title || A.title || '', hi: 0, outro: 'ChinarNet', sound: 'farm' };
  }
  // one region's forecast: the map zoomed onto the region, its places pinned, then its 3-day panel
  if (item.type === 'region_reel') {
    const w = item.weather;
    return {
      kind: 'reel', place: { name: w.name, lon: w.mapAt.lon, lat: w.mapAt.lat }, mapAt: w.mapAt, scale: 2.1, weather: w, intro: w.intro, tag: `${w.name.toUpperCase()} · ${shortDay(item.date).toUpperCase()}`,
      title: w.title, hi: highlightIndex(w.title), label: 'NEXT 3 DAYS: ', body: words(w.body, 42), foot: 'FORECAST: OPEN-METEO', outro: 'ChinarNet', sound: 'weather'
    };
  }
  if (item.type === 'weather_reel' || item.type === 'alert_reel') {
    const w = item.weather, al = item.type === 'alert_reel';
    return {
      kind: 'reel', place: PLACES[0], scale: 2.1, weather: w, snowImage: item.snowImage || null, intro: w.intro, tag: `J&K WEATHER${al ? ' ALERT' : ''} · ${shortDay(item.date).toUpperCase()}${al ? '' : w.slot === 'pm' ? ' · AFTERNOON' : w.slot === 'eve' ? ' · EVENING' : ''}`,
      title: w.title, hi: highlightIndex(w.title), label: al ? 'ALERT: ' : w.intro === 'COMING UP' ? 'WHAT TO EXPECT: ' : w.slot === 'eve' ? 'TONIGHT & TOMORROW: ' : w.now ? 'RIGHT NOW: ' : 'WHAT TO EXPECT: ', body: words(trimRepeats(w.body, w.title), 42),
      foot: `${w.now ? 'LIVE READINGS & FORECAST' : 'FORECAST'}: OPEN-METEO${w.snowDate ? ' · SNOW COVER: NASA ' + shortDay(w.snowDate).toUpperCase() : ''}`, outro: 'ChinarNet', sound: 'weather'
    };
  }
  if (item.type === 'ca_carousel' || item.type === 'weekly_roundup') {
    const weekly = item.type === 'weekly_roundup';
    const list = weekly ? item.week.map(x => ({ t: cleanTitle(x.t), l: x.l, d: x.d, n: x.n, o: x.o }))
      : item.stories.map(s => ({ t: cleanTitle(s.title), l: summary(s, 30), d: istDate(s.first), n: (s.sources || []).length, o: s.label === 'official' }));
    const slides = [{ k: 'cover', tag: weekly ? 'THIS WEEK IN J&K' : 'J&K CURRENT AFFAIRS', light: weekly ? 'This week,' : niceDate(item.date) + ',', bold: `top ${list.length} stories`, sub: 'For JKSSB, JKPSC and other exam aspirants. Swipe →' }];
    // each slide names its own place (only when the story names one) and drops a summary that just repeats the headline
    list.forEach((x, i) => {
      const pl = findPlace(x.t, false);   // headline only: summaries mention offices ("MeT Centre Srinagar") that aren't the story's place
      const b = x.l ? words(trimRepeats(x.l, x.t), 30) : '', body = b && !repeatsHeadline(b, x.t) ? b : '';
      slides.push({ k: 'story', no: i + 1, title: x.t, hi: highlightIndex(x.t), body, meta: `${shortDay(x.d)}${pl ? ' · ' + pl.name : ''} · ${x.o ? 'Official source' : x.n === 1 ? '1 source' : x.n + ' sources'}`, place: pl || PLACES[0],
        placeName: pl ? pl.name : '', photo: (item.photos || [])[i] || null });
    });
    slides.push({ k: 'cta', title: 'Revise J&K current affairs in 5 minutes a day', sub: 'Follow for daily current affairs, weather and exam updates. Website and app launching soon.' });
    return { kind: 'cards', place: PLACES[0], slides };
  }
  // a startup idea explained over five cards: the idea, what it is and who buys, how to start, what you need, help and watch-outs
  if (item.type === 'idea_card') {
    const i = item.startup, t = i.name;
    return { kind: 'cards', place: PLACES[0], slides: [
      { k: 'idea', tag: 'STARTUP IDEA FOR KASHMIR', title: t, hi: highlightIndex(t), pitch: i.pitch },
      { k: 'itext', tag: 'WHAT IT IS', title: t, body: i.what, sub: 'WHO BUYS', items: i.who },
      { k: 'itext', tag: 'HOW TO START', title: 'Step by step', items: i.steps, numbered: true },
      { k: 'itext', tag: 'WHAT YOU NEED', title: 'Rough starting budget: ' + (BUDGET[i.budget] || 'varies').replace(/^\w+: /, ''), body: 'How it earns: ' + i.earn, sub: 'YOU WILL NEED', items: i.need },
      { k: 'itext', tag: 'HELP AVAILABLE', title: 'Where help comes from', items: [...i.help, ...i.watch], warnFrom: i.help.length, sub: null,
        foot: 'CONFIRM CURRENT TERMS WITH THE OFFICE NAMED' }] };
  }
  if (item.type === 'ready_reel') return { kind: 'reel', title: item.title };
  if (item.type === 'aspirant_reel') {
    const b = item.board, sites = [...new Set(b.rows.map(r => ORGS[r.org]).filter(Boolean))];
    return { kind: 'reel', place: PLACES[0], intro: 'ASPIRANTS', title: b.title, hi: b.hi, sound: 'news', strap: MOTTO,
      board: { tag: `FOR JK ASPIRANTS · ${shortDay(item.date).toUpperCase()}`, rows: b.rows.map(r => ({ chip: r.chip, col: r.col, text: r.title, note: r.note })), foot: ('Official notices' + (sites.length ? ': ' + sites.join(' · ') : '')).toUpperCase() } };
  }
  if (item.type === 'explained_reel') {
    const x = item.topic, s = item.story;
    return { kind: 'reel', place: findPlace(cleanTitle(s.title)), intro: 'EXPLAINED', title: x.head, hi: highlightIndex(x.head), sound: 'news', strap: MOTTO,
      board: { tag: 'KASHMIR EXPLAINED', news: { label: `IN THE NEWS · ${shortDay(istDate(s.first)).toUpperCase()}`, text: cleanTitle(s.title) }, rows: x.facts.map(([h, t]) => ({ head: h, text: t })), foot: 'SAVE THIS FOR REVISION' } };
  }
  if (item.type === 'track_reel') return { kind: 'reel', place: PLACES[0], intro: 'COMING UP', title: item.title, hi: highlightIndex(item.title || ''), track: item.track, sound: 'weather' };
  // a 3D explainer (social/render.html with social/explain.js): old Kashmiri building and the same idea in new houses
  if (item.type === 'explainer_reel') return { kind: 'reel', place: PLACES[0], explain: item.topic || 'dhajji', intro: 'DHAJJI DEWARI', title: item.title, hi: 4, sound: 'news' };
  // the introduction reel: Kashmir through spring, summer, autumn and winter, each season with what ChinarNet gives (social/render.html, introSetup)
  if (item.type === 'intro_reel') return { kind: 'reel', place: PLACES[0], intro: 'CHINARNET', title: item.title, hi: -1, sound: 'news', seasons: INTRO, facts: item.facts || introFacts() };
  // the same idea as an animated reel (social/render.html draws it from spec.idea)
  if (item.type === 'idea_reel') {
    const i = item.startup;
    return { kind: 'reel', place: PLACES[0], intro: 'STARTUP IDEA', title: i.name, hi: highlightIndex(i.name), idea: { ...i, budgetText: BUDGET[i.budget] || '' }, sound: 'news' };
  }
  if (item.type === 'exam_alert') {
    const e = item.exam;
    const tag = e.kind === 'new' ? (e.full ? 'JOBS ALERT' : 'NEW ADVERTISEMENT') : 'EXAM ALERT';
    return { kind: 'cards', place: PLACES[0], slides: [{ k: 'exam', tag, org: e.org, label: (e.label || e.kind).toUpperCase(), title: words(e.title, 40), date: shortDay(e.date), src: e.site || ORGS[e.org] || '' }] };
  }
}

/* ---------- captions ---------- */
// carousel photo credits, one line per slide that has a photo (the licences require naming the author)
function photoCredits(item) {
  const P = (item.photos || []).map((p, i) => p && `${i + 2}: ${p.credit.replace(/^Photo: /, '').replace(/, via Wikimedia Commons$/, '')}`).filter(Boolean);
  return P.length ? `\n\n📷 Photos via Wikimedia Commons (slide: author, licence)\n${P.join('\n')}` : '';
}
/* Background to a news story, in ChinarNet's own words (owner, 25 Dec 2026: "give a context of each piece").
   Only settled facts that do not go out of date; the first line whose pattern the HEADLINE matches is used, else none. */
export const BACKGROUND = [
  [/markhor/i, 'The markhor is the world’s largest wild goat. In J&K it survives mainly in the Kazinag range of north Kashmir and around Hirpora in Shopian.'],
  [/hangul|kashmir stag/i, 'The hangul, or Kashmir stag, is a critically endangered deer. Its main home is Dachigam National Park near Srinagar.'],
  [/zoji-?la tunnel/i, 'The Zojila tunnel, about 14 km long, is being built between Baltal and Minamarg to give Kashmir and Ladakh a road link in every season, below the snow-prone Zojila pass.'],
  [/z-?morh|sonamarg tunnel/i, 'The 6.5 km Sonamarg (Z-Morh) tunnel runs between Gagangir and Sonamarg in Ganderbal district, passing under a stretch exposed to avalanches.'],
  [/chenab (rail(way)? )?bridge/i, 'The Chenab bridge in Reasi stands about 359 metres above the river and is the world’s highest railway arch bridge. It opened in June 2025.'],
  [/anji (khad )?bridge/i, 'The Anji bridge in Reasi is India’s first cable-stayed railway bridge. It opened in June 2025 with the Chenab bridge.'],
  [/\b(rail(way)?|trains?|vande bharat|usbrl)\b/i, 'The 272 km Udhampur–Srinagar–Baramulla railway links the Kashmir valley with the rest of the country. Its last section opened in June 2025.', /^(?!.*(flight|\bair\b|airport))/i],
  [/mughal road/i, 'The Mughal Road links Shopian in south Kashmir with Poonch and Rajouri over the Pir Panjal mountains. Snow usually shuts it for part of the winter.'],
  [/zoji-?la|srinagar[- –]leh|leh[- –]srinagar|leh highway/i, 'The Srinagar–Leh highway crosses the Zojila pass at about 3,500 metres. Snow and avalanches there regularly cut the road link between Kashmir and Ladakh in winter.'],
  [/jammu[- –]srinagar|srinagar[- –]jammu|nh[- ]?44|ramban|banihal/i, 'The Jammu–Srinagar highway (NH-44) is the main road into the Kashmir valley. Its Ramban–Banihal stretch is prone to landslides and falling stones in rain and snow, and a closure there holds up both travellers and supplies.', /highway|\broads?\b|nh[- ]?44|tunnel|traffic|landslide/i],
  [/flights?\b|airport/i, 'Srinagar airport is the valley’s main air link. In winter, snow on the runway and poor visibility are common reasons for delays and cancellations.', /^(?=.*(srinagar|kashmir))(?=.*(snow|cancel|delay|divert|fog|visib|weather|suspend|resume))/i],
  [/dal lake|houseboat/i, 'Dal Lake’s houseboats are made of wood and are moored close together, so a fire on one can quickly reach the next.', /fire|blaze|gutted|guts/i],
  [/dal lake/i, 'Dal Lake in Srinagar is home to houseboats, floating gardens and a large community that earns its living from the water and from tourism.'],
  [/wular/i, 'Wular in north Kashmir is one of the largest freshwater lakes in Asia, and a wetland protected under the Ramsar Convention.'],
  [/saffron/i, 'Kashmir’s saffron is grown mainly on the raised fields around Pampore, near Srinagar, and is picked by hand in autumn.'],
  [/apples?\b|orchard|horticult/i, 'J&K grows more than 70% of India’s apples, so what happens in the orchards affects a large part of the valley’s economy.'],
  [/chillai/i, 'Chillai Kalan is the harshest 40 days of the Kashmiri winter, from 21 December to 30 January. The milder Chillai Khurd (20 days) and Chillai Bachha (10 days) follow.'],
  [/avalanche/i, 'Avalanches are most likely during and just after heavy snowfall on steep slopes, when fresh snow has not yet settled.'],
  [/snow(fall)?\b|wet spell/i, 'Winter snow in Kashmir comes mostly from western disturbances, weather systems that travel in from the Mediterranean region. The snow they leave on the mountains feeds rivers and springs through the summer.'],
  [/\bspos?\b|special police officers?/i, 'Special Police Officers (SPOs) work alongside the regular J&K Police and are paid a monthly honorarium instead of a regular salary.'],
  [/jkpsc/i, 'The J&K Public Service Commission (JKPSC) selects candidates for gazetted posts, including the Combined Competitive Examination.'],
  [/jkssb/i, 'The J&K Services Selection Board (JKSSB) recruits for non-gazetted posts in J&K government departments.'],
  [/kpdcl|jpdcl/i, 'KPDCL supplies electricity in the Kashmir division and JPDCL in the Jammu division.']
].map(([re, text, also]) => ({ re, text, also }));
// the wider stories have their own list: a flight cancelled in the US must not get a line about Srinagar airport
export const BACKGROUND_WIDE = [
  [/indus waters?/i, 'The Indus Waters Treaty was signed by India and Pakistan in 1960 with the World Bank’s help. It divides the use of six rivers, among them the Jhelum and the Chenab, which flow through J&K.'],
  [/repo rate|\brbi\b|reserve bank/i, 'The repo rate is the interest rate at which the Reserve Bank of India lends to banks. It is decided by a six-member Monetary Policy Committee.'],
  [/\bisro\b/i, 'The Indian Space Research Organisation (ISRO) was set up in 1969 and has its headquarters in Bengaluru.'],
  [/\bgst\b/i, 'GST rates are recommended by the GST Council, set up under Article 279A of the Constitution and chaired by the Union Finance Minister.'],
  [/election commission/i, 'The Election Commission of India works under Article 324 of the Constitution and conducts elections to Parliament, the state assemblies and the offices of President and Vice-President.'],
  [/private members?.? bills?/i, 'A private member’s bill is one brought by an MP who is not a minister. Very few have ever become law.'],
  [/security council/i, 'The UN Security Council has 15 members. Five are permanent and can veto a resolution: China, France, Russia, the United Kingdom and the United States.'],
  [/\bsaarc\b/i, 'SAARC, the South Asian Association for Regional Cooperation, was founded in Dhaka in 1985. It has eight members, and its secretariat is in Kathmandu.'],
  [/\bnato\b/i, 'NATO was founded in 1949 and has its headquarters in Brussels. Under its Article 5, an attack on one member is treated as an attack on all.'],
  [/\bimf\b|international monetary fund/i, 'The International Monetary Fund grew out of the Bretton Woods conference of 1944 and is based in Washington. It lends to countries that cannot meet their payments to the rest of the world.'],
  [/international court of justice|\bicj\b/i, 'The International Court of Justice in The Hague is the main court of the United Nations. It has 15 judges and settles disputes between countries.'],
  [/hormuz/i, 'The Strait of Hormuz is a narrow passage between Iran and Oman that links the Persian Gulf to the open sea. It is one of the world’s most important oil routes.'],
  [/earthquake/i, 'The Himalayan belt, including Kashmir, is itself a high-risk earthquake zone, because the Indian plate is still pushing north into Asia.', /india|pakistan|nepal|afghan|bhutan|tibet/i],
  [/hasina/i, 'Sheikh Hasina led Bangladesh from 2009 until August 2024, when student-led protests forced her out of office and she left for India.'],
  [/russia.*ukrain|ukrain.*russia/i, 'Russia launched its full-scale invasion of Ukraine in February 2022.'],
  [/chips?\b.*(china|beijing)|(china|beijing).*chips?\b/i, 'Advanced computer chips are needed to build and run artificial intelligence. The US has limited their sale to China since 2022.']
].map(([re, text, also]) => ({ re, text, also }));
export const background = (title, wide = false) => { const t = cleanTitle(title), b = wide ? BACKGROUND_WIDE.find(x => x.re.test(t) && (!x.also || x.also.test(t))) : !/\b(baby|child|woman|dies|died|dead|deaths?)\b/i.test(t) && BACKGROUND.find(x => x.re.test(t) && (!x.also || x.also.test(t))); return b ? b.text : '' };

const NUMWORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// "16 houseboats" -> houseboat: 16. Two reports that count the same thing differently must not sit side by side.
function counts(t) {
  const m = new Map();
  for (const x of clean(t).toLowerCase().replace(/(\d),(?=\d)/g, '$1').matchAll(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]+([a-z]{3,})/g)) { const k = x[2].replace(/s$/, ''); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(String(NUMWORD[x[1]] || x[1])) }
  return m;
}
// deaths, however they are worded: "8 killed", "7 feared dead", "kill at least 115"
const tolls = t => { const s = clean(t).toLowerCase().replace(/(\d),(?=\d)/g, '$1'), N = `(\\d+|${Object.keys(NUMWORD).join('|')})`, out = new Set();
  for (const re of [new RegExp(`\\b${N}\\s+(?:[a-z]+\\s+){0,3}?(?:killed|dead|die|died|dies)\\b`, 'g'), new RegExp(`\\b(?:kills?|killed|killing|death toll (?:rises|climbs|reaches|crosses)(?: to)?|claims?)\\s+(?:at least |over |more than |nearly |about )?${N}\\b`, 'g')])
    for (const m of s.matchAll(re)) out.add(String(NUMWORD[m[1]] || m[1])); return out };
function clash(a, b) { const x = tolls(a), y = tolls(b); if (x.size && y.size && ![...y].every(v => x.has(v))) return true; const A = counts(a), B = counts(b); for (const [k, v] of B) if (A.has(k) && ![...v].some(x => A.get(k).has(x))) return true; return false }
/** What the other outlets add to the story, each named: at most `max` points, none repeating or contradicting the text so far. */
export function moreDetails(s, shown, max = 2) {
  const day = s.first ? WEEKDAYS[new Date(Date.parse(s.first) + IST).getUTCDay()] : '', out = [], seen = new Set();
  let sofar = cleanTitle(s.title) + ' ' + shown;
  const ok = t => t.split(' ').length >= 6 && t.split(' ').length <= 45 && !/…|\.\.\.|\?|https?:|www\.|[@#]|read more|click here|subscribe|watch\b|\bexcept\b/i.test(t) &&
    !/^(he|she|they|it|this|these|that|those|his|her|their|but|and|however|meanwhile|also|according)\b/i.test(t) && !(day && WEEKDAYS.some(w => w !== day && t.includes(w))) &&
    (t.match(/["“”]/g) || []).length % 2 === 0 && freshWords(t, sofar) >= 4 && overlap(t, s.title) >= 0.2 && !(shown && overlap(t, shown) >= 0.5) && !clash(sofar, t);
  const add = (x, text) => { out.push(text); seen.add(x.name); sofar += ' ' + text };
  for (const x of s.sources || []) for (const t of sentences(tidyLede(x.lede))) if (out.length < max && x.name && !seen.has(x.name) && /[.!]["”’]?$/.test(t) && ok(t)) add(x, `${x.name} reports: ${t}`);
  for (const x of s.sources || []) { const t = cleanTitle(x.title || '').replace(/[.\s]+$/, ''); if (out.length < max && x.name && !seen.has(x.name) && ok(t)) add(x, `${x.name}: “${t}.”`) }
  return out;
}
/** For weather and travel stories: the next days' forecast for the place in the headline (Srinagar when it names none). */
export function outlook(s, data, now) {
  const t = cleanTitle(s.title);
  if (!/snow|\brain|weather|\bcold|freez|chillai|avalanche|landslide|flight|highway|mughal road|zoji-?la/i.test(t)) return '';
  const p = findPlace(t, false) || findPlace(lede(s)), W = (data && data.weather || []).find(w => p && w.place === p.name), today = istDate(now);
  const D = (W && W.days || []).filter(d => d.date > today).slice(0, 3);
  if (D.length < 2) return '';
  return `Next days in ${W.place}: ${D.map(d => `${WEEKDAYS[new Date(d.date + 'T00:00:00Z').getUTCDay()]} ${fmtT(d.min)} to ${fmtT(d.max)}${d.snow >= 0.5 ? `, snow ${Math.round(d.snow)} cm` : d.rain >= 1 ? `, rain ${Math.round(d.rain)} mm` : ''}`).join('; ')}. Forecast: Open-Meteo.`;
}

/** The opening of a news caption: what happened, told straight away, without repeating the headline on the video (owner, 25 Dec 2026). */
export function briefing(s, n = 60) {
  const T = cleanTitle(s.title), day = s.first ? WEEKDAYS[new Date(Date.parse(s.first) + IST).getUTCDay()] : '';
  const right = t => !(day && WEEKDAYS.some(w => w !== day && new RegExp('\\b' + w + '\\b').test(t)));
  const ledes = (s.sources || []).map(x => words(tidyLede(x.lede), n)).filter(t => t && right(t) && !clash(T, t) && !repeatsHeadline(t, T)).sort((a, b) => freshWords(b, T) - freshWords(a, T));
  // a summary that says what the event is (it shares the headline's main words) can stand alone
  // (one that starts in the middle, "The measures come as …" or "Several others …", needs the event told first)
  const alone = t => overlap(t, T) >= 0.4 && !/^(the (measures?|moves?|incident|decision|announcement|development|attack|accident|blast|project|scheme|order|two|three)\b|(several|some|many|both|other|another|all of|most)\b|(he|she|they|it|this|these|that|those|his|her|their|its|but|and|however|meanwhile)\b|asked\b|according)|formal announcement/i.test(t);
  const whole = ledes.find(t => alone(t) && !t.endsWith('…')) || ledes.find(alone);
  if (whole) return dot(whole);
  // else another outlet's wording of the event first, then the summary; the headline itself only when nobody worded it differently
  const alt = (s.sources || []).map(x => cleanTitle(x.title || '')).filter(t => t !== T && t.split(' ').length >= 6 && !/[?…]|\.\.\.|^(what|why|how|when|who|where|watch|explained|inside)\b/i.test(t) && right(t) && !clash(T, t) && overlap(t, T) >= 0.35).sort((a, b) => freshWords(b, T) - freshWords(a, T))[0];
  return dot(alt || T) + (ledes[0] ? ' ' + dot(ledes[0]) : '');
}
const dot = t => /[.!?…]["”’]?$/.test(t) ? t : t.replace(/[\s,;:]+$/, '') + '.';
/** False when all we have is the headline: such a story makes a caption with nothing in it, so others go first. */
export const hasBriefing = s => briefing(s) !== dot(cleanTitle(s.title));

/** Every caption passes through here (owner, 30 Dec 2026): no emojis and no Grievance Officer line, whatever the text or the headline brought. */
const EMOJI = '(?:(?![©®™])[\\p{Extended_Pictographic}\\u{2600}-\\u{27BF}\\u{1F1E6}-\\u{1F1FF}\\u{1F3FB}-\\u{1F3FF}][\\u{FE0F}\\u{200D}\\u{20E3}]*)';
export const plain = s => String(s || '').replace(/^.*Suhaib, Grievance Officer.*(\n+|$)/gm, '')
  .replace(new RegExp(`^${EMOJI}+[ \\t]*`, 'gmu'), '').replace(new RegExp(`[ \\t]*${EMOJI}+`, 'gu'), '').trim();

export function caption(item, config, data = null, now = Date.now()) {
  const bio = 'Follow ' + (config.handle ? '@' + config.handle.replace(/^@/, '') : 'ChinarNet') + ' for J&K news, weather and JKSSB/JKPSC updates. The ChinarNet website and app are launching soon.';
  const r = seeded('cap' + item.date + item.type + (item.key || ''));
  const pickOne = a => a[Math.floor(r() * a.length)];
  const credit = (item.video ? `\n\n🎥 ${item.video.credit}` : '') + (item.photo ? `\n\n📷 ${item.photo.credit}` : '');
  let c = '';
  if (item.type === 'news_reel') {
    const s = item.story, n = (s.sources || []).length, wide = !!s.scope;
    const T = cleanTitle(s.title), send = s.sensitive || SAD.test(s.title + ' ' + lede(s)) ? '' : !wide && /flight|airport|highway|\broads?\b|tunnel|train|railway|zojila|helicopter/i.test(T) ? pickOne(['Send this to someone planning a journey 🚗', 'Share this with anyone planning to travel 🚗'])
      : !wide && /snow|cold|rain|weather|freez/i.test(T) ? 'Send this to family and friends back home ❄️' : pickOne(['Save this for current affairs revision 📌', 'Share this with someone preparing for JKSSB or JKPSC 📌']);
    // the date and what happened, then in short paragraphs: what other outlets add, the background, what comes next
    const lead = briefing(s), d = istDate(s.first || now);
    const about = [`${niceDate(d)} ${d.slice(0, 4)} | ${lead}`, moreDetails(s, lead, wide ? 3 : 2).join('\n\n'), background(s.title, wide), wide ? '' : outlook(s, data, now), wide ? '' : aheadFor(s, data, now)].filter(Boolean);
    while (about.length > 1 && about.join('\n\n').length > 1350) about.pop();
    c = `${about.join('\n\n')}\n\n${send ? send + '\n\n' : ''}${s.label === 'reported' ? `Reported by ${sourcesLine(s)}, not yet confirmed by others.` : `Source: ${sourcesLine(s)}.`}${s.label === 'official' ? ' Official.' : n > 1 ? ` Checked against ${n} reports.` : ''}${credit}${wide ? '\n\n🛰️ Satellite picture: NASA' : ''}\n\n${wide ? bio.replace('J&K news, weather and', 'Kashmir first, then the big stories from India and the world, plus') : bio}`;
  } else if (item.type === 'district_reel') {
    const d = item.district, t = v => (v < 0 ? '−' : '') + Math.abs(Math.round(v * 10) / 10) + '°C';
    const towns = (item.townPins || []).filter(p => p.min != null).map(p => `${p.name} ${t(p.min)} to ${t(p.max)}`).join(', ');
    const list = d.stories.map((s, i) => { const l = summary(s), b = l && !repeatsHeadline(l, s.title) ? '\n' + words(l, 45) : '';
      return `${i + 1}. ${cleanTitle(s.title)}${b}\n(${s.label === 'official' ? 'Official' : sourcesLine(s)})` }).join('\n\n');
    const tag = '#' + d.name.replace(/\W/g, '');
    c = `📍 ${d.name} district today · ${niceDate(item.date)}\n\n${list}\n\n🌡️ ${d.eve ? 'Tonight and tomorrow' : 'Today'} in ${d.name}: ${t(d.min)} to ${t(d.max)}${d.snow >= 0.5 ? `, snow ${d.snow} cm` : ''}.${towns ? ` ${towns}.` : ''} Forecast: Open-Meteo.\n\nEvery district of the valley gets its turn. ${tag} ${tag}District\n\n${bio}`;
  } else if (item.type === 'imd_reel') {
    const m = item.imd || {}, deg = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '°C';
    const lows = (m.stations || []).slice(0, 8).map(s => `${s.name} ${deg(s.min)}${s.minD != null ? ` (${s.minD > 0 ? '+' : s.minD < 0 ? '−' : '±'}${Math.abs(s.minD).toFixed(1)} vs normal)` : ''}`).join('\n');
    c = `📊 J&K weather in numbers · ${m.date ? niceDate(m.date) : ''}\n\n${m.title}\n\nLast night's lowest temperatures:\n${lows}\n\n${m.body}\n\nSource: India Meteorological Department, Meteorological Centre Srinagar (daily bulletin of ${m.date ? niceDate(m.date) : 'today'}).\n\n${bio}`;
  } else if (item.type === 'morning_brief' || item.type === 'brief_reel') {
    const b = item.brief, m = b.imd;
    const wx = b.rows.slice(0, 6).map(r => `${r.left}: ${r.right}, ${r.mid.toLowerCase()}`).join('\n');
    const imd = m && m.days ? '\n\nIMD forecast, explained:\n' + m.days.map((d, i) => ({ d, k: m.kashmir[i], j: m.jammu[i] })).filter(x => x.d >= b.date).slice(0, 4)
      .map(x => `${shortDay(x.d)}: Kashmir ${IMD_WORDS[x.k].toLowerCase()}, Jammu ${IMD_WORDS[x.j].toLowerCase()}`).join('\n') : '';
    c = `☀️ Morning brief · J&K · ${niceDate(b.date)}\n\nToday's weather (lowest / highest):\n${wx}${imd}${b.top.length ? '\n\nIn the news:\n' + b.top.map((t, i) => `${i + 1}. ${t}`).join('\n') : ''}${b.jobs.length ? '\n\nExams & jobs:\n' + b.jobs.map(j => `• ${j.org} ${j.label}: ${j.text}`).join('\n') : ''}\n\nSources: Open-Meteo forecast${m ? ', IMD Meteorological Centre Srinagar' : ''}, official notices and news reports.\n\n${bio}`;
  } else if (item.type === 'jobs_card') {
    c = `📝 Exams & jobs · ${niceDate(item.date)}\n\n${item.jobs.slice(0, 5).map(j => `• ${j.org} ${j.label} (${shortDay(j.date)}): ${j.text}`).join('\n')}\n\nFull notices on each organisation's official website.\n\nSave this and share it with someone preparing 📌\n\n${bio}`;
  } else if (item.type === 'aspirant_reel') {
    const b = item.board, sites = [...new Set(b.rows.map(r => ORGS[r.org]).filter(Boolean))];
    c = `${niceDate(item.date)} ${item.date.slice(0, 4)} | ${b.title}\n\n${b.rows.map(r => `• ${r.chip.charAt(0) + r.chip.slice(1).toLowerCase()}: ${r.title} (${r.note})`).join('\n')}\n\nEach notice gives the posts, eligibility, fee and last date. Read it in full${sites.length ? ' on ' + sites.join(' or ') : ' on the official website'} before you apply.\n\nSend this to someone preparing in J&K.\n\n${bio}`;
  } else if (item.type === 'explained_reel') {
    const s = item.story;
    c = `${niceDate(item.date)} ${item.date.slice(0, 4)} | ${item.topic.head}\n\nIn the news on ${niceDate(istDate(s.first))}: ${dot(cleanTitle(s.title))}\n\n${item.topic.facts.map(([h, t], i) => `${i + 1}. ${h}: ${t}`).join('\n')}\n\nSave this for current affairs revision.\n\nNews source: ${sourcesLine(s)}.\n\n${bio}`;
  } else if (item.type === 'ready_reel') {
    c = item.ready.caption;
  } else if (item.type === 'track_reel') {
    c = trackCaption(item.track, item, bio);
  } else if (item.type === 'intro_reel') {
    c = ['🍁 This is ChinarNet: Kashmir, in every season',
      'Free J&K news, weather and exam updates for JKSSB and JKPSC aspirants, all year round, in one place.',
      ...(item.facts && item.facts.stats && item.facts.stats.fetched ? [`🔎 How we check: in one update we read ${item.facts.stats.fetched} reports from ${item.facts.stats.sources} sources, removed ${item.facts.stats.duplicates} duplicates, dropped ${item.facts.stats.lowQuality} weak items and held back ${item.facts.stats.held} for more checks. ${item.facts.stats.stories} stories were left, each matched against the other reports. This runs every 30 minutes.`] : []),
      '🌸 Spring (Sonth): JKSSB and JKPSC exam alerts, the day they are out\n☀️ Summer (Grishm): J&K current affairs every day, ready for revision\n🍂 Autumn (Harud): J&K news, checked against many reports\n❄️ Winter (Wandeh): live weather, snow and road updates',
      bio, '#ChinarNet #Kashmir #KashmirSeasons'].join('\n\n');
  } else if (item.type === 'roads_card') {
    c = `🚗 J&K highway status · ${niceDate(item.date)}\n\n${item.roads.map(r => `• ${r.left}: ${r.status.toLowerCase()} (${r.note})`).join('\n')}\n\nThis is from the latest news reports, not live traffic. Always check with the J&K Traffic Police before you travel.\n\n${bio}`;
  } else if (item.type === 'startup_card') {
    c = `🚀 Startups & jobs in J&K · ${niceDate(item.date)}\n\n${item.stories.map(s => `• ${cleanTitle(s.title)}${words(summary(s), 60) && summary(s) !== s.title ? '\n  ' + words(summary(s), 60) : ''}\n  (${(s.sources || []).map(x => x.name).slice(0, 2).join(', ') || 'official release'})`).join('\n\n')}\n\n${bio}`;
  } else if (item.type === 'tomorrow_card') {
    const f = item.fc;
    c = `🌙 Tomorrow's weather in J&K · ${niceDate(f.date)}\n\n${f.rows.map(r => `${r.left}: ${r.right}, ${r.mid.toLowerCase()}`).join('\n')}\n\nLowest / highest temperature. Forecast: Open-Meteo.\n\n${bio}`;
  } else if (item.type === 'explainer_reel') {
    c = ['🏠 Why old Kashmiri houses stood through earthquakes',
      'The Kashmir valley is in Seismic Zone V, the highest. Long before building codes, Kashmiri builders had their own answer.',
      '🪵 Dhajji dewari ("patchwork quilt wall")\nA timber frame of posts, rails and diagonal braces, filled with small panels of brick or stone in mud mortar, then plastered. It is light, it bends without breaking, and a small panel can crack without bringing the wall down.',
      '🧱 Taq\nThick brick walls with flat timber runners laid inside them at plinth, sill, lintel and floor level, notched together at the corners. They tie the walls together like belts.',
      '📍 After the 2005 Kashmir earthquake, engineers found many dhajji and taq houses standing next to collapsed brick and concrete buildings.',
      '🏗️ The same idea in a new house\n• Concrete bands at plinth, sill, lintel and roof level, like taq runners\n• Steel bars at the corners and beside doors and windows, like dhajji posts\n• A light roof, tied down to the walls\nIndia\'s building codes IS 4326 and IS 13828 explain how. Every house needs its own design by a qualified engineer.',
      'The shake test in the video is an illustration of typical behaviour, not an engineering test.',
      bio, '#DhajjiDewari #EarthquakeSafety #KashmirArchitecture'].join('\n\n');
  } else if (item.type === 'agromet_reel') {
    const A = item.agro || {}, day = s => +String(s).slice(8, 10);
    c = `🌾 Farm advisory for J&K · ${day(A.from)}–${shortDay(A.to)}\n\nWhat this week's weather means for your fields, orchards and animals, from the latest agromet bulletin of IMD and SKUAST.\n\n${(A.caption || []).join('\n\n')}\n\nSource: ${A.source}, Agromet Advisory Bulletin No. ${A.no}, ${niceDate(A.issued)}. For advice on your own farm, ask your nearest Krishi Vigyan Kendra.\n\n${bio}`;
  } else if (item.type === 'region_reel') {
    const w = item.weather, dg = v => { v = Math.round(v); return (v < 0 ? '−' : '') + Math.abs(v) + '°' }, wd = d => WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3);
    const dl = `3-day forecast, lowest / highest (${w.districts[0].days.map(d => wd(d.date)).join(', ')}):\n${w.districts.map(d => `${d.name}: ${d.days.map(x => `${dg(x.min)}/${dg(x.max)}${x.snow >= 0.5 ? `, snow ${x.snow} cm` : x.rain >= 1 ? `, rain ${x.rain} mm` : ''}`).join(' · ')}`).join('\n')}`;
    const tag = '#' + w.name.replace(/\W/g, '');
    c = `🌦️ ${w.title}\n\n${w.body}\n\n${dl}\n\nForecast: Open-Meteo. Every region of J&K and Ladakh gets its own forecast. ${tag}Weather\n\n${bio}`;
  } else if (item.type === 'alert_reel') {
    // a weather alert from the website: the alert in full, the rest of the forecast, the district panel's figures
    const w = item.weather, dg = v => { v = Math.round(v); return (v < 0 ? '−' : '') + Math.abs(v) + '°' }, wd = d => WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3);
    const dl = (w.districts || []).length ? `District forecast, lowest / highest (${w.districts[0].days.map(d => wd(d.date)).join(', ')}):\n${w.districts.map(d => `${d.name}: ${d.days.map(x => `${dg(x.min)}/${dg(x.max)}${x.snow >= 0.5 ? `, snow ${x.snow} cm` : x.rain >= 1 ? `, rain ${x.rain} mm` : ''}`).join(' · ')}`).join('\n')}\n\n` : '';
    const rest = trimRepeats(w.body.slice(w.alert.length).trim(), w.alert);
    c = `⚠️ Weather alert: ${w.title}\n\n${w.alert}${rest ? '\n\n' + rest : ''}\n\n${aheadText(w.ahead)}${dl}Forecast: Open-Meteo.${w.snowDate ? ` Snow cover from NASA satellite imagery (${niceDate(w.snowDate)}).` : ''}\n\n${bio}`;
  } else if (item.type === 'weather_reel') {
    const w = item.weather, dg = v => { v = Math.round(v); return (v < 0 ? '−' : '') + Math.abs(v) + '°' }, wd = d => WEEKDAYS[new Date(d + 'T00:00:00Z').getUTCDay()].slice(0, 3);
    const dl = (w.districts || []).length ? `District forecast, lowest / highest (${w.districts[0].days.map(d => wd(d.date)).join(', ')}):\n${w.districts.map(d => `${d.name}: ${d.days.map(x => `${dg(x.min)}/${dg(x.max)}${x.snow >= 0.5 ? `, snow ${x.snow} cm` : x.rain >= 1 ? `, rain ${x.rain} mm` : ''}`).join(' · ')}`).join('\n')}\n\n` : '';
    c =`${w.intro === 'SNOW' ? '❄️' : w.intro === 'COLD' ? '🥶' : w.intro === 'TONIGHT' ? '🌙' : w.intro === 'COMING UP' ? '🌨️' : w.intro === 'NOW' ? '🌡️' : '🌤️'} ${w.title}\n\n${w.body}\n\n${aheadText(w.ahead)}${dl}${w.now ? 'Live readings and forecast' : 'Forecast'}: Open-Meteo.${w.snowDate ? ` Snow cover from NASA satellite imagery (${niceDate(w.snowDate)}).` : ''}\n\n${bio}`;
  } else if (item.type === 'ca_carousel' || item.type === 'weekly_roundup') {
    const weekly = item.type === 'weekly_roundup';
    const list = weekly ? item.week.map(x => cleanTitle(x.t)) : item.stories.map(s => cleanTitle(s.title));
    c = `${weekly ? 'This week in J&K' : 'J&K current affairs · ' + niceDate(item.date)} 📚\n\n${list.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nSave this for revision. Swipe for details.${photoCredits(item)}\n\n${bio}`;
  } else if (item.type === 'idea_card' || item.type === 'idea_reel') {
    // a startup idea, explained in full: no questions to the reader
    const i = item.startup;
    c = [`💡 Startup idea for Kashmir: ${i.name}`, i.pitch,
      `🧭 What it is\n${i.what}`,
      `🛒 Who buys\n${i.who.map(w => '• ' + w).join('\n')}`,
      `🪜 How to start\n${i.steps.map((s, n) => `${n + 1}. ${s}`).join('\n')}`,
      `🧰 What you need\n${i.need.map(w => '• ' + w).join('\n')}\nRough starting budget: ${(BUDGET[i.budget] || 'varies').replace(/^\w+: /, '')}.`,
      `💰 How it earns\n${i.earn}`,
      `🤝 Help available\n${i.help.map(w => '• ' + w).join('\n')}`,
      `⚠️ Watch out\n${i.watch.map(w => '• ' + w).join('\n')}`,
      'Budgets are rough starting ranges. Scheme terms change: confirm the latest with the office named before you apply.', bio].join('\n\n');
  } else if (item.type === 'exam_alert') {
    const e = item.exam, site = e.site || ORGS[e.org] || 'the official website';
    c = e.kind === 'new'
      ? `📢 ${e.full || e.org} · ${e.label}\n\n${clean(e.title)}\n\nDated ${niceDate(e.date)}.${e.last ? ` Last date: ${niceDate(e.last)}.` : ''} Read the full notice for posts, eligibility, fee and how to apply on ${site}.\n\n${bio}`
      : `🚨 ${e.org} · ${e.label || e.kind}\n\n${clean(e.title)}\n\nDated ${niceDate(e.date)}. Official notice on ${site}.\n\n${bio}`;
  }
  // a caption over Instagram's limit would stop the post: the district list, which the video shows too, goes first
  if ((item.type === 'weather_reel' || item.type === 'alert_reel') && c.length > 2050) c = c.replace(/District forecast, lowest[\s\S]*?\n\n/, '');
  // Instagram takes at most 5 hashtags a post, those in the text included: the story's own place first, then the usual ones
  const has = (c.match(/#[A-Za-z]\w*/g) || []).map(t => t.toLowerCase());
  const wide = item.type === 'news_reel' && item.story.scope;
  const place = item.type === 'news_reel' && (wide ? item.story.at : findPlace(cleanTitle(item.story.title), false));
  if (wide) config = { ...config, hashtags: [wide === 'india' ? '#IndiaNews' : wide === 'subcontinent' ? '#SouthAsia' : '#WorldNews', '#CurrentAffairs', '#JKSSB', '#KashmirNews'] };
  const tags = [...(place ? ['#' + place.name.replace(/\W/g, '')] : []), ...(config.hashtags || [])]
    .filter((t, i, a) => !has.includes(t.toLowerCase()) && a.findIndex(x => x.toLowerCase() === t.toLowerCase()) === i).slice(0, Math.max(0, 5 - has.length)).join(' ');
  return plain(c + (tags ? '\n\n' + tags : '')).slice(0, 2150);
}
/** YouTube is searched: the title says where the news is from when the headline does not, and the tags fit the story. */
export function ytMeta(item, title) {
  const t = cleanTitle(title), S = item.story || {};
  if (S.scope) return { title: t.length > 80 ? t : `${t} | ${S.scope === 'india' ? 'India News' : S.scope === 'subcontinent' ? 'South Asia News' : 'World News'}`,
    tags: [...new Set([S.at.name, S.at.name + ' news', S.scope === 'india' ? 'India news' : 'world news', 'current affairs', 'JKSSB current affairs', 'JKPSC', 'Kashmir news'])] };
  const place = findPlace(t, false);
  const named = /kashmir|jammu|j&k|ladakh|srinagar/i.test(t), full = named || t.length > 90 ? t : `${t} | ${/kargil|\bleh\b|drass|zanskar|nubra/i.test(t) ? 'Ladakh' : 'J&K News'}`;
  const kind = item.type === 'aspirant_reel' ? ['JKSSB', 'JKPSC', 'JKSSB new posts', 'JK jobs', 'J&K government jobs'] : item.type === 'explained_reel' ? ['Kashmir explained', 'JKSSB current affairs', 'JKPSC', 'J&K general knowledge'] : /snow|cold|rain|weather|°/i.test(t) || /weather|alert_|region|imd/.test(item.type) ? ['Kashmir weather', 'Kashmir snowfall', 'weather forecast'] : /highway|tunnel|road|flight|train/i.test(t) ? ['Srinagar Jammu highway', 'Kashmir travel'] : ['JKSSB current affairs', 'JKPSC', 'current affairs'];
  return { title: full, tags: [...new Set([...(place ? [place.name, place.name + ' news'] : []), 'Kashmir news', 'Jammu Kashmir', 'J&K news', ...kind])] };
}

/* ---------- checks before posting: any problem found holds the post back ---------- */
export function check(item, caption, state = {}, now = Date.now()) {
  const out = [], sp = spec(item) || {};
  const texts = [];   // every piece of text that appears on the slides or video
  if (sp.title) texts.push(sp.title); if (sp.body) texts.push(sp.body);
  for (const s of sp.slides || []) for (const k of ['title', 'body', 'sub', 'meta']) if (s[k]) texts.push(String(s[k]));
  for (const s of sp.slides || []) for (const r of s.rows || []) for (const k of ['left', 'mid', 'note', 'right']) if (r[k]) texts.push(String(r[k]));
  for (const s of sp.slides || []) if (s.k === 'list' && !(s.rows || []).length) out.push(`slide "${s.title}" has nothing in it`);
  if ((item.type === 'idea_card' || item.type === 'idea_reel') && !(item.startup && /How to start/.test(caption))) out.push('startup idea post does not explain the idea');
  if ((item.type === 'idea_card' || item.type === 'idea_reel') && /\?\s*$|\?\n|would (you|it|this) work|could this work/i.test(caption.replace(/#\S+/g, ''))) out.push('startup idea post asks the reader a question');
  const all = texts.concat(caption);
  // our own links, and "link in bio", are never posted
  if (/knyqht|github|link in bio|https?:\/\/|www\./i.test(caption)) out.push('caption has a link or "link in bio"');
  if (plain(caption) !== caption.trim()) out.push('caption has an emoji or the Grievance Officer line');
  for (const t of all) {
    if (/&(amp|quot|apos|nbsp|lt|gt|#\d+|#x[0-9a-f]+);/i.test(t)) out.push(`leftover code in text: "${t.slice(0, 80)}"`);
    if (/�|â€|Ã[\u0080-¿]/.test(t)) out.push(`broken characters in text: "${t.slice(0, 80)}"`);
  }
  const titles = sp.slides ? sp.slides.filter(s => s.k === 'story').map(s => s.title) : sp.title ? [sp.title] : [];
  for (const t of titles) {   // headlines only: summaries are cut to length and may stop inside a quote
    if ((t.match(/["“”]/g) || []).length % 2) out.push(`unpaired quote mark: "${t}"`);
    if ((t.match(/\(/g) || []).length !== (t.match(/\)/g) || []).length) out.push(`unpaired bracket: "${t}"`);
  }
  for (const t of titles) if (t.replace(/[^a-z]/gi, '').length < 15) out.push(`headline too short: "${t}"`);
  // a summary that only repeats its headline
  if (sp.title && sp.body && repeatsHeadline(sp.body, sp.title)) out.push('the summary repeats the headline');
  for (const s of sp.slides || []) if (s.k === 'story' && s.body && repeatsHeadline(s.body, s.title)) out.push(`slide ${s.no}: summary repeats the headline`);
  // the same story twice in one carousel
  for (let i = 0; i < titles.length; i++) for (let j = i + 1; j < titles.length; j++)
    if (overlap(titles[i], titles[j]) >= 0.6) out.push(`stories ${i + 1} and ${j + 1} look like the same news`);
  if ((item.type === 'ca_carousel' || item.type === 'weekly_roundup') && titles.length < 3) out.push('fewer than 3 stories');
  // district reel: at least 2 stories, each really about the district, none posted already in the last 3 days
  if (item.type === 'district_reel') {
    const d = item.district || {}, S = d.stories || [];
    if (S.length < 2) out.push('district reel has fewer than 2 stories');
    for (const s of S) if (!storyDistricts(s).includes(d.name)) out.push(`story is not about ${d.name}: "${s.title}"`);
    for (const s of S) for (const p of state.posts || []) if (p.status === 'published' && now - Date.parse(p.time) < 3 * 864e5 && p.title && p.type === 'news_reel' && overlap(cleanTitle(p.title), cleanTitle(s.title)) >= 0.8) { out.push(`already posted: "${p.title}"`); break }
    if (!(d.min > -45 && d.min < 50)) out.push(`odd temperature for ${d.name}: ${d.min}`);
  }
  // IMD data reel: needs today's bulletin, enough stations, believable numbers
  if (item.type === 'imd_reel') {
    const m = item.imd || {};
    if (m.problem) out.push(m.problem);
    else {
      if ((m.stations || []).length < 4) out.push('fewer than 4 IMD stations read');
      if (m.date !== istDate(now)) out.push(`IMD bulletin is not today's (${m.date})`);
      for (const s of m.stations || []) if (s.min < -35 || s.min > 35 || (s.minN != null && Math.abs(s.min - s.minN) > 15)) out.push(`odd IMD reading: ${s.name} ${s.min}°C`);
    }
  }
  // aspirant reel: fresh notices with real words in them; explained reel: the news behind it must still be new
  if (item.type === 'aspirant_reel') for (const r of item.board.rows) {
    if (r.date < istDate(now - 4 * 864e5)) out.push(`notice is old: "${r.title}"`);
    if (r.title.split(' ').length < 2) out.push(`notice says too little: "${r.title}"`);
    if (r.last && r.last < istDate(now)) out.push(`last date has passed: "${r.title}"`);
  }
  if (item.type === 'explained_reel' && now - Date.parse(item.story.first) > 72 * 3600e3) out.push('the news behind this explainer is more than 3 days old');
  // forecast map reel: the tracker's figures must be there, fresh and possible, and the spell still ahead
  if (item.type === 'track_reel') {
    const T = item.track;
    if (!T) out.push('no disturbance likely to reach Kashmir in the tracker');
    else {
      if (now - T.at > 15 * 3600e3) out.push('the tracker is more than 15 hours old');
      if (!(T.from > now)) out.push('the wet spell has already begun');
      if ([T.chance, ...T.places.flatMap(p => [p.p1, p.p10])].some(v => !(v >= 0 && v <= 100))) out.push('a chance is not between 0 and 100');
    }
  }
  // farm advisory reel: needs the bulletin, and a forecast that has not run out
  if (item.type === 'agromet_reel') {
    const A = item.agro || {};
    if (!A.no || !(A.districts || []).length || !A.scenes) out.push('no agromet advisory data (social/agromet.json)');
    else {
      if (A.to < istDate(now)) out.push(`agromet advisory is out of date (for ${A.from} to ${A.to})`);
      if (A.issued < istDate(now - 4 * 864e5)) out.push(`agromet bulletin is more than 4 days old (${A.issued})`);
    }
  }
  // a place label or photo must match a place the headline names
  for (const s of sp.slides || []) if (s.placeName && !new RegExp('\\b' + s.placeName + '\\b', 'i').test(s.title)) out.push(`slide ${s.no}: tagged ${s.placeName}, which the headline does not name`);
  const storyText = item.story ? sp.title + ' ' + lede(item.story) : '';
  if (item.type === 'news_reel' && item.photo && !item.photo.topic && sp.place && !new RegExp('\\b' + sp.place.name + '\\b', 'i').test(storyText)) out.push(`photo of ${sp.place.name}, which the story does not name`);
  // a topic photo or stock video must fit what the story is about
  // (m.topic is the topic's pattern, saved when the photo or video was chosen)
  const fits = (m, text) => (findTopic(text) || {}).re?.source === m.topic;
  if (item.type === 'news_reel') for (const m of [item.photo, item.video]) if (m && m.topic && !fits(m, storyText)) out.push(`${m === item.video ? 'video' : 'photo'} (${m.tag || m.query}) does not fit the story`);
  for (const s of sp.slides || []) if (s.photo && s.photo.topic && !fits(s.photo, s.title)) out.push(`slide ${s.no}: photo (${s.photo.tag}) does not fit the headline`);
  if (item.type === 'news_reel' && item.story && TRIVIAL.test(item.story.title)) out.push('story is too minor for a reel (ceremony, gift, greeting)');
  if (item.video && !caption.includes(String(item.video.credit || '').replace(/^Video: /, '').split(' on Pixabay')[0])) out.push('the video is missing its credit in the caption');
  // photo credits (the licences require them)
  const photos = [item.photo, ...(item.photos || [])].filter(Boolean);
  for (const p of photos) { const who = String(p.credit || '').replace(/^Photo: /, '').split(',')[0].trim(); if (!who || !caption.includes(who)) out.push('a photo is missing its credit in the caption') }
  // caption size: Instagram allows 2,200 characters and 5 hashtags
  if (caption.length >= 2150) out.push('caption was cut short');
  if ((caption.match(/#\w/g) || []).length > 5) out.push('more than 5 hashtags');
  // weather numbers that cannot be right
  for (const p of (item.weather && item.weather.pins) || []) if (!(p.min > -45 && p.min < 50)) out.push(`odd temperature for ${p.name}: ${p.min}`);
  // a news story already posted in the last 7 days under a near-identical headline
  if (item.type === 'news_reel' && !item.again) for (const p of state.posts || []) {   // a repost the owner asked for (request.json "again") is allowed
    if ((p.status !== 'published' && !(item.ytOnly && p.youtube && p.youtube.id)) || now - Date.parse(p.time) > 7 * 864e5 || !p.title) continue;
    if (overlap(cleanTitle(p.title), sp.title) >= 0.8) { out.push(`already posted: "${p.title}"`); break }
  }
  return [...new Set(out)];
}

/* ---------- freely licensed photos (Wikimedia Commons), only with a licence that allows reuse ---------- */
const OK_LICENCE = /^(cc0|public domain|pd|cc by(-sa)? \d(\.\d)?)/i;
// one photo the owner chose (social/request.json "photo": its Commons file name), with its licence checked and its credit
export async function commonsFile(file, topic = null, fetchFn = fetch, ua = 'ChinarNet-social/1.0 (https://github.com/knyqht/chinarnet)') {
  const name = 'File:' + String(file).replace(/^File:/i, '');
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600&titles=' + encodeURIComponent(name);
  const r = await fetchFn(u, { headers: { 'User-Agent': ua, 'Api-User-Agent': ua } });
  if (!r.ok) throw new Error('Commons ' + r.status);
  const p = Object.values(((await r.json()).query || {}).pages || {})[0] || {}, ii = (p.imageinfo || [])[0];
  if (!ii) throw new Error('no such file on Commons: ' + name);
  const m = ii.extmetadata || {}, lic = (m.LicenseShortName && m.LicenseShortName.value) || '';
  if (!OK_LICENCE.test(lic) || /\b(nc|nd)\b/i.test(lic)) throw new Error('licence does not allow reuse: ' + lic);
  const artist = clean(String((m.Artist && m.Artist.value) || '').replace(/<[^>]+>/g, ' ').replace(/\([^)]*\)/g, '')).split(' ').slice(0, 4).join(' ') || 'Wikimedia Commons';
  const licShort = lic.replace(/^Creative Commons\s*/i, 'CC ').replace(/^Public domain$/i, 'public domain');
  return { url: ii.thumburl || ii.url, page: ii.descriptionurl, title: p.title, tag: topic ? topic.tag : '', topic: topic ? topic.re.source : undefined,
    credit: `Photo: ${artist}, ${licShort}, via Wikimedia Commons`, short: `© ${artist} · ${licShort}` };
}
// placeName: a place from PLACES; with topic (a TOPICS entry) the photo is of that topic instead
export async function commonsPhoto(placeName, seed = '', fetchFn = fetch, ua = 'ChinarNet-social/1.0 (https://github.com/knyqht/chinarnet)', topic = null) {
  const term = topic ? topic.commons : placeName;
  const nameRe = topic ? topic.must : new RegExp('\\b' + placeName + '\\b', 'i');
  // Quality images first (reviewed by Commons for sharpness and composition), then only very large photos
  for (const [qi, q] of [`${term} incategory:Quality_images`, `${term} incategory:Featured_pictures_on_Wikimedia_Commons`, `${term}${topic ? '' : ' landscape'} filetype:bitmap`].entries()) {
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30' +
      `&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600`;
    const r = await fetchFn(u, { headers: { 'User-Agent': ua, 'Api-User-Agent': ua } });
    if (!r.ok) continue;
    const ok = [];
    for (const p of Object.values(((await r.json()).query || {}).pages || {}).sort((a, b) => a.index - b.index)) {
      const ii = (p.imageinfo || [])[0]; if (!ii) continue;
      const m = ii.extmetadata || {}, lic = (m.LicenseShortName && m.LicenseShortName.value) || '';
      if (!OK_LICENCE.test(lic) || /\b(nc|nd)\b/i.test(lic)) continue;
      if (ii.mime !== 'image/jpeg' || ii.width < (qi < 2 ? 1600 : 2400) || ii.height < 1000 || ii.width / ii.height > 2.2) continue;
      if (!nameRe.test(p.title) || /map|logo|flag|diagram|chart|coat of arms|seal|portrait|people|painting|lithograph|engraving|sketch|drawing|recollections|\(1[0-8][0-9]{2}\)|abandoned|tomb|grave|mosque|temple|shrine|church|gurdwara|monastery|gompa|stupa|statue|prayer|idol|army|police|protest/i.test(p.title)) continue;
      // must really be the J&K / Ladakh place, not another "Samba" (a flower in Canada) or "Kargil" elsewhere:
      // the title, description or Commons categories have to say Jammu, Kashmir or Ladakh
      const where = [p.title, m.ImageDescription && m.ImageDescription.value, m.Categories && m.Categories.value, m.ObjectName && m.ObjectName.value].join(' ').replace(/<[^>]+>/g, ' ');
      if (!/jammu|kashmir|ladakh|\bJ&K\b/i.test(where)) continue;
      // places that share a name with somewhere else nearby, and photos of people
      if (!topic && new RegExp(`\\w+\\s*[–-]\\s*${placeName}\\b|\\b${placeName}\\s*[–-]\\s*\\w+`, 'i').test(p.title)) continue;   // "Sonamarg–Kargil Road" is not Kargil
      if ((placeName === 'Doda' && /zanskar|padum/i.test(where)) || /monks?|\bm[ae]n\b|wom[ae]n|boys?|girls?|child|children|students?|players?|playing|dancers?|dancing|festival|crowd|portrait|selfie|wedding/i.test(p.title)) continue;
      // just the photographer's name: drop "Original:", "Derivative work by …", "own work", links and notes in brackets
      const artist = clean(String((m.Artist && m.Artist.value) || '').replace(/<[^>]+>/g, ' ').replace(/\b(original|photo(graph)?|author|by)\s*:\s*/gi, '')
        .replace(/\s*(derivative work|own work|edited by|cropped by|\(talk\)|uploaded by).*$/i, '').replace(/\([^)]*\)/g, '').replace(/[,;:.\-\s]+$/, '')).split(' ').slice(0, 4).join(' ') || 'Wikimedia Commons';
      const licShort = lic.replace(/^Creative Commons\s*/i, 'CC ').replace(/^Public domain$/i, 'public domain');
      ok.push({ url: ii.thumburl || ii.url, page: ii.descriptionurl, tag: topic ? topic.tag : placeName.toUpperCase(), topic: topic ? topic.re.source : undefined, credit: `Photo: ${artist}, ${licShort}, via Wikimedia Commons`, short: `© ${artist} · ${licShort}`, title: p.title });
    }
    if (ok.length) return ok[Math.floor(seeded('ph' + seed)() * ok.length)];
  }
  return null;
}
/* ---------- report ---------- */
export function report(state, now) {
  const P = (state.posts || []).filter(p => p.status === 'published').slice(-40).reverse();
  const D = (state.posts || []).filter(p => p.status === 'draft').slice(-10).reverse();
  const st = typeStats(state, now);
  const f = state.followers || [];
  const last = f[f.length - 1], weekAgo = f.find(x => x.d >= istDate(now - 7 * 864e5));
  const L = [];
  L.push('# ChinarNet on Instagram', '', `Updated ${istDate(now)}. Made automatically by scripts/social.mjs.`, '');
  L.push(`**Posting:** ${state.live ? 'ON' : 'OFF (drafts only)'}`);
  if (last) L.push(`**Followers:** ${last.n}${weekAgo ? ` (${last.n - weekAgo.n >= 0 ? '+' : ''}${last.n - weekAgo.n} in 7 days)` : ''}`);
  if (state.token && state.token.expiresAt) L.push(`**Instagram key valid until:** ${state.token.expiresAt.slice(0, 10)}${state.token.warning ? ' — ' + state.token.warning : ''}`);
  L.push('', '## What works best', '', 'Score = (reach + 4×(shares + saves) + 2×comments + likes) per 100 followers, counted 48 hours after posting. Until Instagram gives its figures, YouTube views + 10×(likes + comments) are used. Types that score under 40% of the average are posted half as often.', '', `Figures used now: ${st.signal === 'instagram' ? 'Instagram' : 'YouTube'}.${state.insights && state.insights.error ? ` Instagram gives no figures: ${state.insights.error}` : ''}`, '');
  const ks = Object.keys(st.types).sort((a, b) => st.types[b].mean - st.types[a].mean);
  if (ks.length) { L.push('| Post type | Posts | Average score |', '|---|---|---|'); ks.forEach(k => L.push(`| ${k.replace('_', ' ')} | ${st.types[k].n} | ${st.types[k].mean} |`)); L.push('', '| Time (India) | Posts | Average score |', '|---|---|---|'); Object.keys(st.hours).sort((a, b) => a - b).forEach(k => L.push(`| ${k}:00–${+k + 3}:00 | ${st.hours[k].n} | ${st.hours[k].mean} |`)) }
  else L.push('Not enough posts yet.');
  L.push('', '## Recent posts', '');
  if (P.length) {
    L.push('| Date | Time | Type | Reach | Views | Likes | Saves | Shares | Comments | Score | Link |', '|---|---|---|---|---|---|---|---|---|---|---|');
    P.forEach(p => { const m = p.metrics || {}; L.push(`| ${istDate(p.time)} | ${new Date(Date.parse(p.time) + IST).toISOString().slice(11, 16)} | ${p.type.replace('_', ' ')} | ${m.reach ?? ''} | ${m.views ?? ''} | ${m.likes ?? ''} | ${m.saved ?? ''} | ${m.shares ?? ''} | ${m.comments ?? ''} | ${scorePost(p) ?? ''} | ${p.permalink ? `[open](${p.permalink})` : p.mediaType === 'STORY' ? `story (${(p.story && p.story.ids || []).length} frames)` : ''} |`) });
  } else L.push('No posts yet.');
  const Y = (state.posts || []).filter(p => p.youtube && p.youtube.id).slice(-20).reverse();
  if (Y.length) { L.push('', '## YouTube Shorts', '', '| Date | Type | Status | Views | Likes | Comments | Link |', '|---|---|---|---|---|---|---|'); Y.forEach(p => { const y = p.youtube; L.push(`| ${istDate(p.time)} | ${p.type.replace('_', ' ')} | ${y.privacy || ''} | ${y.views ?? ''} | ${y.likes ?? ''} | ${y.comments ?? ''} | [open](${y.url}) |`) }) }
  const Hd = (state.posts || []).filter(p => p.status === 'held').slice(-10).reverse();   // caught by the checks before posting
  if (Hd.length) { L.push('', '## Held back by the checks (not posted)', ''); Hd.forEach(p => L.push(`- ${istDate(p.time)} ${new Date(Date.parse(p.time) + IST).toISOString().slice(11, 16)} · ${p.type.replace('_', ' ')}: ${(p.held || []).join('; ')}`)) }
  if (D.length) { L.push('', '## Recent drafts (not posted)', ''); D.forEach(p => L.push(`- ${istDate(p.time)} ${new Date(Date.parse(p.time) + IST).toISOString().slice(11, 16)} · ${p.type.replace('_', ' ')}${p.title ? ': ' + cleanTitle(p.title) : ''}`)) }
  if ((state.errors || []).length) { L.push('', '## Recent problems', ''); state.errors.slice(-5).reverse().forEach(e => L.push(`- ${e.time.slice(0, 16)}: ${e.msg}`)) }
  return L.join('\n') + '\n';
}

/* ---------- stock video (Pixabay, free Content Licence; credit given anyway) ---------- */
// A clip for a topic: at least 10 s, sharp enough to fill a 1080×1920 reel (portrait 1080+ wide, or landscape 1440+ tall
// so the centre crop is not blurry), tagged with at least one of the search words, people not asked for in the search words.
const STOCK_GENERIC = new Set(['mountain', 'mountains', 'road', 'snow', 'field', 'lines']);
export async function stockVideo(topic, seed = '', key, fetchFn = fetch) {
  if (!key || !topic || !topic.video) return null;
  const u = `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(topic.video)}&video_type=film&safesearch=true&order=popular&per_page=40`;
  const r = await fetchFn(u);
  if (!r.ok) throw new Error('pixabay ' + r.status);
  const words = topic.video.toLowerCase().split(' '), key1 = words.filter(w => !STOCK_GENERIC.has(w));
  const ok = [];
  for (const v of (await r.json()).hits || []) {
    if (v.duration < 10) continue;
    const tags = String(v.tags || '').toLowerCase();
    if (!(key1.length ? key1 : words).some(w => tags.includes(w.slice(0, 4)))) continue;   // must really show the topic
    if (/\b(person|people|man|woman|girl|boy|child|face|portrait|couple|crowd|selfie)\b/.test(tags)) continue;
    const f = ['medium', 'large'].map(k => (v.videos || {})[k]).find(f => f && f.url && (f.height > f.width ? f.width >= 1080 : f.height >= 1440));
    if (!f) continue;
    const who = clean(v.user || 'Pixabay').split(' ').slice(0, 4).join(' ');
    ok.push({ url: f.url, page: v.pageURL, id: v.id, query: topic.video, tag: topic.tag, topic: topic.re.source, credit: `Video: ${who} on Pixabay`, short: `Video · ${who} / Pixabay` });
  }
  return ok.length ? ok[Math.floor(seeded('vid' + seed)() * Math.min(ok.length, 6))] : null;
}

/* ---------- official IMD bulletins (Meteorological Centre Srinagar), read from their PDF text ---------- */
// The text comes from `pdftotext -layout`. Table rows can come out with a station's name and its numbers on different
// lines, so names and number rows are collected separately, in order, and paired up only when the counts match.
// The result is then checked against IMD's own written summary (state bulletin) before anything is posted.
const IMD_SKIP = /^(STATIONS|MAX|MIN|PREVIOUS|DIVISION|AWS|CMS|DEPTH|SNOW|NOTE|SUNSET|SUNRISE)$/;
const IMD_OUT = new Set(['MUZAFARABAD', 'MIRPUR']);   // usually "NA" in the bulletin
const num = s => (s === undefined || s === '-' || s === 'NA' || s === '' ? null : Number.isFinite(+s) ? +s : null);
const imdDate = s => { const m = String(s).match(/(\d{2})[-.](\d{2})[-.](\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null };
export const prettyStation = n => ({ SHOPAIN: 'Shopian', BHADERWAH: 'Bhaderwah', BHADARWAH: 'Bhaderwah', SONEMARG: 'Sonamarg', BADGAM: 'Budgam' }[n] || n.charAt(0) + n.slice(1).toLowerCase());
function imdBlock(lines, div) {
  const names = [], rows = [];
  for (const ln of lines) {
    const m = ln.match(/^\s*([A-Z]{4,})\b(.*)$/);
    const name = m && !IMD_SKIP.test(m[1]) ? m[1] : null;
    const rest = (name ? m[2] : ln).trim();
    const t = rest.split(/\s+/);
    const isRow = /^(-?\d+(\.\d+)?|NA)$/.test(t[0] || '') && t.length >= 4;
    if (name) names.push(name);
    if (isRow) rows.push(t);
  }
  if (!names.length || names.length !== rows.length) return null;
  return names.map((n, i) => { const t = rows[i]; return { name: prettyStation(n), raw: n, div, max: num(t[0]), maxN: num(t[1]), maxD: num(t[2]), min: num(t[3]), minN: num(t[4]), minD: num(t[5]) } })
    .filter(s => !IMD_OUT.has(s.raw) && s.min !== null);
}
export function parseImdDaily(text) {
  const L = String(text).split(/\r?\n/);
  const date = imdDate((L.find(l => /WEATHER PARAMETERS/i.test(l)) || ''));
  const iK = L.findIndex(l => /KASHMIR\s+DIVISION/i.test(l)), iJ = L.findIndex(l => /J\s*A\s*M\s*M\s*U\s+D\s*I\s*V/i.test(l)), iA = L.findIndex(l => /AWS\s*\/\s*OTHER/i.test(l));
  if (!date || iK < 0 || iJ < iK || iA < iJ) return null;
  const k = imdBlock(L.slice(iK + 1, iJ), 'Kashmir') || [], j = imdBlock(L.slice(iJ + 1, iA), 'Jammu') || [];
  return k.length >= 4 ? { date, stations: [...k, ...j] } : null;
}
const CATS = ['DRY', 'ISOL', 'SCT', 'FWS', 'WS'];
export function parseImdState(text) {
  const T = String(text), date = imdDate((T.match(/Dated:\s*[\d-]+/i) || [''])[0]);
  const low = {}, sent = s => clean(s).toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/\bj&k\b/g, 'J&K').replace(/\b(jammu|kashmir|ladakh|srinagar|january|february|march|april|may|june|july|august|september|october|november|december)\b/g, w => w[0].toUpperCase() + w.slice(1));
  const lm = T.replace(/\s+/g, ' ').match(/LOWEST MINIMUM TEMPERATURE WAS AT ([A-Z]+) \((-?[\d.]+)\) IN KASHMIR DIVISION AND AT ([A-Z]+) \((-?[\d.]+)\) IN JAMMU/i);
  if (lm) { low.Kashmir = { name: lm[1].toUpperCase(), v: +lm[2] }; low.Jammu = { name: lm[3].toUpperCase(), v: +lm[4] } }
  const f24 = (T.match(/FORECAST FOR NEXT 24 Hrs:\s*([\s\S]*?)(?:\n\s*\n|OUTLOOK)/i) || [])[1];
  const out = (T.match(/OUTLOOK FOR SUBSEQUENT 2 DAYS:\s*([\s\S]*?)\(FORECAST FROM/i) || [])[1];
  // 7-day spatial distribution: the 7 category words after each row label (the last 7 before the next label)
  let days = null, kashmir = null, jammu = null;
  const a0 = T.search(/\(FORECAST FROM/i), a = a0 < 0 ? -1 : T.indexOf('\n', a0), b = T.search(/SPATIAL DISTRIBUTION/i);
  if (a > 0 && b > a) {
    const sec = T.slice(a, b), dates = [...new Set(sec.match(/\d{2}-\d{2}-\d{4}/g) || [])].map(imdDate).filter(Boolean).sort().slice(-7);
    const iK = sec.search(/\n\s*KASHMIR\b/), iJ = sec.search(/\n\s*JAMMU\b/), iS = sec.search(/J&K SUB/i);
    const cats = s => (s.match(/\b(DRY|ISOL|SCT|FWS|WS)\b/g) || []).slice(-7);
    if (dates.length === 7 && dates[0] === date && iK > 0 && iJ > iK && iS > iJ) { const k = cats(sec.slice(iK, iJ)), j = cats(sec.slice(iJ, iS)); if (k.length === 7 && j.length === 7) { days = dates; kashmir = k; jammu = j } }
  }
  // warnings for the next days, in plain words
  const w = (T.match(/WEATHER WARNING\/IMPACT([\s\S]*?)No Warning/i) || [])[1] || '';
  const wk = w.split(/\bJAMMU\b/i)[0], wj = w.split(/\bJAMMU\b/i)[1] || '';
  const warn = (s, where) => [['DENSE FOG', 'dense fog'], ['COLD WAVE', 'cold wave'], ['COLD DAY', 'cold day'], ['HEAVY SNOW', 'heavy snow'], ['HEAVY RAIN', 'heavy rain'], ['THUNDER', 'thunderstorms'], ['AVALANCHE', 'avalanche risk'], ['GROUND FROST', 'ground frost']]
    .filter(([k]) => new RegExp(k, 'i').test(s.replace(/\s+/g, ' '))).map(([, v]) => `${where}: ${v}${/PLAINS/i.test(s) && v === 'dense fog' ? ' over the plains' : ''}`);
  return { date, low, forecast: f24 ? sent(f24) : '', outlook: out ? sent(out) : '', days, kashmir, jammu, warnings: [...warn(wk, 'Kashmir'), ...warn(wj, 'Jammu')] };
}
// Ready-to-draw summary, or { problem } when the table and IMD's written summary disagree
export function imdBrief(daily, st, today) {
  if (!daily || !st) return { problem: 'IMD bulletin could not be read' };
  if (daily.date !== today) return { problem: `IMD daily bulletin is dated ${daily.date}, not today` };
  for (const div of ['Kashmir', 'Jammu']) {
    const said = st.low[div]; if (!said) continue;
    const s = daily.stations.find(x => x.div === div && x.raw.slice(0, 4) === said.name.slice(0, 4));
    if (s && s.min !== said.v) return { problem: `IMD table read wrongly: ${s.name} ${s.min}°C, IMD summary says ${said.v}°C` };
  }
  const st2 = daily.stations.filter(s => s.min !== null).sort((a, b) => a.min - b.min);
  const cold = st2[0], k = daily.stations.find(s => s.raw === 'SRINAGAR');
  const wet = st.days ? st.days.map((d, i) => ({ d, k: st.kashmir[i], j: st.jammu[i] })).filter(x => x.d > today && (x.k !== 'DRY' || x.j !== 'DRY')) : [];
  const deg = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '°C';
  const title = `${cold.name} coldest at ${deg(cold.min)}${k && k !== cold ? `, Srinagar ${deg(k.min)}` : ''}${wet.length ? `; rain or snow likely on ${shortDay(wet[0].d)}` : ''}`;
  const body = [st.forecast && 'Next 24 hours: ' + st.forecast.replace(/\.?$/, '.'), st.outlook && 'Then: ' + st.outlook.replace(/\.?$/, '.'), st.warnings.length && 'Warnings: ' + st.warnings.join('; ') + '.'].filter(Boolean).join(' ');
  return { date: daily.date, stations: st2.slice(0, 12), days: st.days, kashmir: st.kashmir, jammu: st.jammu, warnings: st.warnings, title, body, cold };
}

/* ---------- the timetable's other posts: morning brief, exams & jobs, roads, GK quiz, tomorrow's forecast ---------- */
// Open-Meteo weather codes in plain words (no emoji: the drawing machine has no emoji font)
export const sky = c => c == null ? '' : c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorm';
const BRIEF_PLACES = ['Srinagar', 'Jammu', 'Gulmarg', 'Pahalgam', 'Anantnag', 'Baramulla', 'Kupwara', 'Banihal', 'Leh', 'Kargil'];
const dayOf = (w, d) => (w.days || []).find(x => x.date === d);
const tdeg = v => { if (v == null) return '–'; const r = Math.round(v); return (r < 0 ? '−' : '') + Math.abs(r) + '°' };
function placeRows(data, d) {
  return BRIEF_PLACES.map(n => (data.weather || []).find(w => w.place === n)).filter(Boolean).map(w => ({ w, x: dayOf(w, d) })).filter(o => o.x)
    .map(({ w, x }) => ({ left: w.place, mid: sky(x.code) + (x.snow >= 0.5 ? ` · snow ${Math.round(x.snow * 10) / 10} cm` : x.rain >= 1 ? ` · rain ${Math.round(x.rain)} mm` : ''), right: `${tdeg(x.min)} / ${tdeg(x.max)}`, snow: x.snow >= 0.5, rain: x.rain >= 1, min: x.min, max: x.max, snowCm: x.snow, rainMm: x.rain }));
}
// IMD's 7-day categories in plain words
export const IMD_WORDS = { DRY: 'Dry', ISOL: 'Rain/snow at a few places', SCT: 'Rain/snow at some places', FWS: 'Rain/snow at many places', WS: 'Rain/snow at most places' };
export function morningBrief(data, now, imdState = null) {
  const d = istDate(now), rows = placeRows(data, d);
  if (rows.length < 6) return null;
  const top = digestStories(data, now).slice(0, 3).map(s => cleanTitle(s.title));
  const jobs = jobsUpdates(data, { used: {} }, now, 48).slice(0, 4);
  const alerts = (data.alerts || []).map(a => clean(a.text).replace(/�/g, '°')).filter(t => !/highway|road|nh-?44/i.test(t)).slice(0, 2);   // road alerts come from news guesses: left out
  return { date: d, rows, top, jobs, alerts, imd: imdState };
}
// exam and job updates from the last few days not yet posted (newest first)
export function jobsUpdates(data, state, now, hours = 72) {
  const used = new Set((state.used && state.used.exams) || []), cut = istDate(now - hours * 3600e3);
  const ex = (data.exams || []).filter(e => e.date >= cut && !used.has(e.url) && ALERT_KINDS.includes(e.kind))
    .map(e => ({ org: e.org, label: e.label || e.kind, text: words(clean(e.title), 16), date: e.date, url: e.url }));
  const jb = (data.jobs || []).flatMap(j => (j.updates || []).map(u => ({ org: j.org, label: u.label, text: words(`Advert ${j.advert}: ${clean(j.posts)}`, 16), date: u.date, url: u.url })))
    .filter(u => u.date >= cut && !used.has(u.url));
  const inst = (data.instJobs || []).filter(x => x.date >= cut && !used.has(x.url)).map(x => ({ org: x.short, label: x.walkin ? 'Walk-in' : 'New posts', text: words(clean(x.title), 16), date: x.date, url: x.url }));
  const seen = new Set();
  return [...ex, ...jb, ...inst].sort((a, b) => b.date.localeCompare(a.date)).filter(u => !seen.has(u.url) && seen.add(u.url)).slice(0, 6);
}
// road status only where the news headline itself is about that road, and recent; everything else is left out
const ROAD_WORDS = { nh44: /highway|nh-?44|jammu-srinagar|srinagar-jammu|navyug|jawahar tunnel/i, mughal: /mughal/i, zojila: /zoji-?la|srinagar-leh|leh highway/i, sinthan: /sinthan/i };
export function roadRows(data, now) {
  return (data.roads || []).filter(r => r.when && now - Date.parse(r.when) < 36 * 3600e3 && ROAD_WORDS[r.id] && ROAD_WORDS[r.id].test(r.headline || '') && r.status !== 'unknown')
    .map(r => { const oneway = /one-?way|alternate/i.test(r.headline); return { left: r.name, status: oneway ? 'ONE-WAY' : String(r.status).toUpperCase(), note: `${clean(r.headline)} (${r.source})`, when: r.when } });
}
// J&K stories on startups, self-employment, MSMEs, skills and youth jobs (recruitment scams and exam news have their own posts)
const STARTUP = /startup|start-up|entrepreneur|self-employ|pmegp|mission yuva|jkedi|msme|incubat|\bskill|placement|job fair|rozgar|employment|livelihood|unemploy|enterprise|innovation|\bloan|youth jobs?|business/i;
const NOT_STARTUP = /scam|paper leak|protest|arrest|answer key|admit card|exam|constable|\bresult/i;
export function startupStories(data, state, now, days = 4) {
  const used = new Set(state.used.stories || []), cut = now - days * 864e5;
  const rank = s => (s.label === 'official' ? 2 : s.label === 'corroborated' ? 1 : 0);
  return (data.stories || []).filter(s => ['official', 'corroborated', 'reported'].includes(s.label) && s.score >= 70 && Date.parse(s.first) > cut &&
    (s.cat === 'employment' || STARTUP.test(s.title)) && STARTUP.test(s.title + ' ' + lede(s)) && !NOT_STARTUP.test(s.title) && !TRIVIAL.test(s.title) && !used.has(s.link))
    .sort((a, b) => rank(b) - rank(a) || b.score - a.score || Date.parse(b.first) - Date.parse(a.first)).slice(0, 4);
}
/* ---------- district reels: one of the valley's ten districts, its news of the last day and a half and its weather ----------
   Each district: its towns and places (to find its news), and the towns with a weather pin on the map ([name, lat, lon]). */
export const DISTRICTS = [
  { name: 'Srinagar', places: ['Lal Chowk', 'Dal Lake', 'Hazratbal', 'Soura', 'SKIMS', 'Rajbagh', 'Batmaloo', 'Bemina', 'Zakura', 'Nishat', 'Nowhatta', 'Downtown', 'Pantha Chowk', 'Harwan', 'Khanyar', 'Habba Kadal', 'Zadibal', 'Shalimar', 'Rainawari', 'Hyderpora', 'Parimpora', 'Qamarwari', 'Eidgah', 'Sonwar', 'Natipora', 'Jhelum'],
    towns: [['Hazratbal', 34.13, 74.84], ['Pantha Chowk', 34.04, 74.87]] },
  { name: 'Baramulla', places: ['Sopore', 'Uri', 'Pattan', 'Tangmarg', 'Gulmarg', 'Kreeri', 'Rafiabad', 'Boniyar', 'Wagoora', 'Kunzer', 'Sheeri', 'Delina', 'Watergam', 'Dangiwacha'],
    towns: [['Sopore', 34.30, 74.47], ['Uri', 34.08, 74.03], ['Pattan', 34.16, 74.56], ['Tangmarg', 34.06, 74.43], ['Gulmarg', 34.05, 74.38]] },
  { name: 'Anantnag', places: ['Pahalgam', 'Kokernag', 'Bijbehara', 'Dooru', 'Verinag', 'Qazigund', 'Achabal', 'Mattan', 'Aishmuqam', 'Shangus', 'Larnoo', 'Daksum', 'Srigufwara', 'Khanabal', 'Chandanwari'],
    towns: [['Pahalgam', 34.01, 75.32], ['Kokernag', 33.58, 75.31], ['Bijbehara', 33.79, 75.11], ['Qazigund', 33.59, 75.16], ['Achabal', 33.68, 75.23]] },
  { name: 'Pulwama', places: ['Pampore', 'Tral', 'Awantipora', 'Rajpora', 'Kakapora', 'Litter', 'Lethpora', 'Khrew', 'Aripal', 'Ratnipora'],
    towns: [['Pampore', 34.02, 74.93], ['Tral', 33.93, 75.11], ['Awantipora', 33.92, 75.01]] },
  { name: 'Shopian', places: ['Zainapora', 'Keller', 'Hirpora', 'Imamsahib', 'Chitragam', 'Peer Ki Gali', 'Pir Ki Gali', 'Mughal Road'], towns: [] },
  { name: 'Kulgam', places: ['Devsar', 'D H Pora', 'DH Pora', 'Damhal Hanjipora', 'Yaripora', 'Qaimoh', 'Frisal', 'Manzgam', 'Aharbal'], towns: [] },
  { name: 'Budgam', places: ['Chadoora', 'Beerwah', 'Khansahib', 'Charar-e-Sharief', 'Chrar-i-Sharief', 'Magam', 'Doodhpathri', 'Yousmarg', 'Narbal', 'Ompora', 'Pakherpora', 'Khag', 'Soibugh', 'Nagam', 'Humhama'],
    towns: [['Chadoora', 33.95, 74.79], ['Beerwah', 34.01, 74.59], ['Charar-e-Sharief', 33.86, 74.76], ['Yousmarg', 33.83, 74.66]] },
  { name: 'Ganderbal', places: ['Kangan', 'Sonamarg', 'Manasbal', 'Safapora', 'Wakura', 'Tulmulla', 'Kheer Bhawani', 'Gund', 'Baltal'],
    towns: [['Kangan', 34.26, 74.90], ['Sonamarg', 34.30, 75.29]] },
  { name: 'Kupwara', places: ['Handwara', 'Karnah', 'Tangdhar', 'Langate', 'Keran', 'Machil', 'Lolab', 'Trehgam', 'Kralpora', 'Drugmulla', 'Sogam', 'Villgam', 'Kalaroos', 'Teetwal', 'Bangus', 'Chowkibal'],
    towns: [['Handwara', 34.40, 74.28]] },
  { name: 'Bandipora', places: ['Gurez', 'Sumbal', 'Hajin', 'Ajas', 'Aloosa', 'Arin', 'Dawar', 'Tulail', 'Wular', 'Nadihal', 'Razdan'],
    towns: [['Gurez', 34.63, 74.84], ['Sumbal', 34.23, 74.65], ['Hajin', 34.30, 74.62]] },
];
const reName = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]*');
const DISTRICT_RE = DISTRICTS.map(d => ({ d, re: new RegExp('\\b(' + [d.name, ...d.places].map(reName).join('|') + ')\\b', 'i') }));
// a story's districts, from its headline (and the start of its first report): road names like "Srinagar-Baramulla" don't count
// (headOnly: from the headline alone)
export function storyDistricts(s, headOnly = false) {
  const t = (cleanTitle(s.title) + (headOnly ? '' : ' ' + words(lede(s) || '', 25))).replace(/Jammu\s*(and|&|-)\s*Kashmir/gi, ' ').replace(/\b[A-Z][a-z]+(\s*[-–]\s*[A-Z][a-z]+)+\b/g, ' ')
    .replace(/MeT (Centre|office|department)[^.,]*|Met Centre Srinagar|Srinagar-based|Doordarshan Kendra Srinagar|Radio Kashmir Srinagar/gi, ' ');
  return DISTRICT_RE.filter(x => x.re.test(t)).map(x => x.d.name);
}
// the district to post about now: the most news in the last 36 hours, not one posted about in the last 5 days; null when none has 2 stories
export function districtReel(data, state, now, only = null) {
  const used = (state.used && state.used.weather) || [], cut = now - 36 * 3600e3;
  const recent = d => [0, 1, 2, 3, 4].some(k => used.includes(`district-${d}-${istDate(now - k * 864e5)}`));
  // stories not posted already (as a news reel or in an earlier district reel), and about the place: not J&K-wide news that only passes through it
  const usedS = new Set((state.used && state.used.stories) || []), recentT = (state.posts || []).filter(p => now - Date.parse(p.time) < 3 * 864e5 && p.title).map(p => p.title);
  const WIDE = /\bJammu\b(?!\s*(and|&|-)\s*Kashmir)|Ladakh|\bLeh\b|Kargil|Delhi|\bIndia\b|nationwide|across (J&K|Kashmir|the valley)/i;
  const stories = (data.stories || []).filter(s => ['official', 'corroborated', 'reported'].includes(s.label) && Date.parse(s.first) > cut && s.cat !== 'global' &&
    !s.sensitive && !NOT_NEWS.test(s.title) && !TRIVIAL.test(s.title) && cleanTitle(s.title).split(' ').length >= 5 && !WIDE.test(cleanTitle(s.title)) &&
    !usedS.has(s.link) && !recentT.some(t => overlap(t, s.title) >= 0.5) && storyDistricts(s).length === 1);
  const W = data.weather || [], wOf = n => W.find(w => w.place === n && w.days && w.days.length);
  const picks = DISTRICTS.filter(d => (only ? d.name.toLowerCase() === String(only).toLowerCase() : !recent(d.name)) && wOf(d.name)).map(d => {
    const mine = stories.filter(s => storyDistricts(s).includes(d.name)).sort((a, b) => storyDistricts(b, true).includes(d.name) - storyDistricts(a, true).includes(d.name) || (b.label === 'official') - (a.label === 'official') || b.score - a.score);   // named in the headline first
    const out = [];   // no two stories about the same thing
    for (const s of mine) if (!out.some(o => overlap(o.title, s.title) >= 0.5)) out.push(s);
    return { d, stories: out.slice(0, 3) };
  }).filter(x => x.stories.length >= 2 && storyDistricts(x.stories[0], true).includes(x.d.name)).sort((a, b) => b.stories.length - a.stories.length || b.stories.reduce((n, s) => n + s.score, 0) - a.stories.reduce((n, s) => n + s.score, 0));
  const p = picks[0]; if (!p) return null;
  const eve = istHour(now) >= 17, day = w => (eve && w.days[1]) || w.days[0], hq = wOf(p.d.name), D = day(hq);
  // weather pins: the headquarters, then neighbouring headquarters within 45 km (the towns are added from Open-Meteo when the reel is made)
  const km = (a, b) => Math.hypot((a.lon - b.lon) * 92.5, (a.lat - b.lat) * 111);
  const pin = w => ({ name: w.place, lat: w.lat, lon: w.lon, min: day(w).min, max: day(w).max, snow: Math.round(((day(w).snow || 0)) * 10) / 10 });
  const near = W.filter(w => w !== hq && w.group === 'Kashmir' && w.days && w.days.length && km(w, hq) < 45).sort((a, b) => km(a, hq) - km(b, hq)).slice(0, 3);
  const n = p.stories.length, reports = p.stories.reduce((k, s) => k + Math.max(1, (s.sources || []).length), 0);
  return { name: p.d.name, lat: hq.lat, lon: hq.lon, eve, towns: p.d.towns, stories: p.stories, reports, now: typeof hq.temp === 'number' ? hq.temp : null,
    min: D.min, max: D.max, snow: Math.round((D.snow || 0) * 10) / 10, pins: [pin(hq), ...near.map(pin)], n };
}

export function tomorrowRows(data, now) {
  const d = istDate(now + 864e5), rows = placeRows(data, d);
  return rows.length >= 6 ? { date: d, rows } : null;
}

/* the morning brief as a reel, in the usual reel style: charts above (today's temperatures, IMD's 7-day outlook,
   top stories and exam notices), the headline and summary below */
export function briefReel(b, m) {
  const rows = b.rows.filter(r => r.min != null && r.max != null);
  const jk = rows.filter(r => !['Leh', 'Kargil'].includes(r.left));   // Leh and Kargil are Ladakh: on the chart, not in the J&K headline
  const cold = jk.reduce((a, r) => r.min < a.min ? r : a, jk[0]);
  const sgr = rows.find(r => r.left === 'Srinagar');
  const fcast = m && m.days ? m.days.map((d, i) => ({ d, k: m.kashmir[i], j: m.jammu[i] })).filter(x => x.d >= b.date) : [];
  const wet = fcast.find(x => x.k !== 'DRY' || x.j !== 'DRY');
  const day = d => d === b.date ? 'today' : new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
  const snowing = rows.filter(r => r.snowCm >= 0.5).map(r => r.left);
  const title = `${cold.left} coldest at ${tdeg(cold.min)}${sgr && sgr !== cold ? `, Srinagar ${tdeg(sgr.min)}` : ''}; ${wet ? `rain or snow likely ${day(wet.d)}` : 'dry days ahead'}`;
  const bodyBits = [snowing.length ? `Snow expected today in ${snowing.slice(0, 3).join(', ')}.` : '',
    m && m.forecast ? `IMD: ${m.forecast}` : '', m && m.warnings && m.warnings.length ? `Warning: ${m.warnings[0]}.` : '',
    b.jobs.length ? `New for aspirants: ${b.jobs[0].org} ${b.jobs[0].label.toLowerCase()}.` : ''].filter(Boolean);
  return {
    kind: 'reel', place: PLACES[0], intro: 'MORNING BRIEF', tag: `MORNING BRIEF · J&K · ${shortDay(b.date).toUpperCase()}`,
    title, hi: highlightIndex(title), label: 'TODAY: ', body: words(trimRepeats(bodyBits.join(' '), title) || 'Weather, the IMD outlook and the latest exam notices for J&K.', 32),
    foot: `SOURCES: OPEN-METEO${m && m.days ? ' · IMD SRINAGAR' : ''} · OFFICIAL NOTICES`, outro: 'ChinarNet', sound: 'news',
    brief: { rows, imd: fcast.length ? { days: fcast.map(x => x.d).slice(0, 7), kashmir: fcast.map(x => x.k).slice(0, 7), jammu: fcast.map(x => x.j).slice(0, 7), warnings: m.warnings || [] } : null, top: b.top.slice(0, b.jobs.length ? 2 : 3), jobs: b.jobs.slice(0, 2) }
  };
}

/* ---------- the photographer's own photos and videos ----------
   They upload to a separate repository (social/config.json "media.repo"), into a folder that says what the picture shows,
   with any words in the file name: snow/gulmarg-skiing.mp4 → tags snow, gulmarg, skiing. The robot reads each new file once
   (scripts/social.mjs scanMedia) for its size, length, date taken and GPS position, and keeps the result in social/media.json.
   pickMedia() then finds the best unused file for a post: same place or topic, recent enough. */
const MEDIA_SKIP = new Set('img vid dsc pxl mov mp4 jpg jpeg png heic webm m4v video videos photo photos pic pics image images final edit edited copy new misc other general upload uploads chinarnet'.split(' '));
export const mediaTags = p => [...new Set(String(p).toLowerCase().replace(/\.[a-z0-9]+$/, '').split(/[^a-z]+/).filter(w => w.length > 2 && !MEDIA_SKIP.has(w)))];
/** The district town within 25 km of a GPS position, or null. */
export function nearestPlace(lat, lon) {
  if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) return null;
  let best = null, bd = Infinity;
  for (const p of PLACES) { const d = Math.hypot(p.lat - lat, (p.lon - lon) * Math.cos(lat * Math.PI / 180)) * 111; if (d < bd) { bd = d; best = p } }
  return bd <= 25 ? best.name : null;
}
/** Where a file was taken: a place named in its folder or file name first, else its GPS position. */
export function mediaPlace(tags, lat, lon) { const t = PLACES.find(p => tags.includes(p.name.toLowerCase())); return t ? t.name : nearestPlace(lat, lon) }
/** Date taken (YYYY-MM-DD, India time) from a JPEG's EXIF, GPS position and orientation. Returns {} when there is none. */
export function exif(buf) {
  const out = {}, u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  try {
    if (u[0] !== 0xFF || u[1] !== 0xD8) return out;
    for (let i = 2; i < u.length - 10;) {
      if (u[i] !== 0xFF) break;
      const mk = u[i + 1], len = (u[i + 2] << 8) | u[i + 3];
      if (mk === 0xE1 && u[i + 4] === 0x45 && u[i + 5] === 0x78 && u[i + 6] === 0x69 && u[i + 7] === 0x66) { tiff(u, i + 10, out); break }
      if (mk === 0xDA) break;
      i += 2 + len;
    }
  } catch { }
  return out;
}
function tiff(u, t, out) {
  const le = u[t] === 0x49;
  const r16 = o => le ? u[t + o] | (u[t + o + 1] << 8) : (u[t + o] << 8) | u[t + o + 1];
  const r32 = o => (le ? (u[t + o] | (u[t + o + 1] << 8) | (u[t + o + 2] << 16) | (u[t + o + 3] << 24)) : ((u[t + o] << 24) | (u[t + o + 1] << 16) | (u[t + o + 2] << 8) | u[t + o + 3])) >>> 0;
  const ascii = (cnt, e) => { const o = cnt > 4 ? r32(e + 8) : e + 8; let s = ''; for (let k = 0; k < cnt - 1; k++) s += String.fromCharCode(u[t + o + k]); return s };
  const rat = o => { const d = r32(o + 4); return d ? r32(o) / d : 0 };
  const dms = e => { const o = r32(e + 8); return rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600 };
  const walk = (o, fn) => { const n = r16(o); for (let k = 0; k < n && k < 400; k++) { const e = o + 2 + k * 12; fn(r16(e), r32(e + 4), e) } };
  let exifAt = 0, gpsAt = 0, dt = '';
  walk(r32(4), (tag, cnt, e) => { if (tag === 0x8769) exifAt = r32(e + 8); if (tag === 0x8825) gpsAt = r32(e + 8); if (tag === 0x0112) out.orientation = r16(e + 8); if (tag === 0x0132) dt = ascii(cnt, e) });
  if (exifAt) walk(exifAt, (tag, cnt, e) => { if (tag === 0x9003) dt = ascii(cnt, e) || dt });
  if (/^\d{4}:\d\d:\d\d/.test(dt)) out.date = dt.slice(0, 10).replace(/:/g, '-');   // phones save local (India) time
  if (gpsAt) {
    let la = null, lo = null, ns = 'N', ew = 'E';
    walk(gpsAt, (tag, cnt, e) => { if (tag === 1) ns = String.fromCharCode(u[t + e + 8]); if (tag === 2) la = dms(e); if (tag === 3) ew = String.fromCharCode(u[t + e + 8]); if (tag === 4) lo = dms(e) });
    if (la && lo) { out.lat = +(ns === 'S' ? -la : la).toFixed(5); out.lon = +(ew === 'W' ? -lo : lo).toFixed(5) }
  }
}
/** The best photographer's file for a post, or null.
    kind 'video' | 'photo'; text: the story; place: the story's town; days: how old the file may be; used: paths already used. */
export function pickMedia(items, { kind, text = '', place = null, days = 30, used = [], now = Date.now() } = {}) {
  const words = new Set(String(text).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !STOP.has(w)).flatMap(w => [w, w.replace(/s$/, '')]));
  const topic = findTopic(text), today = istDate(now), taken = new Set(used);
  let best = null, bs = 0;
  for (const m of items || []) {
    if (!m || m.bad || m.kind !== kind || taken.has(m.path)) continue;
    if (kind === 'video' && (m.dur || 0) < 5) continue;
    const age = m.date ? (Date.parse(today) - Date.parse(m.date)) / 864e5 : 999;
    if (age > days || age < -1) continue;
    if (place && m.place && m.place !== place) continue;   // never another town's footage for a story about one town
    let s = 0;
    for (const t of m.tags || []) if (words.has(t) && !PLACES.some(p => p.name.toLowerCase() === t)) s += 2;
    if (topic && (m.tags || []).some(t => topic.re.test(t))) s += 3;
    if (place && m.place === place) s += 4;
    if (s < 4) continue;   // the same place, or the topic plus another matching word
    s += (age <= 1 ? 3 : age <= 7 ? 1 : 0) + (m.portrait ? 1 : 0);
    if (s > bs) { bs = s; best = m }
  }
  return best;
}
