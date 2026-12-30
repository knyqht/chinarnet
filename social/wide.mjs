// The wider picture (owner, 25 Dec 2026): Kashmir stays the main subject; the biggest stories from the rest of India,
// the subcontinent and the world get a small share of the reels (config.json "wide").
// A story counts as big only when several of these outlets carry it at the same time: that is the whole test, and the check.
// Plain JavaScript with no Node imports, like lib.mjs, so a browser test can use it.
import { cleanTitle, TRIVIAL, JK_WORDS } from './lib.mjs';

// [outlet, its own public news feed]. An outlet with two feeds still counts once.
export const FEEDS = [
  ['The Hindu', 'https://www.thehindu.com/news/national/feeder/default.rss'],
  ['The Hindu', 'https://www.thehindu.com/news/international/feeder/default.rss'],
  ['The Indian Express', 'https://indianexpress.com/section/india/feed/'],
  ['The Indian Express', 'https://indianexpress.com/section/world/feed/'],
  ['NDTV', 'https://feeds.feedburner.com/ndtvnews-india-news'],
  ['NDTV', 'https://feeds.feedburner.com/ndtvnews-world-news'],
  ['The Times of India', 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms'],
  ['The Times of India', 'https://timesofindia.indiatimes.com/rssfeeds/296589292.cms'],
  ['Hindustan Times', 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml'],
  ['Hindustan Times', 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/world/asia/rss.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml'],
  ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  ['The Guardian', 'https://www.theguardian.com/world/rss'],
  ['The Guardian', 'https://www.theguardian.com/world/south-and-central-asia/rss'],
  ['DW', 'https://rss.dw.com/rdf/rss-en-all'],
  ['France 24', 'https://www.france24.com/en/rss'],
  ['NPR', 'https://feeds.npr.org/1004/rss.xml']
];

/* Where a story is: [words in the text, name shown, longitude, latitude, degrees of latitude shown on the satellite picture].
   The point is a country's middle or a city; no borders are ever drawn. */
const place = ([re, name, lon, lat, span]) => ({ re, name, lon, lat, span });
const INDIA = [
  [/\bdelhi\b|\bncr\b/i, 'Delhi', 77.21, 28.61, 14], [/mumbai|maharashtra|\bpune\b|nagpur/i, 'Maharashtra', 75.7, 19.3, 18], [/bengaluru|bangalore|karnataka/i, 'Karnataka', 76.2, 14.8, 16],
  [/chennai|tamil nadu|coimbatore|madurai/i, 'Tamil Nadu', 78.6, 11.1, 14], [/kerala|kochi|wayanad|thiruvananthapuram/i, 'Kerala', 76.5, 10.4, 13], [/hyderabad|telangana/i, 'Telangana', 79.0, 17.8, 14],
  [/andhra|amaravati|visakhapatnam/i, 'Andhra Pradesh', 80.0, 15.9, 16], [/odisha|bhubaneswar|\bpuri\b/i, 'Odisha', 84.5, 20.4, 14], [/kolkata|west bengal|\bbengal\b/i, 'West Bengal', 87.9, 23.4, 14],
  [/meghalaya|shillong/i, 'Meghalaya', 91.3, 25.5, 9], [/nagaland|kohima/i, 'Nagaland', 94.5, 26.1, 9], [/mizoram|aizawl/i, 'Mizoram', 92.8, 23.3, 9], [/tripura|agartala/i, 'Tripura', 91.7, 23.7, 8], [/sikkim|gangtok/i, 'Sikkim', 88.5, 27.5, 8], [/arunachal/i, 'Arunachal Pradesh', 94.5, 28.0, 11], [/\bassam\b|guwahati/i, 'Assam', 92.8, 26.3, 12], [/manipur|imphal/i, 'Manipur', 93.9, 24.7, 10], [/gujarat|ahmedabad|\bsurat\b/i, 'Gujarat', 71.8, 22.6, 14], [/rajasthan|jaipur|jodhpur/i, 'Rajasthan', 74.0, 26.6, 16],
  [/punjab(?!.*pakistan)|amritsar|chandigarh|ludhiana/i, 'Punjab', 75.4, 31.0, 11], [/haryana|gurugram/i, 'Haryana', 76.3, 29.2, 11], [/himachal|shimla|manali/i, 'Himachal Pradesh', 77.3, 31.8, 10],
  [/uttarakhand|dehradun|joshimath/i, 'Uttarakhand', 79.2, 30.1, 10], [/uttar pradesh|lucknow|varanasi|ayodhya|noida|kanpur|prayagraj/i, 'Uttar Pradesh', 80.6, 27.0, 16], [/\bbihar\b|\bpatna\b/i, 'Bihar', 85.6, 25.7, 12],
  [/jharkhand|ranchi/i, 'Jharkhand', 85.4, 23.6, 11], [/chhattisgarh|raipur|bastar/i, 'Chhattisgarh', 82.0, 21.3, 14], [/madhya pradesh|bhopal|indore/i, 'Madhya Pradesh', 78.3, 23.5, 16], [/\bgoa\b/i, 'Goa', 74.1, 15.4, 9]
].map(place);
const INDIA_ALL = place([/\bindia'?s?\b|\bindian\b|\bmodi\b|lok sabha|rajya sabha|supreme court|\brbi\b|\bisro\b|\bupsc\b|\bcbse\b|union (budget|cabinet|minister)|parliament|\bgst\b|\bneet\b|\bbjp\b|\bcongress\b/i, 'India', 79.0, 22.5, 42]);
const NEIGHBOURS = [
  [/pakistan|islamabad|karachi|lahore|balochistan|peshawar/i, 'Pakistan', 69.3, 30.0, 26], [/bangladesh|dhaka|hasina|chittagong/i, 'Bangladesh', 90.3, 23.8, 13], [/\bnepal|kathmandu|everest/i, 'Nepal', 84.1, 28.3, 13],
  [/sri lanka|colombo/i, 'Sri Lanka', 80.7, 7.8, 11], [/bhutan|thimphu/i, 'Bhutan', 90.4, 27.4, 9], [/maldives/i, 'Maldives', 73.4, 3.5, 14], [/afghan|kabul|taliban|kandahar/i, 'Afghanistan', 66.0, 33.9, 22]
].map(place);
const WORLD = [
  [/gaza|palestin|west bank|rafah/i, 'Gaza', 34.6, 31.4, 10], [/israel|netanyahu|tel aviv|jerusalem/i, 'Israel', 35.0, 31.5, 12], [/ukrain|kyiv|zelensky/i, 'Ukraine', 31.5, 48.8, 24], [/russia|kremlin|putin|moscow/i, 'Russia', 45.0, 56.0, 44],
  [/\biran\b|iranian|tehran|hormuz/i, 'Iran', 53.7, 32.4, 28], [/\biraq|baghdad/i, 'Iraq', 43.7, 33.2, 18], [/\bsyria|damascus/i, 'Syria', 38.5, 35.0, 14], [/lebanon|beirut|hezbollah/i, 'Lebanon', 35.8, 33.9, 9], [/yemen|houthi/i, 'Yemen', 47.5, 15.6, 18],
  [/saudi|riyadh/i, 'Saudi Arabia', 45.0, 24.0, 28], [/\buae\b|dubai|abu dhabi|emirates/i, 'UAE', 54.3, 24.2, 12], [/qatar|doha/i, 'Qatar', 51.2, 25.3, 8], [/t[uü]rk(ey|iye|ish)|istanbul|ankara|erdogan/i, 'Türkiye', 35.0, 39.0, 20],
  [/taiwan|taipei/i, 'Taiwan', 121.0, 23.7, 12], [/\bchina|chinese|beijing|\bxi jinping|shanghai/i, 'China', 104.0, 35.0, 48], [/hong kong/i, 'Hong Kong', 114.1, 22.4, 8], [/north korea|pyongyang|kim jong/i, 'North Korea', 127.0, 40.0, 14], [/south korea|seoul/i, 'South Korea', 127.8, 36.4, 13],
  [/japan|tokyo/i, 'Japan', 138.0, 37.0, 28], [/myanmar|yangon|rohingya/i, 'Myanmar', 96.5, 20.5, 26], [/thailand|thai\b|bangkok/i, 'Thailand', 101.0, 15.0, 22], [/cambodia/i, 'Cambodia', 104.9, 12.6, 12], [/vietnam|hanoi/i, 'Vietnam', 106.5, 16.5, 24], [/indonesia|jakarta|sumatra/i, 'Indonesia', 113.0, -2.5, 34], [/philippin|manila/i, 'Philippines', 122.0, 12.3, 22], [/malaysia|kuala lumpur/i, 'Malaysia', 102.3, 4.0, 14], [/singapore/i, 'Singapore', 103.8, 1.35, 6],
  [/australia|sydney|melbourne|canberra/i, 'Australia', 134.0, -26.0, 46], [/new zealand/i, 'New Zealand', 172.0, -41.5, 24],
  [/\buk\b|britain|british|england|london|starmer|scotland/i, 'United Kingdom', -2.5, 54.0, 20], [/ireland|dublin/i, 'Ireland', -8.0, 53.3, 10], [/france|french|\bparis\b|macron/i, 'France', 2.5, 46.6, 20], [/german(y)?\b|berlin/i, 'Germany', 10.4, 51.1, 16], [/\bital(y|ian)|\brome\b/i, 'Italy', 12.5, 42.5, 18], [/\bspain|spanish|madrid|barcelona/i, 'Spain', -3.7, 40.2, 18], [/vatican|\bpope\b/i, 'Vatican City', 12.45, 41.9, 9], [/poland|warsaw/i, 'Poland', 19.3, 52.1, 14], [/finland|finnish|helsinki/i, 'Finland', 26.0, 64.0, 18], [/sweden|swedish/i, 'Sweden', 16.0, 62.0, 22], [/norway|norwegian/i, 'Norway', 10.0, 63.0, 24], [/denmark|danish/i, 'Denmark', 10.0, 56.0, 10], [/greenland/i, 'Greenland', -41.0, 70.0, 36], [/netherlands|dutch/i, 'Netherlands', 5.4, 52.2, 8], [/greece|greek|athens/i, 'Greece', 22.5, 39.0, 14], [/switzerland|swiss|geneva/i, 'Switzerland', 8.2, 46.8, 8],
  [/egypt|cairo/i, 'Egypt', 30.0, 26.8, 18], [/\bsudan/i, 'Sudan', 30.0, 15.5, 24], [/ethiopia/i, 'Ethiopia', 39.6, 9.0, 18], [/somalia/i, 'Somalia', 46.0, 5.5, 18], [/kenya|nairobi/i, 'Kenya', 37.9, 0.4, 14], [/nigeria/i, 'Nigeria', 8.0, 9.3, 16], [/south africa|johannesburg/i, 'South Africa', 24.5, -29.0, 22], [/\bcongo\b|\bdrc\b/i, 'DR Congo', 23.6, -2.9, 28],
  [/venezuela|caracas|maduro/i, 'Venezuela', -66.0, 7.5, 18], [/\bbrazil/i, 'Brazil', -52.0, -11.0, 48], [/argentin|buenos aires/i, 'Argentina', -65.0, -36.0, 40], [/colombia\b|bogot/i, 'Colombia', -73.5, 4.2, 20], [/\bmexic/i, 'Mexico', -102.0, 23.8, 26], [/\bcuba|havana/i, 'Cuba', -79.3, 21.7, 14], [/canada|canadian|ottawa|toronto/i, 'Canada', -98.0, 58.0, 44],
  [/\bu\.?s\.?a?\b(?!-)|united states|america|trump|washington|white house|new york|california|texas|florida|pentagon/i, 'United States', -98.0, 39.5, 44]
].map(place);

/** { scope: 'india' | 'subcontinent' | 'world', name, lon, lat, span }, or null when the headline names no known place.
 *  The headline decides, whichever place it names first; the summary never does (it names many places in passing). */
export function locate(title) {
  const t = cleanTitle(title), at = p => { const m = p.re.exec(t); return m ? m.index : Infinity };
  const first = L => L.map(p => [at(p), p]).filter(x => x[0] < Infinity).sort((a, b) => a[0] - b[0])[0];
  const c = [['india', first(INDIA)], ['india', at(INDIA_ALL) < Infinity && [at(INDIA_ALL) + 0.5, INDIA_ALL]], ['subcontinent', first(NEIGHBOURS)], ['world', first(WORLD)]].filter(x => x[1]).sort((a, b) => a[1][0] - b[1][0])[0];
  return c ? { scope: c[0], name: c[1][1].name, lon: c[1][1].lon, lat: c[1][1].lat, span: c[1][1].span } : null;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', pound: '£', euro: '€' };
const unent = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, k) => k[0] === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k.toLowerCase()] ?? m);
const text = s => unent(unent(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<\/p>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').replace(/ ([,.;:])(?=\s|$)/g, '$1').trim();
/** The items of one RSS feed (RDF feeds such as DW's too). */
export function parseFeed(xml, source) {
  const out = [];
  for (const m of String(xml || '').matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const tag = n => { const x = new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`).exec(m[0]); return x ? text(x[1]) : '' };
    const title = tag('title'), link = tag('link'), when = Date.parse(tag('pubDate') || tag('dc:date'));
    // The Guardian puts its sub-heading in a paragraph of its own before the story: the story is what we want
    const raw = (/<description>([\s\S]*?)<\/description>/.exec(m[0]) || [])[1] || '', paras = raw.split(/&lt;\/p&gt;/i);
    let lede = (paras.length > 2 ? text(paras.slice(1).join(' ')) : tag('description')) || tag('media:description');
    lede = lede.replace(/\s*(Continue reading|Read more|Read full story).*$/i, '');
    // the opening only: at most three sentences and 60 words, never half a sentence
    const ss = lede.split(/(?<=[.!?]["”’]?)(?<!\b(?:Dr|Mr|Mrs|Ms|No|Rs|St|Lt|Col|Gen|[A-Z])\.)\s+(?=[A-Z0-9“"‘])/).filter(x => !/^(DW|BBC|NDTV|France 24|Al Jazeera|NPR)\b.*\b(has more|visits|visited|speaks|spoke|looks|explains|takes a look|reports from)\b|with translation by/i.test(x)).slice(0, 3);
    while (ss.length > 1 && ss.join(' ').split(' ').length > 60) ss.pop();
    const roundup = /news wrap|^wrap\b|& more$|and more$|top (news|headlines|stories)|(morning|evening|daily) (digest|brief|bulletin)/i.test(title);
    if (title && !roundup && /^https?:/.test(link) && when) out.push({ title, link, when, source, lede: ss.join(' ') });
  }
  return out;
}

// Not for us even when several outlets carry it: crime, gossip, party quarrels, live pages, opinion and lists
export const SKIP = /\b(murder(ed|s)?|rap(e|ed|ist)|molest\w*|suicide|behead\w*|severed|stabb\w*|sex(ual)?|nude|affair|divorce|dowry|killer|horoscope|live updates?|live:|watch:|video:|in pics|photos?:|opinion|explained|explainer|analysis|podcast|quiz|review|recap|key takeaways|things to know|list of [\w ]*candidates|what we know|what to know|who is|slams?|hits back|jibe|mocks?|taunts?|row over|lashes|trolled|viral|influencer|box office|trailer|ipl auction|bigg boss|celebrit(y|ies)|horror)\b|\?\s*$/i;
// What makes a story big for a reader preparing for exams, or for daily life
const BIG = /\b(earthquake|tsunami|cyclone|hurricane|typhoon|floods?|landslides?|eruption|volcano|war|truce|ceasefire|peace (deal|talks)|treaty|summit|sanctions?|missiles?|air ?strikes?|coup|elections?|polls?|president|prime minister|parliament|lok sabha|rajya sabha|bills?|act|supreme court|verdict|budget|gdp|inflation|repo rate|rbi|tariffs?|trade deal|isro|nasa|satellite|launch(es|ed)?|moon|mission|nobel|unesco|census|united nations|un security council|who|pandemic|outbreak|vaccine|record|first|historic|world cup|olympics?|plane|crash|derail\w*|blackout|climate|emergency|resigns?|sworn|dies|visa|exam|neet|upsc)\b/i;
const SAD = /kill|dead|died|dies|death|toll|casualt|injur|crash|attack|bomb|blast|strike|shoot|massacre|victim|collapse|stampede|earthquake|war\b/i;

const WEAK = new Set('after amid over with from into that this have says said will what when where been were their more than about against first year years day days week new news report reports people government minister today latest following before during under could would another other while state states india indian world'.split(' '));
const stem = w => w.replace(/(ies)$/, 'y').replace(/(es|s|ed|ing)$/, '');
export const keys = t => new Set((cleanTitle(t).toLowerCase().replace(/[’']s\b/g, '').match(/[a-z]{4,}|\d{2,}|\b(?:un|us|uk|pm|sc|rbi|eu)\b/g) || []).filter(w => !WEAK.has(w)).map(stem));
export const shared = (A, B) => { let n = 0; for (const w of A) if (B.has(w)) n++; return n };
export const same = (A, B) => { const n = shared(A, B); return n >= 3 && n / Math.min(A.size, B.size) >= 0.42 };

/** The big stories of the last `hours`, biggest first, in the same form as data.stories (so captions and checks work the same). */
export function wideStories(items, now, { minOutlets = 3, hours = 20 } = {}) {
  const fresh = items.filter(x => now - x.when < hours * 3600e3 && x.when <= now + 10 * 60e3 && !JK_WORDS.test(x.title) && !/\bladakh|\bleh\b/i.test(x.title))
    .map(x => ({ ...x, k: keys(x.title) })).filter(x => x.k.size >= 3).sort((a, b) => a.when - b.when);
  const groups = [];
  for (const x of fresh) {
    // joined to the group it matches best: it must match its closest member and share words with the first report, so groups do not drift
    let best = null, n = 0;
    for (const g of groups) { const hit = Math.max(...g.map(y => same(x.k, y.k) ? shared(x.k, y.k) : 0)); if (hit > n && shared(x.k, g[0].k) >= 2) { best = g; n = hit } }
    if (best) best.push(x); else groups.push([x]);
  }
  const out = [];
  for (const g of groups) {
    const outlets = [...new Set(g.map(x => x.source))];
    if (outlets.length < minOutlets) continue;
    // the headline: the one that shares most words with the others, never a question or a teaser
    const mid = x => g.reduce((n, y) => n + (y === x ? 0 : shared(x.k, y.k)), 0) / Math.sqrt(x.k.size);
    const heads = g.filter(x => { const n = cleanTitle(x.title).split(' ').length; return n >= 6 && n <= 18 && !SKIP.test(x.title) && !/[…|]|\.\.\./.test(x.title) && locate(x.title) }).sort((a, b) => mid(b) - mid(a));
    // a death toll grows during the day: of the headlines that fit well, the newest one leads
    const head = SAD.test(g.map(x => x.title).join(' ')) ? heads.filter(x => mid(x) >= mid(heads[0]) * 0.6).sort((a, b) => b.when - a.when)[0] : heads[0]; if (!head) continue;
    if (g.filter(x => SKIP.test(x.title)).length > g.length / 2 || TRIVIAL.test(head.title)) continue;
    // where it is: the place most of the headlines name ("Assam workers killed in Meghalaya" is a Meghalaya story)
    const votes = {}; g.forEach(x => { const p = locate(x.title); if (p) (votes[p.name] = votes[p.name] || { n: 0, p }).n += 1 + (x === head ? 0.5 : 0) });
    const at = Object.values(votes).sort((a, b) => b.n - a.n)[0].p, big = g.some(x => BIG.test(x.title));
    if (!big && outlets.length < minOutlets + 1) continue;
    const latest = Math.max(...g.map(x => x.when)), firstAt = Math.min(...g.map(x => x.when));
    const sources = outlets.map(o => (o === head.source ? head : g.filter(x => x.source === o).sort((a, b) => (b.lede ? 1 : 0) - (a.lede ? 1 : 0) || b.when - a.when)[0]))
      .sort((a, b) => (b === head) - (a === head)).map(x => ({ name: x.source, title: x.title, link: x.link, lede: x.lede || null, tier: 'national' }));
    const pull = outlets.length * 3 + (big ? 3 : 0) + (at.scope === 'world' ? 0 : 3) - (now - latest) / 36e5 * 0.5;
    out.push({ title: head.title, link: head.link, cat: 'wide', label: 'corroborated', score: Math.min(96, 88 + outlets.length), sensitive: SAD.test(g.map(x => x.title).join(' ')),
      first: new Date(firstAt).toISOString(), latest: new Date(latest).toISOString(), sources, scope: at.scope, at: { name: at.name, lon: at.lon, lat: at.lat, span: at.span }, pull: Math.round(pull * 10) / 10 });
  }
  return out.sort((a, b) => b.pull - a.pull);
}

/** Without the events already posted in the last 3 days (also when the new report has a different headline). */
export function unposted(stories, state, now) {
  const old = (state.posts || []).filter(p => now - Date.parse(p.time) < 3 * 864e5 && p.title && p.status !== 'draft').map(p => keys(p.title)), used = new Set((state.used || {}).stories || []);
  return stories.filter(s => !used.has(s.link) && !old.some(k => same(k, keys(s.title))));
}

/** Reads every feed; one that fails or is slow is left out. */
export async function readFeeds(fetchFn = fetch, log = () => {}) {
  const all = await Promise.all(FEEDS.map(async ([name, url]) => {
    try {
      const r = await fetchFn(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ChinarNet/1.0)' }, signal: AbortSignal.timeout(20e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return parseFeed(await r.text(), name);
    } catch (e) { log('feed left out:', name, e.message); return [] }
  }));
  return all.flat();
}

/** NASA's Blue Marble (public domain, no borders) around the place, which sits a third of the way down a 1080 × 1920 picture. */
export function satelliteUrl(at) {
  const dLat = at.span, dLon = at.span * 1080 / 1920;   // degrees; east–west is narrowed below so shapes look right away from the equator
  const w = Math.min(120, dLon / Math.max(0.35, Math.cos(at.lat * Math.PI / 180)));
  const top = Math.min(90, at.lat + dLat / 3), south = Math.max(-90, top - dLat), west = Math.max(-180, Math.min(180 - w, at.lon - w / 2));
  return { url: `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=${[south, west, south + dLat, west + w].map(v => v.toFixed(3)).join(',')}&WIDTH=1080&HEIGHT=1920&FORMAT=image/jpeg`,
    x: Math.round((at.lon - west) / w * 1080), y: Math.round((south + dLat - at.lat) / dLat * 1920) };
}
/* the forecast map reel's background (social/track.js): longitude 8 to 98, latitude -12 to 66, no borders */
export const BASE_URL = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=-12,8,66,98&WIDTH=3000&HEIGHT=2600&FORMAT=image/jpeg';
