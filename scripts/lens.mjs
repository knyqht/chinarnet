// The Global lens page: writes lens.json with (1) stories from India and the world that touch Kashmir, in every field, and
// (2) the biggest world stories. Free public news feeds only. Plain JavaScript with no Node imports at the top, so a browser test can use it.
import { FEEDS, parseFeed, wideStories, locate, keys, same, shared, SKIP } from '../social/wide.mjs';
import { cleanTitle, TRIVIAL, JK_WORDS } from '../social/lib.mjs';

// Read as well as the general feeds: money, science, health, learning, the Himalaya. They feed only the "affecting Kashmir" part.
export const MORE = [
  ['The Hindu', 'https://www.thehindu.com/business/feeder/default.rss'],
  ['The Hindu', 'https://www.thehindu.com/sci-tech/feeder/default.rss'],
  ['The Hindu', 'https://www.thehindu.com/education/feeder/default.rss'],
  ['The Times of India', 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms'],
  ['Hindustan Times', 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/health/rss.xml'],
  ['BBC', 'https://feeds.bbci.co.uk/news/technology/rss.xml'],
  ['Down To Earth', 'https://www.downtoearth.org.in/feed'],
  ['Dialogue Earth', 'https://dialogue.earth/en/feed/'],
  ['UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml']
];

/* What makes a story matter here. [field, what the headline must say, why it matters]. The first rule that fits wins.
   The "why" lines are fixed and hold only settled, checked facts: nothing is guessed about a single story. */
const IN = '(india|indian|delhi|modi|rupee|asia|himalaya\\w*)';
const both = (a, b) => new RegExp(`(${a}).*(${b})|(${b}).*(${a})`, 'i');
export const RULES = [
  ['water', /indus water|\bindus\b|\bjhelum|\bchenab|kishanganga|ratle|tulbul|baglihar/i, 'The Indus, Jhelum and Chenab all pass through J&K and Ladakh. The 1960 Indus Waters Treaty covers how India and Pakistan use them.'],
  ['security', both('india|indian|delhi|modi|jaishankar|rajnath', 'pakistan\\w*|islamabad|sharif|munir|line of control|\\bloc\\b'), 'J&K lies along the Line of Control, so tension or talks between India and Pakistan are felt here directly.'],
  ['security', both('india|indian|delhi|modi|jaishankar', 'china|chinese|beijing|\\blac\\b|galwan'), 'Ladakh lies along the line with China, so relations between Delhi and Beijing touch its people, trade and roads.'],
  ['nature', /earthquake|magnitude \d|\bquake/i, 'J&K and Ladakh lie on the same Himalayan collision belt, in India\'s highest earthquake zones.', /india|himalaya|nepal|pakistan|afghan|tibet|tajik|hindu kush|uttarakhand|himachal|delhi|kabul|xinjiang/i],
  ['nature', /glacier|glacial|himalaya|hindu kush|snowfall|snow (cover|drought)|western disturbance|permafrost|black carbon/i, 'Kashmir\'s water, orchards and winter tourism depend on snow and glaciers, and a warmer climate is shrinking them.'],
  ['nature', /el ni[nñ]o|la ni[nñ]a/i, 'These Pacific swings can shift winter snow and summer rain over the Himalaya, which feed Kashmir\'s rivers and orchards.', /india|asia|monsoon|pacific|forecast|himalaya|global|world|winter/i],
  ['nature', /climate (change|crisis|summit|finance|talks)|global warming|\bcop ?3\d\b|hottest year|warmest year|emissions/i, 'A warmer climate shrinks the snow and glaciers that Kashmir\'s water, farming and winter tourism depend on.'],
  ['farm', /\bapples?\b(?!.{0,20}(iphone|ios|watch|store|intelligence|ceo|inc\b|mac))(?=.*(import|dut(y|ies)|tariff|grower|orchard|farm|crop|price|fruit))|saffron (crop|farm|grower|price|harvest|import)|walnut|cold storage|horticultur/i, 'J&K grows most of India\'s apples and its saffron and walnuts, so imports, duties and prices reach its growers quickly.'],
  ['trade', both('tariffs?|trade (deal|pact|agreement|talks)|\\bfta\\b|import dut(y|ies)|export(s|ers| dut(y|ies)| curbs| ban)', IN), 'Shawls, carpets, papier-mâché, saffron and walnuts are sold abroad, so tariffs and trade deals change what Kashmir\'s artisans and growers earn.'],
  ['trade', /handicraft|pashmina|cashmere|carpet (weav|export|industr)|artisans?\b/i, 'Handicrafts are one of Kashmir\'s main earners outside farming and tourism.'],
  ['money', /\b(oil|crude|brent|petrol|diesel|lpg|fuel|opec\+?)\b.*(price|cost|supply|output|barrel|surge|fall|rise|jump|drop|cut|hike|shortage)|(price|cost|supply|shortage)\w*.*\b(oil|crude|petrol|diesel|lpg|fuel)\b/i, 'Most goods reach the valley over long mountain routes, so fuel prices feed into what almost everything costs here.'],
  ['money', /\brbi\b|repo rate|\brupee\b|india\w*('s)? (gdp|economy|inflation|growth)|retail inflation|union budget|\bgst\b|gold (price|rate)s?|8th pay commission|small savings/i, 'Loan rates, prices and salaries in J&K follow India\'s economy, so this reaches household budgets and small businesses.'],
  ['learn', both('students?|universit(y|ies)|stud(y|ying) abroad|scholarships?|medical (college|seats?)|\\bmbbs\\b', 'visa|abroad|overseas|foreign|international|iran|bangladesh|russia|kazakhstan|uk\\b|canada|australia|u\\.?s\\.?\\b|germany'), 'Many Kashmiri students study abroad, including medicine in Iran and Bangladesh, so visas, fees and safety there matter to families here.'],
  ['learn', /\bneet\b|\bjee\b|\bcuet\b|\bugc\b|\bnta\b|\bcbse\b|\bupsc\b|\bssc\b|\bncert\b|civil services|national education policy|\bctet\b|\bnet exam/i, 'These national exams and rules apply to students and job seekers in J&K too.'],
  ['work', /h-?1b|work (visa|permit)|migrant workers|gulf (job|worker)|remittance|green card|skilled worker|labour codes?|gig workers|(ai|artificial intelligence).*\b(jobs?|workers|hiring)\b|\bjobs?\b.*\b(ai|artificial intelligence)\b/i, 'Many people from J&K work, or look for work, outside it. Rules and hiring elsewhere decide what is open to them.'],
  ['travel', /\bhajj\b|\bumrah\b|makkah|mecca|medina\b/i, 'Thousands of pilgrims from J&K go for Hajj and Umrah every year, so Saudi rules and flights matter here.'],
  ['travel', both('tourism|tourists?\\b|travel (advisory|warning)|air ?fares?|airlines?|\\bdgca\\b|vande bharat|direct flights?|flight (ban|curbs)', IN), 'Tourism supports many families in the valley. Advisories, flights and fares decide how many visitors come.'],
  ['gulf', /\biran\b|iranian|tehran|hormuz|\buae\b|dubai|saudi|qatar|kuwait|oman\b|gulf (states|countries|nations)/i, 'Many people from J&K work or study in the Gulf and Iran, and the price of oil follows events there.', /\bwar\b|(?<!hunger )strikes?\b|attack|truce|ceasefire|talks|deal|sanction|nuclear|missile|oil|visa|hormuz|evacuat|protest|flights?|airspace/i],
  ['health', /\boutbreak|pandemic|bird flu|h5n1|h1n1|measles|dengue|tuberculosis|\btb\b|antibiotic|superbug|air pollution|cancer (screen|vaccin|drug|treat)|nipah|\bwho\b (says|warns|declares)/i, 'Illness and polluted air cross borders, and J&K\'s hospitals follow the same national health advice and medicine supply.'],
  ['tech', /starlink|satellite internet|\b6g\b|\b5g\b|semiconductor|data protection|deepfake|cyber ?(attack|crime|fraud)|digital arrest|\bupi\b|\bisro\b|social media (ban|rules)|(openai|chatgpt|gemini|artificial intelligence|\bai\b).*(india|school|student|rules?|law|regulat)/i, 'Internet access, AI and online safety shape study, remote work and small online businesses in J&K.']
];
export const FIELDS = [['kashmir', 'Kashmir in the wider press'], ['security', 'Borders and diplomacy'], ['water', 'Rivers and power'], ['nature', 'Climate and nature'], ['farm', 'Farming'], ['trade', 'Trade and crafts'], ['money', 'Prices and economy'],
  ['gulf', 'Gulf and Iran'], ['work', 'Work and migration'], ['learn', 'Education and exams'], ['travel', 'Travel and tourism'], ['health', 'Health'], ['tech', 'Technology']];
// the site's own rule (build.ps1): stories on these topics are shown only when at least two outlets carry them
const SENSITIVE = /encounter|militant|terror|killed|attack|blast|grenade|firing|gunfight|infiltrat|\bied\b|shot dead|abduct|air ?strike|missile/i;
const DULL = /\b(stocks?|shares?|sensex|nifty|ipo|dividend|mutual funds?|quarter(ly)? (results?|profit)|q[1-4]\b|recipe|horoscope|cricket score|t20|odi|test match|ipl|wpl|premier league|box office|actor|actress|film|movie|song|wedding|deals? of the day|discount|sale)\b/i;
const WIDER = /kashmir|\bj&k\b|\bj-k\b|\bladakh|srinagar|\bjammu\b|\bleh\b|kargil|pahalgam|gulmarg/i;

// a story about one far-off state or town is that place's news, not ours; the hill states and Punjab share our roads, rivers and weather
const NEAR = /^(India|Delhi|Himachal Pradesh|Uttarakhand|Punjab)$/;
const LOCAL = /\bMP\b|\bUP\b|\btripura|police (arrest|bust|nab)|arrested|businessman|scammers?|\bgorge\b|skids\b|\bracket\b|\bboy\b|\bgirl\b|district in\b/;
const TOLL = /\bkill(s|ed)?\b|\bdead\b|\bdies\b|death|\btoll\b|bod(y|ies)\b/i, eventOf = t => TOLL.test(t) ? (/avalanche|snow/i.test(t) ? 'snow' : (/flood|cloudburst|landslide|earthquake|blast|\bfire\b/i.exec(t) || [''])[0].toLowerCase()) : '';
export function ruleFor(title) {
  const t = cleanTitle(title);
  const r = RULES.find(([, re, , also]) => re.test(t) && (!also || also.test(t)));
  if (WIDER.test(t)) return { field: r && ['water', 'nature', 'farm', 'trade', 'travel'].includes(r[0]) ? r[0] : 'kashmir', why: null, named: true };
  const at = locate(t);
  if (!r || LOCAL.test(t) || at && at.scope === 'india' && !NEAR.test(at.name)) return null;
  if (r[0] === 'nature' && at && at.scope === 'world' && at.name !== 'China' && !/climate|\bcop\b|emissions|warmest|hottest/i.test(t)) return null;
  return { field: r[0], why: r[2], named: false };
}
// a feed that only repeats its headline has no summary to show
const ledeOf = (t, s) => { const a = cleanTitle(t).toLowerCase(), b = String(s || '').toLowerCase(); return b.length < 40 || b.startsWith(a.slice(0, 40)) && b.length < a.length + 40 ? null : clip(s, 260) };
const clip = (s, n) => { s = String(s || '').trim(); if (s.length <= n) return s; s = s.slice(0, n); return s.slice(0, s.lastIndexOf(' ')).replace(/[\s,;:.–-]+$/, '') + '…' };

/** Stories that touch Kashmir: one entry per event, most widely reported and newest first, a few per field so no field fills the page. */
export function kashmirStories(items, now, { hours = 72, perField = 5, max = 36 } = {}) {
  const L = items.filter(x => now - x.when < hours * 36e5 && x.when <= now + 6e5 && !SKIP.test(x.title) && !/^watch\b|\btop \d+\b/i.test(x.title) && !DULL.test(x.title) && !TRIVIAL.test(x.title) && cleanTitle(x.title).split(' ').length >= 5)
    .map(x => ({ ...x, r: ruleFor(x.title), k: keys(x.title), e: eventOf(x.title) })).filter(x => x.r).sort((a, b) => b.when - a.when);
  const G = [];
  for (const x of L) { const g = G.find(g => g.some(y => same(x.k, y.k)) && shared(x.k, g[0].k) >= 2 || x.r.named && x.e && g[0].r.named && x.e === g[0].e); if (g) g.push(x); else G.push([x]) }
  const out = G.map(g => {
    const outlets = [...new Set(g.map(x => x.source))], head = g[0].e ? g[0] : g.find(x => x.lede) || g[0];   // a toll grows: the newest report leads
    if (SENSITIVE.test(g.map(x => x.title).join(' ')) && outlets.length < 2) return null;
    const links = outlets.map(o => { const x = o === head.source ? head : g.find(y => y.source === o); return { name: o, link: x.link } }).sort((a, b) => (b.name === head.source) - (a.name === head.source));
    return { title: cleanTitle(head.title), lede: ledeOf(head.title, head.lede), field: head.r.field, why: head.r.why, when: new Date(g[0].when).toISOString(), sources: links.slice(0, 6),
      rank: outlets.length * 4 + (head.r.named ? 8 : 0) - (now - g[0].when) / 36e5 * .25 };
  }).filter(Boolean).sort((a, b) => b.rank - a.rank);
  const n = {};
  return out.filter(s => (n[s.field] = (n[s.field] || 0) + 1) <= (s.field === 'kashmir' ? 8 : perField)).slice(0, max).map(({ rank, ...s }) => s);
}
/** The biggest stories: at least three outlets carry each one (the same test as the reels use). */
export function worldStories(items, now) {
  // a very big event brings many headlines: at most three that name the same person or place
  const names = {}, fresh = s => { const N = [...new Set((cleanTitle(s.title).split(' ').slice(1).join(' ').match(/\b[A-Z][a-z]{3,}/g) || []))]; if (N.some(w => names[w] >= 3)) return false; N.forEach(w => names[w] = (names[w] || 0) + 1); return true };
  const n = { india: 0, subcontinent: 0, world: 0 }, cap = { india: 10, subcontinent: 6, world: 16 };
  return wideStories(items, now, { minOutlets: 3, hours: 36 }).map(s => { const at = locate(s.title); return at ? { ...s, scope: at.scope, at } : s }).filter(s => fresh(s) && ++n[s.scope] <= cap[s.scope])
    .map(s => ({ title: cleanTitle(s.title), lede: s.sources.map(x => ledeOf(s.title, x.lede)).find(Boolean) || null, scope: s.scope, place: s.at.name, when: s.latest, outlets: s.sources.length, sources: s.sources.slice(0, 6).map(x => ({ name: x.name, link: x.link })) }));
}

export async function build(fetchFn = fetch, now = Date.now(), log = () => {}) {
  const read = async L => (await Promise.all(L.map(async ([name, url]) => {
    try {
      const r = await fetchFn(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ChinarNet/1.0)' }, signal: AbortSignal.timeout(20e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return parseFeed(await r.text(), name);
    } catch (e) { log('feed left out:', name, e.message); return [] }
  }))).flat();
  const [main, more] = await Promise.all([read(FEEDS), read(MORE)]);
  if (main.length < 60) return null;   // most feeds failed: keep the last file rather than an empty page
  const seen = new Set(), all = [...main, ...more].filter(x => !seen.has(x.link) && seen.add(x.link));
  return { at: new Date(now).toISOString(), outlets: new Set(all.map(x => x.source)).size, read: all.length, fields: FIELDS, kashmir: kashmirStories(all, now), world: worldStories(main, now) };
}

if (typeof process !== 'undefined' && process.argv && /lens\.mjs$/.test(process.argv[1] || '')) {
  const { writeFileSync } = await import('node:fs');
  const d = await build(fetch, Date.now(), console.log);
  if (d) { writeFileSync('lens.json', JSON.stringify(d)); console.log(`lens.json: ${d.kashmir.length} for Kashmir, ${d.world.length} big stories, from ${d.read} reports`) }
  else console.log('Too few feeds answered: lens.json left as it was');
}
