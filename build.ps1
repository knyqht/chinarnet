# ChinarNet data builder.
# Gathers Kashmir news, weather, road reports, official reports and global
# education and employment developments from free sources,
# removes duplicates and low-quality items, rates how trustworthy each story is,
# and writes everything to data.json for the app page to show.
# Works in Windows PowerShell 5.1 and PowerShell 7 (GitHub Actions).

$ErrorActionPreference = 'Continue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$now = [DateTimeOffset]::UtcNow

# ---------- 1. Sources you can edit ----------

# News searches (Google News RSS, free). cat = the section each search fills.
$searches = @(
  @{ cat = 'news';    q = 'Kashmir when:2d' },
  @{ cat = 'news';    q = 'Srinagar when:2d' },
  @{ cat = 'roads';   q = '("Jammu-Srinagar" OR "Srinagar-Jammu" OR "Mughal Road" OR Zojila OR "Srinagar-Leh" OR Sinthan OR "NH-44") when:4d' },
  @{ cat = 'weather'; q = 'Kashmir (weather OR snowfall OR snow OR MeT OR avalanche OR "cold wave" OR "Chillai Kalan") when:3d' },
  @{ cat = 'agri';    q = 'Kashmir (apple OR horticulture OR saffron OR orchard OR mandi OR agriculture OR farmers OR walnut) when:6d' },
  @{ cat = 'agri';    q = '("Agriculture Department" OR "Horticulture Department" OR SKUAST OR "Krishi Vigyan Kendra" OR "agro advisory" OR "crop advisory") Kashmir when:6d' },
  @{ cat = 'education';  q = 'Kashmir (JKBOSE OR "Kashmir University" OR "Cluster University" OR "School Education" OR admission OR scholarship OR NEET OR "class 10" OR "class 12" OR college OR students) when:5d' },
  @{ cat = 'employment'; q = 'Kashmir (JKSSB OR recruitment OR jobs OR vacancies OR "Mission YUVA" OR entrepreneur OR startup OR "self-employment" OR "job fair" OR JKEDI OR unemployment) when:6d' },
  @{ cat = 'employment'; q = '(Kashmir OR "J&K") (startup OR start-up OR entrepreneur OR "self-employed" OR "self employment" OR PMEGP OR "Mission YUVA" OR JKEDI OR "women entrepreneurs" OR incubation) when:7d' },
  @{ cat = 'life';    q = 'Kashmir (KPDCL OR "power supply" OR curtailment OR "water supply" OR ration OR hospital OR "Smart City" OR SMC) when:4d' }
)

# Developments young people in J&K can learn from: startups, self-employment, AI and cyber careers,
# Kashmir's own modern market, and education. Ideas and ways forward, not plain unemployment news.
# topic: startup | selfemp | ai | cyber | kmarket | edu  (cat stays employment/education for the website's Global lens)
$globalSearches = @(
  @{ cat = 'employment'; topic = 'startup'; q = '(startup OR "start-up" OR founders OR "business model" OR "small business") (idea OR launches OR raises OR rural OR youth OR village OR "low-cost" OR bootstrapped) when:7d' },
  @{ cat = 'employment'; topic = 'startup'; q = '(India OR Indian) (startup OR entrepreneur) ("tier-2" OR "tier 2" OR "small town" OR women OR farmers OR students OR agritech OR D2C) when:7d' },
  @{ cat = 'employment'; topic = 'startup'; q = '("business idea" OR "startup idea" OR "started a business" OR "turned her" OR "turned his" OR "from village" OR "rural entrepreneur" OR "young entrepreneur" OR "women entrepreneurs") when:7d' },
  @{ cat = 'employment'; topic = 'selfemp'; q = '(freelancing OR freelancers OR "self-employed" OR "self-employment" OR "side hustle" OR "creator economy" OR "home-based" OR "self-help group" OR SHG OR "small business owners" OR MSME) when:7d' },
  @{ cat = 'employment'; topic = 'ai';      q = '(AI OR "artificial intelligence" OR "generative AI") (jobs OR careers OR skills OR freelancers OR "new roles" OR upskilling OR reskilling) (how OR learn OR training OR courses OR demand) when:7d' },
  @{ cat = 'employment'; topic = 'cyber';   q = '(cybersecurity OR "cyber security" OR "ethical hacking") (jobs OR careers OR skills OR training OR workforce OR talent OR certification) when:7d' },
  @{ cat = 'employment'; topic = 'kmarket'; q = '(Kashmir OR "J&K" OR "Jammu and Kashmir") (startup OR entrepreneur OR "e-commerce" OR agritech OR "food processing" OR "IT park" OR export OR handicraft OR saffron OR "high-density" OR horticulture OR homestay) (youth OR market OR business OR unit OR young) when:7d' },
  @{ cat = 'education';  topic = 'edu';     q = '(education OR universities OR schools) (AI OR "online learning" OR skills OR "higher education" OR edtech) (report OR study OR policy) when:7d' }
)
# plain bad-news about jobs (layoffs, unemployment rates elsewhere) is left out: only J&K's own figures are kept
$jobsGloom = 'unemploy|jobless|layoffs?|laid off|job cuts?|job losses|lose (their )?jobs|retrench|redundanc|hiring freeze|out of work'
$jkWords = 'Kashmir|J&K|Jammu|Ladakh|Srinagar'
$globalTrusted = 'Reuters|BBC|Brookings|Pew Research|McKinsey|Deloitte|PwC|Nature|Science|Scroll|ThePrint|The Print|Down To Earth|India Today|NDTV|Deccan Herald|The Wire|Times of India|The Times of India|Global Entrepreneurship Monitor|Babson|Chronicle of Higher Education|University World News|The Conversation|Devex|UNICEF|United Nations|UN News|IMF|Nikkei|South China Morning Post|Rest of World|The Guardian|Bloomberg|Financial Times|The Economist|World Economic Forum|UNESCO|ILO|International Labour|World Bank|OECD|Associated Press|AP News|CNBC|Forbes|Al Jazeera|The Hindu|Indian Express|Hindustan Times|Mint|Livemint|Economic Times|Business Standard|Times Higher Education|Inside Higher Ed|EdSurge|Harvard Business Review|MIT Technology Review|NPR|The New York Times|Washington Post|Fortune|Axios|TechCrunch|Inc42|YourStory|Entrackr|Moneycontrol|Financial Express|The Hindu BusinessLine|BusinessLine|Business Today|Wired|WIRED|The Verge|VentureBeat|Fast Company|Inc\.|Entrepreneur|Business Insider|Sifted|ZDNET|ZDNet|Dark Reading|CSO Online|SecurityWeek|The Record|Infosecurity Magazine|Analytics India Magazine|Greater Kashmir|Rising Kashmir|Kashmir Observer|Daily Excelsior|Kashmir Life|Kashmir Times|State Times|PIB|Press Information Bureau'

# World Bank indicators: India compared with the world (free, no key).
$wbIndicators = @(
  @{ id = 'SL.UEM.1524.ZS'; cls = 'employment'; name = 'Youth unemployment (ages 15-24)'; unit = '%' },
  @{ id = 'SL.EMP.SELF.ZS'; cls = 'employment'; name = 'Self-employed, share of all workers'; unit = '%' },
  @{ id = 'SL.TLF.CACT.FE.ZS'; cls = 'employment'; name = 'Women in the labour force'; unit = '%' },
  @{ id = 'SE.TER.ENRR'; cls = 'education'; name = 'College enrolment (gross)'; unit = '%' },
  @{ id = 'IT.NET.USER.ZS'; cls = 'education'; name = 'People using the internet'; unit = '%' }
)

# How much each source is trusted. Anything not listed counts as "other".
$tiers = @{
  official = @('J&K Information Department','News On AIR','All India Radio','PIB','Press Information Bureau','DD News','DD India','Prasar Bharati')
  local    = @('Greater Kashmir','Kashmir Observer','Rising Kashmir','Daily Excelsior','Kashmir Life','Kashmir Reader','Kashmir Times','State Times','The Kashmir Monitor','Kashmir Monitor','Kashmir Images','The Kashmir Images','Early Times','Kashmir Vision','Brighter Kashmir','Kashmir News Observer')
  national = @('The Hindu','The Indian Express','Indian Express','Hindustan Times','The Times of India','Times of India','NDTV','India Today','The Tribune','Tribune India','The Economic Times','Economic Times','Business Standard','Mint','Livemint','Deccan Herald','ThePrint','The Print','Scroll.in','Scroll','Press Trust of India','PTI','ANI News','ANI','Down To Earth','The Wire','Outlook India','Moneycontrol','Frontline','The Hindu BusinessLine','Financial Express','The Statesman','Deccan Chronicle','The New Indian Express','News18','Zee News','ETV Bharat','Devdiscourse','Lokmat Times','UNI India','IANS')
}
$tierScore = @{ official = 90; local = 75; national = 70; other = 40 }

# Newspapers' own feeds. These carry photos, which Google News does not.
$feeds = @(
  @{ name = 'Greater Kashmir';     url = 'https://www.greaterkashmir.com/feed/' },
  @{ name = 'Rising Kashmir';      url = 'https://www.risingkashmir.com/feed' },
  @{ name = 'Kashmir Observer';    url = 'https://kashmirobserver.net/feed/' },
  @{ name = 'Kashmir Life';        url = 'https://kashmirlife.net/feed/' },
  @{ name = 'Free Press Kashmir';  url = 'https://freepresskashmir.news/feed/' },
  @{ name = 'The Kashmir Monitor'; url = 'https://www.thekashmirmonitor.net/feed/' },
  @{ name = 'Kashmir Reader';      url = 'https://kashmirreader.com/feed/' },
  @{ name = 'State Times';         url = 'https://www.statetimes.in/feed/' }
)
$tiers.local += 'Free Press Kashmir'

# Weather: every district of Jammu and Kashmir, plus hill stations and Ladakh.
$places = @(
  @{ name = 'Srinagar';  group = 'Kashmir'; lat = 34.084; lon = 74.797 },
  @{ name = 'Budgam';    group = 'Kashmir'; lat = 34.021; lon = 74.718 },
  @{ name = 'Ganderbal'; group = 'Kashmir'; lat = 34.227; lon = 74.775 },
  @{ name = 'Baramulla'; group = 'Kashmir'; lat = 34.198; lon = 74.364 },
  @{ name = 'Kupwara';   group = 'Kashmir'; lat = 34.526; lon = 74.255 },
  @{ name = 'Bandipora'; group = 'Kashmir'; lat = 34.419; lon = 74.655 },
  @{ name = 'Pulwama';   group = 'Kashmir'; lat = 33.872; lon = 74.895 },
  @{ name = 'Shopian';   group = 'Kashmir'; lat = 33.718; lon = 74.834 },
  @{ name = 'Kulgam';    group = 'Kashmir'; lat = 33.645; lon = 75.019 },
  @{ name = 'Anantnag';  group = 'Kashmir'; lat = 33.731; lon = 75.149 },
  @{ name = 'Jammu';     group = 'Jammu';   lat = 32.727; lon = 74.857 },
  @{ name = 'Samba';     group = 'Jammu';   lat = 32.563; lon = 75.120 },
  @{ name = 'Kathua';    group = 'Jammu';   lat = 32.386; lon = 75.517 },
  @{ name = 'Udhampur';  group = 'Jammu';   lat = 32.916; lon = 75.142 },
  @{ name = 'Reasi';     group = 'Jammu';   lat = 33.081; lon = 74.832 },
  @{ name = 'Ramban';    group = 'Jammu';   lat = 33.245; lon = 75.193 },
  @{ name = 'Doda';      group = 'Jammu';   lat = 33.146; lon = 75.548 },
  @{ name = 'Kishtwar';  group = 'Jammu';   lat = 33.314; lon = 75.767 },
  @{ name = 'Rajouri';   group = 'Jammu';   lat = 33.379; lon = 74.308 },
  @{ name = 'Poonch';    group = 'Jammu';   lat = 33.773; lon = 74.093 },
  @{ name = 'Gulmarg';   group = 'Hill stations'; lat = 34.050; lon = 74.380 },
  @{ name = 'Pahalgam';  group = 'Hill stations'; lat = 34.010; lon = 75.320 },
  @{ name = 'Sonamarg';  group = 'Hill stations'; lat = 34.300; lon = 75.290 },
  @{ name = 'Gurez';     group = 'Hill stations'; lat = 34.630; lon = 74.840 },
  @{ name = 'Banihal';   group = 'Hill stations'; lat = 33.430; lon = 75.200 },
  @{ name = 'Leh';       group = 'Ladakh';  lat = 34.153; lon = 77.577 },
  @{ name = 'Kargil';    group = 'Ladakh';  lat = 34.554; lon = 76.135 }
)

# Roads to watch (id matches roads.geojson), and the words that identify each in headlines.
$roads = @(
  @{ id = 'nh44';    name = 'Srinagar-Jammu highway (NH-44)'; keys = 'jammu-srinagar|srinagar-jammu|nh-44|nh 44|national highway|banihal|ramban|navyug' },
  @{ id = 'mughal';  name = 'Mughal Road'; keys = 'mughal road' },
  @{ id = 'zojila';  name = 'Srinagar-Leh road (Zojila)'; keys = 'zojila|srinagar-leh|leh highway' },
  @{ id = 'sinthan'; name = 'Sinthan Top road'; keys = 'sinthan' }
)

# Official reports with fixed web addresses. The builder checks when each was last updated.
$reports = @(
  @{ cat = 'agri'; org = 'IMD MeT Centre Srinagar'; title = 'Agromet advisory for farmers'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/agromet.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Daily weather bulletin'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/daily.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'District forecast and warnings'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/state.pdf' },
  @{ cat = 'roads';   org = 'IMD MeT Centre Srinagar'; title = 'Highway weather forecast'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/high_way.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Rainfall and snowfall report'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/rainfall.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Extended range forecast'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/srf.pdf' }
)
$reportLinks = @(
  @{ cat = 'agri'; org = 'J&K Agriculture Department'; title = 'Circulars and orders'; url = 'https://agriculture.jk.gov.in/CommonForms/frm_CircularDisplay.aspx' },
  @{ cat = 'agri'; org = 'SKUAST-Kashmir'; title = 'University news and advisories'; url = 'https://www.skuastkashmir.ac.in/' },
  @{ cat = 'weather'; org = 'IMD'; title = 'District-wise warnings for J&K'; url = 'https://mausam.imd.gov.in/imd_latest/contents/districtwise-warning_mc.php?id=18' },
  @{ cat = 'education'; org = 'JKBOSE'; title = 'Board exams, date sheets and results'; url = 'https://jkbose.nic.in/' },
  @{ cat = 'education'; org = 'University of Kashmir'; title = 'Notifications, admissions and results'; url = 'https://www.kashmiruniversity.net/' },
  @{ cat = 'education'; org = 'Government of India'; title = 'SWAYAM: free online courses with certificates'; url = 'https://swayam.gov.in/' },
  @{ cat = 'employment'; org = 'JKSSB'; title = 'Government job notifications'; url = 'https://jkssb.nic.in/' },
  @{ cat = 'employment'; org = 'J&K Labour and Employment'; title = 'Mission YUVA: loans and support to start a business'; url = 'https://missionyuva.jk.gov.in/' },
  @{ cat = 'employment'; org = 'JKEDI'; title = 'Entrepreneurship training and schemes'; url = 'https://jkedi.org/' },
  @{ cat = 'employment'; org = 'Government of India'; title = 'National Career Service: jobs and counselling'; url = 'https://www.ncs.gov.in/' },
  @{ cat = 'news'; org = 'J&K Information Department'; title = 'Official government press releases'; url = 'https://dipr.jk.gov.in/' }
)

# Headlines matching these are treated as low quality and filtered out.
$junk = 'you won.?t believe|shocking|viral video|\bwatch:|horoscope|astrolog|in pics|in photos|photos:|quiz|net worth|box office|kashmir files|bigg boss|^opinion|\| opinion|editorial|explained in \d|top \d+ (places|things)|honeymoon package|tour package|best time to visit|itinerary'
# Stories on these topics are shown only when official or confirmed by 2+ trusted sources.
$sensitive = 'encounter|militant|terrorist|terror|killed|attack|blast|grenade|firing|gunfight|infiltrat|ied\b|shot dead|abduct'

# ---------- 2. Helpers ----------

$stop = @('kashmir','kashmirs','jammu','srinagar','valley','says','said','with','from','after','over','amid','into','this','that','will','have','their','more','than','news','today','latest','also','about','under','been','were','what','when','where','which','while','would','could','should','india','indian','govt','government','officials','official')

function Get-Tokens([string]$text) {
  $words = ($text.ToLower() -replace '[^a-z0-9 ]', ' ') -split '\s+'
  $set = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($w in $words) { if ($w.Length -ge 4 -and $stop -notcontains $w) { [void]$set.Add($w) } }
  return ,$set
}

function Get-Similarity($a, $b) {
  if ($a.Count -eq 0 -or $b.Count -eq 0) { return 0 }
  $shared = 0
  foreach ($w in $a) { if ($b.Contains($w)) { $shared++ } }
  if ($shared -lt 2) { return 0 }
  return $shared / ($a.Count + $b.Count - $shared)
}

function Get-Tier([string]$source) {
  foreach ($t in @('official','local','national')) {
    foreach ($s in $tiers[$t]) { if ($source -ieq $s) { return $t } }
  }
  return 'other'
}

function Save-Json($obj, [string]$name) {
  $json = $obj | ConvertTo-Json -Depth 10 -Compress
  [IO.File]::WriteAllText((Join-Path $here $name), $json, (New-Object Text.UTF8Encoding $false))
}

function Get-Text([string]$url) {
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -UserAgent 'Mozilla/5.0 (compatible; ChinarNet news reader)'
  $ms = New-Object IO.MemoryStream
  $r.RawContentStream.Position = 0
  $r.RawContentStream.CopyTo($ms)
  return [Text.Encoding]::UTF8.GetString($ms.ToArray())
}

function Get-Lede([string]$html) {
  if (-not $html) { return $null }
  $s = [Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode(($html -replace '<[^>]+>', ' ')))
  # Regex escapes (\u....) keep this file plain ASCII, which PowerShell reads the same everywhere.
  $s = ($s -replace '(?i)the post .{0,200}? appeared first on .*$', '' -replace '(?i)\[(?:&#8230;|\u2026|\.\.\.)\]|continue reading.*$|read more.*$', '' -replace '\s+', ' ').Trim()
  $s = $s -replace '^(?:Kashmir, Observer,[^.]*?Latest News\s+)', ''
  $s = $s -replace '^(?:[A-Z][A-Za-z ,]{2,40}?(?:,\s*[A-Z][a-z]{2,9}\.?\s*\d{1,2}(?:,\s*\d{4})?)?\s*[:\-\u2013\u2014]\s+)', ''
  if ($s.Length -lt 60) { return $null }
  # Whole sentences only, at most about 340 characters.
  $s = $s -replace '(\d)\.\s+(\d)', '$1.$2'
  if ($s.Length -le 340 -and $s -match '[.!?]["\u201D\u2019]?$') { return $s }
  $ends = [regex]::Matches($s, '(?<!\b(?:Dr|No|Nos|Mr|Mrs|Ms|Rs|St|Lt|Col|Gen|Prof|Sh|Smt|Er|vs|Vs|Hon|Govt|Dept|Jr|Sr|[A-Z]))[.!?]["\u201D\u2019]?(?=\s+[A-Z"\u201C\u2018]|\s*$)')
  $cut = -1
  foreach ($e in $ends) { $p = $e.Index + $e.Length; if ($p -le 340) { $cut = $p; if ($p -ge 160) { break } } }
  if ($cut -ge 80) { return $s.Substring(0, $cut).Trim() }
  $w = $s.Substring(0, [Math]::Min(320, $s.Length))
  return ($w.Substring(0, $w.LastIndexOf(' ')).TrimEnd(',;: ') + [char]0x2026)
}

function Get-ImageFromXml([string]$xml) {
  $m = [regex]::Match($xml, '<(?:media:content|media:thumbnail|enclosure)[^>]*\burl="([^"]+)"')
  if ($m.Success -and $m.Groups[1].Value -match '(?i)\.(jpe?g|png|webp)') { return $m.Groups[1].Value }
  $dec = [Net.WebUtility]::HtmlDecode($xml)
  foreach ($im in [regex]::Matches($dec, '<img[^>]+src=["'']([^"'']+)["'']')) {
    $u = $im.Groups[1].Value
    if ($u -match '(?i)^https?://' -and $u -match '(?i)\.(jpe?g|png|webp)' -and $u -notmatch '(?i)gravatar|s\.w\.org|emoji|pixel|logo|avatar|1x1') { return $u }
  }
  return $null
}

# Photos found on earlier runs, so each article page is only visited once.
$oldImages = @{}
$oldLedes = @{}
$prev = Join-Path $here 'data.json'
if (Test-Path $prev) {
  try {
    $pd = [IO.File]::ReadAllText($prev, [Text.Encoding]::UTF8) | ConvertFrom-Json
    $oldSeason = $pd.season
    foreach ($s in @($pd.stories)) {
      if ($s.image) { foreach ($x in @($s.sources)) { $oldImages[[string]$x.link] = $s.image.url } }
      foreach ($x in @($s.sources)) { if ($x.lede) { $oldLedes[[string]$x.link] = $x.lede } }
    }
  } catch { }
}

# ---------- 3. Gather news ----------

$raw = New-Object System.Collections.Generic.List[object]
$fetchErrors = New-Object System.Collections.Generic.List[string]

# Newspapers' own feeds first, so their photos and direct links win over Google News copies.
foreach ($f in $feeds) {
  try {
    [xml]$x = Get-Text $f.url
    foreach ($it in @($x.rss.channel.item)) {
      if ($null -eq $it) { continue }
      $node = { param($n) $e = $it.SelectSingleNode($n); if ($e) { $e.InnerText.Trim() } else { '' } }
      $title = [Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode((& $node 'title'))).Trim()
      if (-not $title) { continue }
      try { $when = [DateTimeOffset]::Parse((& $node 'pubDate')) } catch { $when = $now }
      $raw.Add([pscustomobject]@{ title = $title; source = $f.name; domain = (([uri]$f.url).Host -replace '^www\.', ''); link = (& $node 'link'); when = $when; cat = 'news'; image = (Get-ImageFromXml $it.OuterXml); lede = (Get-Lede (& $node 'description')) })
    }
  } catch { $fetchErrors.Add("feed $($f.name): $($_.Exception.Message)") }
}

# Official press releases from the J&K Information Department (DIPR), straight from its website.
$diprName = 'J&K Information Department'
try {
  $dh = Get-Text 'https://dipr.jk.gov.in/OPR'
  $drows = [regex]::Matches($dh, '(?s)<tr>\s*<td[^>]*>.*?href="(Prnv\?n=\d+)".*?lbl_e_title[^>]*>([^<]*)<.*?lbl_pr_date">([^<]*)<.*?lbl_districtname">([^<]*)<')
  foreach ($dr in $drows) {
    $dt = [Net.WebUtility]::HtmlDecode($dr.Groups[2].Value).Trim()
    if (@($dt -split '\s+').Count -lt 5) { continue }
    $dlink = 'https://dipr.jk.gov.in/' + $dr.Groups[1].Value
    try { $dday = [DateTimeOffset]::ParseExact($dr.Groups[3].Value.Trim() + ' +05:30', 'dd/MM/yyyy zzz', [Globalization.CultureInfo]::InvariantCulture) } catch { continue }
    $dwhen = $dday.AddHours(18); if ($dwhen -gt $now) { $dwhen = $now }
    $dlede = $null
    if ($oldLedes.ContainsKey($dlink)) { $dlede = $oldLedes[$dlink] }
    elseif (($now - $dday).TotalDays -lt 3) {
      try {
        $dp = Get-Text $dlink
        $dm = [regex]::Match($dp, '(?s)id="lbl_PRDescription"[^>]*>(.*?)</span>')
        if ($dm.Success) {
          $dbody = ([regex]::Replace($dm.Groups[1].Value, '<[^>]+>', ' ') -replace '\s+', ' ').Trim()
          $dbody = [Net.WebUtility]::HtmlDecode($dbody)
          if ($dbody.StartsWith($dt)) { $dbody = $dbody.Substring($dt.Length).Trim() }
          $dlede = Get-Lede $dbody
        }
      } catch { }
    }
    $raw.Add([pscustomobject]@{ title = $dt; source = $diprName; domain = 'dipr.jk.gov.in'; link = $dlink; when = $dwhen; cat = 'news'; image = $null; lede = $dlede; district = ($dr.Groups[4].Value -replace '\s+', ' ').Trim() })
  }
} catch { $fetchErrors.Add("DIPR press releases: $($_.Exception.Message)") }

foreach ($s in $searches) {
  Start-Sleep -Seconds 2
  $url ='https://news.google.com/rss/search?q=' + [uri]::EscapeDataString($s.q) + '&hl=en-IN&gl=IN&ceid=IN:en'
  try {
    $items = @(Invoke-RestMethod -Uri $url -TimeoutSec 40)
    foreach ($it in $items) {
      if ($null -eq $it.title) { continue }
      if ($it.source -is [string]) { $src = $it.source; $dom = $null } else { $src = [string]$it.source.'#text'; try { $dom = ([uri][string]$it.source.url).Host -replace '^www\.', '' } catch { $dom = $null } }
      $title = [string]$it.title
      $cut = $title.LastIndexOf(' - ')
      if ($cut -gt 20) { $title = $title.Substring(0, $cut) }
      try { $when = [DateTimeOffset]::Parse([string]$it.pubDate) } catch { $when = $now }
      $raw.Add([pscustomobject]@{ title = $title.Trim(); source = $src.Trim(); domain = $dom; link = [string]$it.link; when = $when; cat = $s.cat; image = $null; lede = $null })
    }
  } catch { $fetchErrors.Add("news '$($s.q)': $($_.Exception.Message)") }
}

$fetched = $raw.Count
$lowQuality = 0
$tooOld = 0
$seen = @{}
$clean = New-Object System.Collections.Generic.List[object]
foreach ($r in $raw) {
  $key = ($r.title.ToLower() -replace '[^a-z0-9]', '')
  if ($seen.ContainsKey($key)) {
    # Same headline twice: keep the first, but take the section from a topic search.
    if ($r.cat -ne 'news' -and $seen[$key] -is [psobject]) { $seen[$key].cat = $r.cat }
    continue
  }
  $seen[$key] = $true
  if (($now - $r.when).TotalDays -gt 6) { $tooOld++; continue }
  if ($r.title -imatch $junk) { $lowQuality++; continue }
  if (@($r.title -split '\s+').Count -lt 5) { $lowQuality++; continue }
  if ($r.source -ne $diprName -and $r.title -notmatch '(?i)kashmir|srinagar|jammu|j&k|\bjk\b|gulmarg|pahalgam|sonamarg|baramulla|anantnag|sopore|shopian|pulwama|kupwara|budgam|ganderbal|bandipora|kulgam|zojila|mughal road|banihal|ladakh|gurez|pampore|dal lake|samba|kathua|udhampur|reasi|ramban|doda|kishtwar|rajouri|poonch|handwara|tral|awantipora|bijbehara|qazigund|uri\b|kargil|\bleh\b|skuast|kpdcl|jkssb|jkbose|lg sinha|omar abdullah') { $lowQuality++; continue }
  $seen[$key] = $r
  $clean.Add($r)
}
$exactDuplicates = $fetched - $seen.Count

# ---------- 4. Group the same story from different sources ----------

$catOrder = @{ roads = 1; weather = 2; agri = 3; education = 4; employment = 5; life = 6; news = 7 }
$clusters = New-Object System.Collections.Generic.List[object]
foreach ($r in ($clean | Sort-Object { $_.when } -Descending)) {
  $tok = Get-Tokens $r.title
  $match = $null
  foreach ($c in $clusters) {
    if ((Get-Similarity $tok $c.tokens) -ge 0.34) { $match = $c; break }
  }
  if ($null -eq $match) {
    $match = [pscustomobject]@{ tokens = $tok; items = (New-Object System.Collections.Generic.List[object]); cat = $r.cat }
    $clusters.Add($match)
  }
  $match.items.Add($r)
  if ($catOrder[$r.cat] -lt $catOrder[$match.cat]) { $match.cat = $r.cat }
}

$stories = New-Object System.Collections.Generic.List[object]
$held = 0
foreach ($c in $clusters) {
  $bySource = @{}
  foreach ($i in $c.items) { if (-not $bySource.ContainsKey($i.source)) { $bySource[$i.source] = $i } }
  $srcs = @($bySource.Values | ForEach-Object {
    $t = Get-Tier $_.source
    $ld = $_.lede; if (-not $ld -and $oldLedes.ContainsKey([string]$_.link)) { $ld = $oldLedes[[string]$_.link] }
    [pscustomobject]@{ name = $_.source; tier = $t; score = $tierScore[$t]; link = $_.link; title = $_.title; when = $_.when; lede = $ld; domain = $_.domain }
  } | Sort-Object score, when -Descending)
  $trusted = @($srcs | Where-Object { $_.score -ge 70 })
  $hasOfficial = @($srcs | Where-Object { $_.tier -eq 'official' }).Count -gt 0

  if ($hasOfficial) { $label = 'official' }
  elseif ($trusted.Count -ge 2) { $label = 'corroborated' }
  elseif ($trusted.Count -eq 1) { $label = 'reported' }
  else { $label = 'unverified' }

  $lead = $srcs[0]
  $isSensitive = $lead.title -imatch $sensitive
  if ($isSensitive -and $label -ne 'official' -and $label -ne 'corroborated') { $held++; continue }

  $score = $lead.score + [Math]::Min(24, 8 * [Math]::Max(0, $trusted.Count - 1))
  $latest = ($srcs | Sort-Object when -Descending)[0].when
  $first = ($srcs | Sort-Object when)[0].when

  # Re-sort general news into a better section using its words.
  $cat = $c.cat
  if ($cat -eq 'news') {
    if ($lead.title -imatch 'highway|mughal road|zojila|traffic|nh-44|navyug|banihal tunnel|flight|airport') { $cat = 'roads' }
    elseif ($lead.title -imatch 'snow|rain|weather|cold|temperature|avalanche|met office|minus|sub-zero|fog') { $cat = 'weather' }
    elseif ($lead.title -imatch 'apple|orchard|horticultur|saffron|farmer|agricultur|mandi|walnut|crop|fruit|sericulture|livestock|sheep|fisheries|dairy') { $cat = 'agri' }
    elseif ($lead.title -imatch 'jkssb|recruit|vacanc|\bjobs?\b|employment|unemploy|entrepreneur|startup|start-up|self-employ|mission yuva|jkedi|job fair|skill|placement|loan scheme') { $cat = 'employment' }
    elseif ($lead.title -imatch 'exam|admission|jkbose|university|school|college|student|scholarship|teacher|education|neet|syllabus|result|degree|nep\b|class 1[02]') { $cat = 'education' }
    elseif ($lead.title -imatch 'power|electricity|kpdcl|water supply|hospital|ration|smart city|sanitation|traffic advisory') { $cat = 'life' }
  }

  # A photo from any outlet in the group, credited to that outlet.
  $image = $null
  $withImg = @($c.items | Where-Object { $_.image } | Select-Object -First 1)
  if ($withImg.Count) { $image = [pscustomobject]@{ url = $withImg[0].image; credit = $withImg[0].source; link = $withImg[0].link } }
  else {
    foreach ($i in $c.items) { if ($oldImages.ContainsKey([string]$i.link)) { $image = [pscustomobject]@{ url = $oldImages[[string]$i.link]; credit = $i.source; link = $i.link }; break } }
  }

  $stories.Add([pscustomobject]@{
    title = $lead.title
    image = $image
    link = $lead.link
    cat = $cat
    label = $label
    score = $score
    sensitive = [bool]$isSensitive
    first = $first.ToUniversalTime().ToString('o')
    latest = $latest.ToUniversalTime().ToString('o')
    sources = @($srcs | ForEach-Object { [pscustomobject]@{ name = $_.name; tier = $_.tier; link = $_.link; title = $_.title; lede = $_.lede; logo = $_.domain } })
  })
}
$merged = $clean.Count - $clusters.Count

# For top stories still without a photo, read the article page's preview image (limited per run).
$looked = 0
foreach ($s in ($stories | Sort-Object score, latest -Descending)) {
  if ($looked -ge 35) { break }
  $needLede = -not @($s.sources | Where-Object { $_.lede }).Count
  if ($s.image -and -not $needLede) { continue }
  $direct = @($s.sources | Where-Object { $_.link -notmatch 'news\.google\.com' } | Select-Object -First 1)
  if (-not $direct.Count) { continue }
  $looked++
  try {
    $html = Get-Text $direct[0].link
    $m = [regex]::Match($html, '<meta[^>]+(?:property|name)=["''](?:og:image|twitter:image)["''][^>]+content=["'']([^"'']+)["'']')
    if (-not $m.Success) { $m = [regex]::Match($html, '<meta[^>]+content=["'']([^"'']+)["''][^>]+(?:property|name)=["'']og:image["'']') }
    $dm = [regex]::Match($html, '<meta[^>]+(?:property|name)=["''](?:og:description|description)["''][^>]+content=["'']([^"'']+)["'']')
    if ($needLede -and $dm.Success) { $direct[0].lede = Get-Lede $dm.Groups[1].Value }
    if (-not $s.image -and $m.Success -and $m.Groups[1].Value -match '^https?://' -and $m.Groups[1].Value -notmatch '(?i)logo|default') {
      $s.image = [pscustomobject]@{ url = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value); credit = $direct[0].name; link = $direct[0].link }
    }
  } catch { }
}

# Each outlet's site icon, downloaded once into logos/ so readers load it from this site.
$logoDir = Join-Path $here 'logos'
if (-not (Test-Path $logoDir)) { New-Item -ItemType Directory -Path $logoDir | Out-Null }
$newLogos = 0
foreach ($s in $stories) {
  foreach ($lx in @($s.sources)) {
    $d = [string]$lx.logo
    if (-not $d -or $d -notmatch '^[a-z0-9.-]+\.[a-z]{2,}$' -or $d -match 'news\.google\.com') { $lx.logo = $null; continue }
    $file = Join-Path $logoDir "$d.png"
    $miss = Join-Path $logoDir "$d.none"
    if (-not (Test-Path $file) -and -not (Test-Path $miss) -and $newLogos -lt 40) {
      $newLogos++
      try { Invoke-WebRequest -Uri "https://www.google.com/s2/favicons?domain=$d&sz=128" -OutFile $file -UseBasicParsing -TimeoutSec 20 -UserAgent 'Mozilla/5.0 (compatible; ChinarNet news reader)' }
      catch { if (Test-Path $file) { Remove-Item $file }; [IO.File]::WriteAllText($miss, '') }
    }
    if (-not (Test-Path $file)) { $lx.logo = $null }
  }
}

# ---------- 5. Road status from the latest reports ----------

$roadOut = New-Object System.Collections.Generic.List[object]
foreach ($rd in $roads) {
  $hits = @($stories | Where-Object { $_.title -imatch $rd.keys } | Sort-Object latest -Descending)
  $status = 'unknown'; $note = $null
  foreach ($h in $hits) {
    if ($h.title -imatch 'closed|suspend|block|shut|stranded|closure|halt|landslide|shooting stones') { $status = 'closed'; $note = $h; break }
    if ($h.title -imatch 'open|restor|resum|reopen|one-way|allowed|plying|traffic moves') { $status = 'open'; $note = $h; break }
  }
  if ($null -eq $note -and $hits.Count -gt 0) { $status = 'news'; $note = $hits[0] }
  $roadOut.Add([pscustomobject]@{
    id = $rd.id; name = $rd.name; status = $status
    headline = $(if ($note) { $note.title } else { $null })
    source = $(if ($note) { $note.sources[0].name } else { $null })
    link = $(if ($note) { $note.link } else { $null })
    when = $(if ($note) { $note.latest } else { $null })
  })
}

# ---------- 6. Weather (Open-Meteo, free, no key) ----------

$weatherOut = New-Object System.Collections.Generic.List[object]
$alerts = New-Object System.Collections.Generic.List[object]
$heavySnow = @(); $someSnow = @(); $cold = @()
try {
  $lats = ($places | ForEach-Object { $_.lat }) -join ','
  $lons = ($places | ForEach-Object { $_.lon }) -join ','
  $wurl = "https://api.open-meteo.com/v1/forecast?latitude=$lats&longitude=$lons&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum&timezone=Asia%2FKolkata&forecast_days=5"
  $w = @((Invoke-RestMethod -Uri $wurl -TimeoutSec 40) | ForEach-Object { $_ })
  for ($i = 0; $i -lt $places.Count; $i++) {
    $p = $w[$i]
    $days = New-Object System.Collections.Generic.List[object]
    for ($d = 0; $d -lt $p.daily.time.Count; $d++) {
      $days.Add([pscustomobject]@{
        date = $p.daily.time[$d]; code = $p.daily.weather_code[$d]
        max = $p.daily.temperature_2m_max[$d]; min = $p.daily.temperature_2m_min[$d]
        rain = $p.daily.precipitation_sum[$d]; snow = $p.daily.snowfall_sum[$d]
      })
    }
    $weatherOut.Add([pscustomobject]@{
      place = $places[$i].name; group = $places[$i].group; lat = $places[$i].lat; lon = $places[$i].lon
      temp = $p.current.temperature_2m; feels = $p.current.apparent_temperature; humidity = $p.current.relative_humidity_2m
      code = $p.current.weather_code; day = $p.current.is_day
      wind = $p.current.wind_speed_10m; days = $days.ToArray()
    })
    $snow2 = [double]$p.daily.snowfall_sum[0] + [double]$p.daily.snowfall_sum[1]
    $minLow = [Math]::Min([double]$p.daily.temperature_2m_min[0], [double]$p.daily.temperature_2m_min[1])
    if ($snow2 -ge 10) { $heavySnow += "$($places[$i].name) ($([Math]::Round($snow2)) cm)" }
    elseif ($snow2 -ge 3) { $someSnow += "$($places[$i].name) ($([Math]::Round($snow2,1)) cm)" }
    if ($minLow -le -8) { $cold += [pscustomobject]@{ n = $places[$i].name; t = [Math]::Round($minLow) } }
  }
  $deg = "$([char]0xB0)C"
  function Join-Few($names) { $a = @($names); if ($a.Count -le 6) { return $a -join ', ' }; return (($a[0..5]) -join ', ') + " and $($a.Count - 6) more" }
  if ($heavySnow.Count) { $alerts.Add([pscustomobject]@{ level = 'high'; text = "Heavy snow forecast in the next two days: $(Join-Few $heavySnow)." }) }
  if ($someSnow.Count) { $alerts.Add([pscustomobject]@{ level = 'medium'; text = "Snow likely in the next two days: $(Join-Few $someSnow)." }) }
  if ($cold.Count) {
    $list = Join-Few ($cold | Sort-Object t | ForEach-Object { "$($_.n) $($_.t)$deg" })
    $alerts.Add([pscustomobject]@{ level = 'medium'; text = "Severe cold at night: $list. Protect water pipes and take care with heaters." })
  }
} catch { $fetchErrors.Add("weather: $($_.Exception.Message)") }
foreach ($r in $roadOut) {
  if ($r.status -eq 'closed') { $alerts.Add([pscustomobject]@{ level = 'high'; text = "$($r.name): latest report says closed or disrupted. Check with traffic police before travel." }) }
}

# ---------- 7. Global developments: headlines and World Bank figures ----------

$globalOut = New-Object System.Collections.Generic.List[object]
foreach ($s in $globalSearches) {
  Start-Sleep -Seconds 2
  $url = 'https://news.google.com/rss/search?q=' + [uri]::EscapeDataString($s.q) + '&hl=en-US&gl=US&ceid=US:en'
  try {
    $found = New-Object System.Collections.Generic.List[object]
    foreach ($it in @(Invoke-RestMethod -Uri $url -TimeoutSec 40)) {
      if ($null -eq $it.title) { continue }
      if ($it.source -is [string]) { $src = $it.source; $dom = $null } else { $src = [string]$it.source.'#text'; try { $dom = ([uri][string]$it.source.url).Host -replace '^www\.', '' } catch { $dom = $null } }
      $title = [string]$it.title
      $cut = $title.LastIndexOf(' - ')
      if ($cut -gt 20) { $title = $title.Substring(0, $cut) }
      try { $when = [DateTimeOffset]::Parse([string]$it.pubDate) } catch { $when = $now }
      if (($now - $when).TotalDays -gt 8 -or $title -imatch $junk -or @($title -split '\s+').Count -lt 6) { continue }
      $trusted = $src -imatch "^($globalTrusted)"
      if (-not $trusted) { continue }
      $topic = switch ($s.topic) {
        'edu'     { 'educat|school|universit|student|learn|college|teacher|degree|classroom|curriculum|edtech|literacy' }
        'startup' { 'startup|start-up|founder|entrepreneur|business|venture|launch|raises|funding|D2C|brand' }
        'selfemp' { 'self-employ|freelanc|side hustle|creator|micro|self-help|SHG|home-based|home business|earn|gig|own business|small business|MSME' }
        'ai'      { '\bAI\b|artificial intelligence|GenAI|generative|machine learning' }
        'cyber'   { 'cyber|security|hack|infosec' }
        'kmarket' { $jkWords }
        default   { 'employ|\bjobs?\b|business|entrepreneur|skill|startup' }
      }
      if ($title -notmatch "(?i)$topic") { continue }
      if ($s.topic -in 'ai', 'cyber' -and $title -notmatch '(?i)job|career|skill|work|talent|hiring|learn|train|course|role|freelanc|earn|startup|workforce|certif') { continue }   # careers, not product news
      if ($title -match "(?i)$jobsGloom" -and $title -notmatch "(?i)$jkWords") { continue }   # job-loss news from elsewhere teaches nothing
      # money raised, IPOs and trackers are deal news, not ideas to learn from (J&K's own stays)
      if ($s.topic -eq 'startup' -and $title -match '(?i)\braises?\b|\braised\b|funding round|\bIPO\b|unicorn|valuation|tracker|acquir|this week \[|controvers|daily roundup|news and updates' -and $title -notmatch "(?i)$jkWords|rural|village|women|farmer|student") { continue }
      $found.Add([pscustomobject]@{ cat = $s.cat; topic = $s.topic; title = $title.Trim(); source = $src.Trim(); link = [string]$it.link; when = $when.ToUniversalTime().ToString('o'); trusted = [bool]$trusted })
    }
    foreach ($g in @($found | Sort-Object @{ e = { $_.trusted }; Descending = $true }, @{ e = { $_.when }; Descending = $true } | Select-Object -First 8)) {
      if (-not ($globalOut | Where-Object { $_.title -eq $g.title })) { $globalOut.Add($g) }
    }
  } catch { $fetchErrors.Add("global '$($s.q)': $($_.Exception.Message)") }
}

# Publishers' own feeds give each story a summary (Google News gives only headlines), so posts can explain the story.
$globalFeeds = @(
  @{ name = 'Inc42'; url = 'https://inc42.com/feed/' },
  @{ name = 'YourStory'; url = 'https://yourstory.com/feed' },
  @{ name = 'TechCrunch'; url = 'https://techcrunch.com/category/startups/feed/' },
  @{ name = 'Analytics India Magazine'; url = 'https://analyticsindiamag.com/feed/' },
  @{ name = 'Dark Reading'; url = 'https://www.darkreading.com/rss.xml' },
  @{ name = 'Fast Company'; url = 'https://www.fastcompany.com/latest/rss' },
  @{ name = 'Entrepreneur'; url = 'https://www.entrepreneur.com/latest.rss' }
)
foreach ($f in $globalFeeds) {
  try {
    [xml]$x = Get-Text $f.url
    $kept = 0
    foreach ($it in @($x.rss.channel.item)) {
      if ($null -eq $it -or $kept -ge 4) { continue }
      $node = { param($n) $e = $it.SelectSingleNode($n); if ($e) { $e.InnerText.Trim() } else { '' } }
      $title = [Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode((& $node 'title'))).Trim()
      if (-not $title -or @($title -split '\s+').Count -lt 6 -or $title -imatch $junk) { continue }
      try { $when = [DateTimeOffset]::Parse((& $node 'pubDate')) } catch { $when = $now }
      if (($now - $when).TotalDays -gt 8) { continue }
      $lede = Get-Lede (& $node 'description')
      if (-not $lede) { continue }   # the point of these feeds is the summary
      $all = "$title $lede"
      $topic = if ($title -match "(?i)$jkWords") { 'kmarket' }
        elseif ($all -match '(?i)cyber|infosec|ethical hack') { 'cyber' }
        elseif ($all -match '(?i)\bAI\b|artificial intelligence|GenAI|generative|machine learning') { 'ai' }
        elseif ($all -match '(?i)self-employ|freelanc|side hustle|creator|self-help|\bSHG\b|home-based|small business|MSME|gig work') { 'selfemp' }
        elseif ($all -match '(?i)startup|start-up|founder|entrepreneur|small business|venture|D2C') { 'startup' }
        elseif ($all -match '(?i)school|universit|college|student|edtech') { 'edu' }
        else { $null }
      if (-not $topic) { continue }
      if ($topic -in 'ai', 'cyber' -and $title -notmatch '(?i)\bjobs?\b|career|skill|\bwork\b|workers?|workplace|talent|hiring|learn|train|course|\broles?\b|freelanc|\bearn|workforce|certif') { continue }
      if ($title -match "(?i)$jobsGloom" -and $title -notmatch "(?i)$jkWords") { continue }
      if ($title -match '(?i)\braises?\b|\braised\b|funding round|\bIPO\b|unicorn|valuation|tracker|acquir|this week \[|daily roundup|news and updates|funding galore|\bbags\b|\bnabs\b|\bsecures\b|\blands\b|\bsells\b|\bshares\b|\bstake\b|funding boom|series [a-e]\b|\$\s?\d+(\.\d+)?\s?(m|mn|million|b|bn|billion)\b|₹\s?\d+(\.\d+)?\s?(cr|crore)\b' -and $title -notmatch "(?i)$jkWords|rural|women|farmer|student") { continue }
      if ($globalOut | Where-Object { $_.title -eq $title }) { continue }
      $globalOut.Add([pscustomobject]@{ cat = $(if ($topic -eq 'edu') { 'education' } else { 'employment' }); topic = $topic; title = $title; source = $f.name; link = (& $node 'link'); when = $when.ToUniversalTime().ToString('o'); trusted = $true; lede = $lede })
      $kept++
    }
  } catch { $fetchErrors.Add("global feed $($f.name): $($_.Exception.Message)") }
}

# Keep last run's figures if the World Bank is slow today.
$oldWb = @{}
if ($pd -and $pd.worldbank) { foreach ($wbx in @($pd.worldbank)) { $oldWb[[string]$wbx.id] = $wbx } }
$wbOut = New-Object System.Collections.Generic.List[object]
foreach ($ind in $wbIndicators) {
  $row = $null
  for ($try = 0; $try -lt 2 -and -not $row; $try++) {
    try {
      $j = Invoke-RestMethod -Uri "https://api.worldbank.org/v2/country/IND;WLD/indicator/$($ind.id)?format=json&mrnev=1" -TimeoutSec 45
      $vals = [ordered]@{}
      foreach ($v in @($j[1])) { $vals[[string]$v.countryiso3code] = [pscustomobject]@{ value = [Math]::Round([double]$v.value, 1); year = [string]$v.date } }
      if ($vals.Contains('IND') -and $vals.Contains('WLD')) {
        $row = [pscustomobject]@{ id = $ind.id; cls = $ind.cls; name = $ind.name; unit = $ind.unit; india = $vals['IND']; world = $vals['WLD'] }
      }
    } catch { }
  }
  if (-not $row -and $oldWb.ContainsKey($ind.id)) { $row = $oldWb[$ind.id] }
  if ($row) { $wbOut.Add($row) } else { $fetchErrors.Add("worldbank $($ind.id): no data") }
}

# ---------- 8. Official reports ----------

$reportOut = New-Object System.Collections.Generic.List[object]
foreach ($rp in $reports) {
  $upd = $null
  try {
    $h = Invoke-WebRequest -Uri $rp.url -Method Head -UseBasicParsing -TimeoutSec 25
    if ($h.Headers['Last-Modified']) { $upd = ([DateTimeOffset]::Parse([string]$h.Headers['Last-Modified'])).ToUniversalTime().ToString('o') }
  } catch { $fetchErrors.Add("report $($rp.title): $($_.Exception.Message)") }
  $reportOut.Add([pscustomobject]@{ cat = $rp.cat; org = $rp.org; title = $rp.title; url = $rp.url; updated = $upd; kind = 'PDF' })
}
foreach ($rp in $reportLinks) { $reportOut.Add([pscustomobject]@{ cat = $rp.cat; org = $rp.org; title = $rp.title; url = $rp.url; updated = $null; kind = 'Page' }) }

# ---------- 9. Latest satellite map dates (NASA GIBS, free) ----------

function Find-LayerDate([string]$layer, [string]$level, [string]$ext, [int]$maxBack) {
  for ($b = 0; $b -le $maxBack; $b++) {
    $d = $now.AddDays(-$b).ToString('yyyy-MM-dd')
    try {
      $u = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/$layer/default/$d/$level/6/26/45.$ext"
      $r = Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 20
      if ($r.StatusCode -eq 200 -and $r.RawContentLength -gt 1500) { return $d }
    } catch { }
  }
  return $null
}
$layers = [ordered]@{
  truecolor = Find-LayerDate 'VIIRS_NOAA20_CorrectedReflectance_TrueColor' 'GoogleMapsCompatible_Level9' 'jpg' 5
  snow      = Find-LayerDate 'VIIRS_NOAA20_NDSI_Snow_Cover' 'GoogleMapsCompatible_Level8' 'png' 6
  ndvi      = Find-LayerDate 'MODIS_Terra_NDVI_8Day' 'GoogleMapsCompatible_Level9' 'png' 20
}

# ---------- 9b. Reels: recent videos from Kashmir news channels on YouTube ----------
# Free public feeds; the app plays them with YouTube's privacy-enhanced player.
$channels = @(
  @{ id = 'UCmzsSbFbWqDRNDem1idwNyQ'; name = 'Greater Kashmir' },
  @{ id = 'UCOqU-HfQxoyImaCW2tCDxJA'; name = 'DD Kashir' },
  @{ id = 'UC3qfWAhFjCIsNghncH9pWTw'; name = 'Rising Kashmir' },
  @{ id = 'UCk7rHVFVs1Uf_dDOPKc2l0Q'; name = 'Gulistan News' },
  @{ id = 'UCay2aOqESrK1viRY7TeSE8w'; name = 'Kashmir Observer' },
  @{ id = 'UCT4ZAqOV3-2s5pKnBEhh4fw'; name = 'Excelsior News' },
  @{ id = 'UCXmC0K0a6RrACF_KfiyF36w'; name = 'Kashmir Vision' },
  @{ id = 'UChmpvRs6EfnpW8fBXlaoclg'; name = 'Free Press Kashmir' },
  @{ id = 'UCE9bA1FDEkotdo7Wzn2K5Og'; name = 'Kashmir Life' },
  @{ id = 'UCRcye_z41WXpW5JalQm8wJw'; name = 'News18 J&K'; filter = $true },
  @{ id = 'UCZibgfpxjJ5cTGGgB0-6ivQ'; name = 'University of Kashmir' }
)
$placeWords = 'kashmir|srinagar|jammu|j&k|ladakh|gulmarg|pahalgam|sonamarg|baramulla|anantnag|sopore|kupwara|pulwama|shopian|budgam|ganderbal|kulgam|bandipora|zojila|banihal|kishtwar|doda|ramban|rajouri|poonch|kathua|udhampur|kargil|\bleh\b|jkssb|jkbose|omar abdullah|lg sinha'
$videoCandidates = New-Object System.Collections.Generic.List[object]
$seenVideo = @{}
# ChinarNet's own Shorts are shown too (its channel has only Shorts, so only its Shorts feed is read)
$channels += @{ id = 'UC3FrSVkCbbhICt2wxKPNMbQ'; name = 'ChinarNet'; own = $true }
foreach ($ch in $channels) {
  # Each channel has two public feeds: its latest 15 uploads (mostly long videos), and its latest 15 Shorts (playlist UUSH...).
  $vfeeds = @(@{ url = "https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH$($ch.id.Substring(2))"; shorts = $true })
  if (-not $ch.own) { $vfeeds += @{ url = "https://www.youtube.com/feeds/videos.xml?channel_id=$($ch.id)"; shorts = $false } }
  foreach ($vf in $vfeeds) {
    try {
      $vfeed = [xml](Get-Text $vf.url)
      foreach ($ve in @($vfeed.feed.entry)) {
        if ($null -eq $ve) { continue }
        $vid = [string]$ve.videoId
        if (-not $vid -or $seenVideo.ContainsKey($vid)) { continue }
        $vt = [Net.WebUtility]::HtmlDecode([string]$ve.title).Trim()
        try { $vp = [DateTimeOffset]::Parse([string]$ve.published) } catch { continue }
        $hrs = ($now - $vp).TotalHours
        $isShort = $vf.shorts -or ([string]$ve.link.href -match '/shorts/')
        if ($hrs -gt $(if ($isShort) { 120 } else { 72 })) { continue }
        if ($vt -imatch 'lyrics|\bsong\b|music video|naat|manqabat|lafz lafz|\bdrama\b|serial|episode \d|memories|\bpromo\b') { continue }
        if ($ch.filter -and ($vt -replace '\|\s*News18.*$', '') -notmatch "(?i)$placeWords") { continue }
        $views = 0; try { $views = [int]$ve.group.community.statistics.views } catch { }
        $seenVideo[$vid] = 1
        $videoCandidates.Add([pscustomobject]@{
          id = $vid; title = $vt; channel = $ch.name; when = $vp.ToUniversalTime().ToString('o'); short = $isShort
          views = $views; score = [Math]::Round(($views + 20) / [Math]::Pow($hrs + 3, 0.8), 2)
        })
      }
    } catch {
      $fetchErrors.Add("video $($ch.name): $($_.Exception.Message)")
      # YouTube did not answer: keep this channel's videos from the last update (up to 14 days old) instead of emptying Reels
      foreach ($ov in @($(if ($vf.shorts) { $pd.videos } else { $pd.longvideos }) | Where-Object { $_ -and $_.channel -eq $ch.name })) {
        if ($seenVideo.ContainsKey([string]$ov.id)) { continue }
        try { $vp = if ($ov.when -is [datetime]) { [DateTimeOffset]$ov.when.ToUniversalTime() } else { [DateTimeOffset]::Parse([string]$ov.when) } } catch { continue }
        if (($now - $vp).TotalHours -gt 336) { continue }
        $seenVideo[[string]$ov.id] = 1
        $videoCandidates.Add([pscustomobject]@{
          id = [string]$ov.id; title = $ov.title; channel = $ch.name; when = $vp.ToUniversalTime().ToString('o'); short = $vf.shorts
          views = $ov.views; score = $ov.score
        })
      }
    }
  }
}
# Shorts go to Reels, newest first (up to 60, at most 12 from one channel); long videos are matched to related stories in the app.
$perChannel = @{}
$videoOut = New-Object System.Collections.Generic.List[object]
foreach ($vc in ($videoCandidates | Where-Object { $_.short } | Sort-Object when -Descending)) {
  if ($videoOut.Count -ge 60) { break }
  if ($vc.id -notmatch '^[\w-]{11}$') { continue }
  $perChannel[$vc.channel] = 1 + [int]$perChannel[$vc.channel]
  if ($perChannel[$vc.channel] -gt 12) { continue }
  $videoOut.Add(($vc | Select-Object id, title, channel, when, views, score))
}
$longOut = New-Object System.Collections.Generic.List[object]
foreach ($vc in ($videoCandidates | Where-Object { -not $_.short } | Sort-Object when -Descending)) {
  if ($longOut.Count -ge 80) { break }
  if ($vc.id -notmatch '^[\w-]{11}$') { continue }
  $longOut.Add(($vc | Select-Object id, title, channel, when, views))
}

# ---------- 9c. JKSSB job applications, as short briefs ----------
# Only notices about applying (new adverts, deadlines, edit windows, corrections), grouped by advert.
function Get-JobPosts([string]$t) {
  $m = [regex]::Match($t, '(?i)\bfor (?:the )?(?:posts? of )?(.+?)(?:,?\s*(?:advertised|vide|Jammu\s*&\s*Kashmir\.?$)|\.?$)')
  if (-not $m.Success) { return $null }
  $p = $m.Groups[1].Value.Trim(' ', ',', '.')
  $p = $p -replace '(?i)^(?:submission of )?(?:online )?application forms? for (?:the )?(?:various )?', ''
  $p = $p -replace '(?i)belonging to |relating to ', 'in ' -replace '(?i)various department\(s\)', 'various departments' -replace '(?i)different department\(s\)', 'different departments' -replace '(?i),?\s*Jammu\s*&\s*Kashmir$', ''
  if ($p -match '(?i)^(?:various )?posts$|^the posts$' -or $p.Length -lt 6) { return $null }
  if ($p.Length -gt 140) { $p = $p.Substring(0, 130).TrimEnd() + [char]0x2026 }
  return $p
}
$jobsOut = New-Object System.Collections.Generic.List[object]
try {
  $jhtml = [regex]::Replace((Get-Text 'https://jkssb.nic.in/whatsnew.html'), '<!--.*?-->', '', 'Singleline')
  $adverts = [ordered]@{}
  $jseen = @{}
  $scanned = 0
  foreach ($jm in [regex]::Matches($jhtml, '<a[^>]+href=["'']([^"'']+?\.pdf)["''][^>]*>(.*?)</a>', 'Singleline,IgnoreCase')) {
    if (++$scanned -gt 120) { break }
    $jh = $jm.Groups[1].Value.Trim()
    $jt = ([Net.WebUtility]::HtmlDecode(($jm.Groups[2].Value -replace '<[^>]+>', ' ')) -replace '\s+', ' ').Trim()
    if ($jt -notmatch '(?i)advertis|application form|vacanc|recruitment of') { continue }
    if ($jt -match '(?i)admit card|answer key|selection list|select list|result|shortlist|document verification|medical|waiting list|instruction|exam centre|interview|provisional|final notice|syllabus|skill test|typing test|merit') { continue }
    $ju = 'https://jkssb.nic.in/' + ($jh -replace '^(\.\./|/)+', '')
    if ($jseen.ContainsKey($ju)) { continue }
    $jseen[$ju] = $true
    $jd = $null
    $dm = [regex]::Match($jh, '_(\d{2})(\d{2})(\d{4})\d*\.pdf$')
    if ($dm.Success) { try { $jd = Get-Date -Year ([int]$dm.Groups[3].Value) -Month ([int]$dm.Groups[2].Value) -Day ([int]$dm.Groups[1].Value) } catch { } }
    if (-not $jd -or ($now.DateTime - $jd).TotalDays -gt 100) { continue }
    $am = [regex]::Match($jt, '(?i)No\.?\s*(\d{1,2})\s*of\s*(\d{4})')
    if (-not $am.Success) { $am = [regex]::Match($jh, '(?i)_(\d{2})OF(\d{4})_') }
    $key = if ($am.Success) { '{0} of {1}' -f [int]$am.Groups[1].Value, $am.Groups[2].Value } else { $ju }
    $posts = Get-JobPosts $jt
    $ref = if ($am.Success) { "Advert No. $key" } else { 'this advert' }
    if ($jt -match '(?i)extension') { $kind = 'extended'; $label = 'Deadline extended'; $text = "The last date to apply online for $ref has been extended." }
    elseif ($jt -match '(?i)re-?schedul') { $kind = 'rescheduled'; $label = 'New dates'; $text = "The dates for submitting application forms under $ref have been changed." }
    elseif ($jt -match '(?i)edit option') { $kind = 'edit'; $label = 'Edit your form'; $text = "Candidates who applied under $ref can now correct their online application forms." }
    elseif ($jt -match '(?i)corrigendum') { $kind = 'correction'; $label = 'Correction'; $text = "JKSSB has corrected details in $ref. Check the changes before you apply." }
    elseif ($jt -match '(?i)submission of online application') { $kind = 'apply'; $label = 'Applications open'; $text = "Online application forms are open for posts under $ref." }
    elseif ($jt -match '(?i)advertis') { $kind = 'new'; $label = 'New jobs'; $text = 'JKSSB has advertised new posts. Apply online at jkssb.nic.in; the notice gives the number of posts, eligibility, fee and last date.' }
    else { continue }
    if (-not $adverts.Contains($key)) {
      $adverts[$key] = [pscustomobject]@{ advert = $(if ($am.Success) { $key } else { $null }); posts = $posts; updates = (New-Object System.Collections.Generic.List[object]); latest = $jd.ToString('yyyy-MM-dd') }
    }
    $ad = $adverts[$key]
    if (-not $ad.posts -and $posts) { $ad.posts = $posts }
    $ad.updates.Add([pscustomobject]@{ kind = $kind; label = $label; text = $text; date = $jd.ToString('yyyy-MM-dd'); url = $ju })
  }
  foreach ($ad in ($adverts.Values | Sort-Object latest -Descending | Select-Object -First 10)) {
    if (-not $ad.posts) { $ad.posts = $(if ($ad.advert) { "Posts under Advert No. $($ad.advert)" } else { 'Government posts' }) }
    $jobsOut.Add([pscustomobject]@{ org = 'JKSSB'; advert = $ad.advert; posts = $ad.posts; latest = $ad.latest; updates = $ad.updates.ToArray() })
  }
} catch { $fetchErrors.Add("JKSSB: $($_.Exception.Message)") }


# ---------- 9c2. Jobs at Kashmir's universities and medical colleges: new advertisements and walk-in interviews only ----------
# Kashmir University (each notice has a date), IUST and GMC Srinagar (the date is in each notice's file name).
# Results, deficiency lists, answer keys, syllabi, extensions and admissions are left out: only new openings are kept.
function Test-NewJob([string]$t) {
  if ($t -match '(?i)^interview|result|deficien|document verification|answer key|syllabus|scheme and|screening|selection|select list|merit|provisional|eligibility|admit card|list of candidates|shortlist|clarification|cancell|re-?schedul|postpone|\bseats?\b|admission|course|corrigendum|extension|written exam|objection|declaration|minutes|tender|quotation|\bCAS\b|circular|interview notice|conduct of interview|rejected|award|counsell?ing|fee|scholarship') { return $false }
  return ($t -match '(?i)advertis|engagement|walk-?in|recruitment|online application form|applications? (are )?invited|hiring|position of|post of|vacanc')
}
$instOut = New-Object System.Collections.Generic.List[object]
$instSeen = @{}
function Add-InstJob($org, $short, $site, [string]$title, $date, $url, $last) {
  $title = ([Net.WebUtility]::HtmlDecode($title) -replace '\s+', ' ').Trim(' ', '.', ',', '-')
  $title = $title -replace '^(.{20,}?)\s+\1$', '$1'   # a title the site prints twice
  if ($title -match '(?i)^brief advertisement') { return }   # the short version of an advert already listed in full
  if (-not $date -or -not (Test-NewJob $title) -or $instSeen.ContainsKey($url)) { return }
  if (($now.DateTime - $date).TotalDays -gt 45 -or $date -gt $now.DateTime.AddDays(2)) { return }
  $instSeen[$url] = $true
  if ($title.Length -gt 170) { $title = $title.Substring(0, 160).TrimEnd() + [char]0x2026 }
  $instOut.Add([pscustomobject]@{ org = $org; short = $short; site = $site; title = $title; date = $date.ToString('yyyy-MM-dd'); last = $last; url = $url; walkin = [bool]($title -match '(?i)walk-?in') })
}
try {
  $kh = Get-Text 'https://kashmiruniversity.net/Recruitment/'
  foreach ($m in [regex]::Matches($kh, '<a href="([^"]+)" id="ContentPlaceHolderMain_gvNotification_aNotification_(\d+)"[^>]*>(.*?)</a>', 'Singleline')) {
    $i = $m.Groups[2].Value
    $dm = [regex]::Match($kh, "lblDate_$i`"[^>]*>(\d\d)-(\d\d)-(\d{4})<")
    if (-not $dm.Success) { continue }
    try { $d = Get-Date -Year ([int]$dm.Groups[3].Value) -Month ([int]$dm.Groups[2].Value) -Day ([int]$dm.Groups[1].Value) } catch { continue }
    $lm = [regex]::Match($kh, "lblLastDate_$i`"[^>]*>(\d\d)-(\d\d)-(\d{4})<")
    $last = if ($lm.Success) { '{0}-{1}-{2}' -f $lm.Groups[3].Value, $lm.Groups[2].Value, $lm.Groups[1].Value } else { '' }
    $u = 'https://kashmiruniversity.net/' + ($m.Groups[1].Value -replace '^(\.\./|/)+', '')
    Add-InstJob 'University of Kashmir' 'Kashmir University' 'kashmiruniversity.net' ($m.Groups[3].Value -replace '<[^>]+>', ' ') $d $u $last
  }
} catch { $fetchErrors.Add("Kashmir University jobs: $($_.Exception.Message)") }
try {
  $ih = Get-Text 'https://recruitment.iust.ac.in/'
  foreach ($m in [regex]::Matches($ih, "href='(https://iust\.ac\.in/Notifications/Jobs/(\d\d)(\d\d)(\d\d)\d*\.pdf)'>([^<]+)")) {
    try { $d = Get-Date -Year (2000 + [int]$m.Groups[2].Value) -Month ([int]$m.Groups[3].Value) -Day ([int]$m.Groups[4].Value) } catch { continue }
    Add-InstJob 'Islamic University of Science and Technology' 'IUST Awantipora' 'iust.ac.in' ($m.Groups[5].Value -replace '&nbsp;', ' ') $d $m.Groups[1].Value ''
  }
} catch { $fetchErrors.Add("IUST jobs: $($_.Exception.Message)") }
try {
  $gh = Get-Text 'https://www.gmcs.ac.in/'
  foreach ($m in [regex]::Matches($gh, '<a target="_blank" href="(/Photos/(\d\d)-(\d\d)-(\d\d)[^"]*\.pdf)">([^<]+)')) {
    try { $d = Get-Date -Year (2000 + [int]$m.Groups[4].Value) -Month ([int]$m.Groups[2].Value) -Day ([int]$m.Groups[3].Value) } catch { continue }
    Add-InstJob 'Government Medical College Srinagar' 'GMC Srinagar' 'gmcs.ac.in' $m.Groups[5].Value $d ('https://www.gmcs.ac.in' + ($m.Groups[1].Value -replace ' ', '%20')) ''
  }
} catch { $fetchErrors.Add("GMC Srinagar jobs: $($_.Exception.Message)") }
$instOut = @($instOut | Sort-Object date -Descending | Select-Object -First 20)

# ---------- 9d. Exam tracker: JKSSB and JKPSC notices about exams, keys, results ----------
function Get-ExamKind([string]$t, [string]$org) {
  if ($t -match '(?i)rejection|deficiency|disposal of|representation|consideration order|appellate|with?held|deployment of|candidature of|departmental exam|court|tender|quotation|empanel|fully qualified') { return $null }
  if ($t -match '(?i)answer key') { return @('key', 'Answer key') }
  if ($t -match '(?i)admit card|e-admit|hall ticket') { return @('admit', 'Admit card') }
  if ($t -match '(?i)\bresult|selection list|select list|merit list|marks card|score card|shortlist|cut-?off|waiting list') { return @('result', 'Result') }
  if ($t -match '(?i)question paper|question booklet') { return @('paper', 'Question paper') }
  if ($t -match '(?i)syllabus') { return @('syllabus', 'Syllabus') }
  if ($t -match '(?i)interview|document verification|skill test|typing test|physical (standard|endurance)|\bPET\b|\bPST\b|counsell?ing') { return @('interview', 'Interview / tests') }
  if ($t -match '(?i)date sheet|schedule|conduct of (the )?(written|omr|cbt|examination)|postpone|exam(ination)? cent|general instructions|scribe|to be held|will be held') { return @('exam', 'Exam dates') }
  if ($t -match '(?i)extension|extended') { return @('extended', 'Deadline extended') }
  if ($t -match '(?i)edit (option|window)') { return @('edit', 'Edit window') }
  if ($org -eq 'JKPSC' -and $t -match '(?i)notification|filling up of|advertisement|invit') { return @('new', 'New posts') }
  return $null
}
# dates a notice names itself (dd.mm.yyyy), read before a long title is shortened: the site shows the ones still to come
function Get-NoticeDates([string]$t) {
  return ,@([regex]::Matches($t, '\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b') | ForEach-Object { '{0}-{1:00}-{2:00}' -f $_.Groups[3].Value, [int]$_.Groups[2].Value, [int]$_.Groups[1].Value } | Select-Object -Unique -First 8)
}
function Get-ExamTitle([string]$t) {
  $t = $t -replace '\s+', ' ' -replace '(?i)[\s,.-]*thereof\.?$', '' -replace '(?i)^(notification|notice) regarding (the )?', '' -replace '(?i),?\s*advertised vide.*$', '' -replace '(?i)^filling up of (the )?', ''
  $t = $t.Trim(' ', '.', ',', '-')
  if ($t.Length -gt 170) { $t = $t.Substring(0, 160).TrimEnd() + [char]0x2026 }
  if ($t.Length -gt 0) { $t = $t.Substring(0, 1).ToUpper() + $t.Substring(1) }
  return $t
}
$examOut = New-Object System.Collections.Generic.List[object]
function Get-ReadTime($v) { if ($v -is [datetime]) { $v.ToUniversalTime().ToString("o") } else { [string]$v } }
$examRead = [ordered]@{ JKSSB = (Get-ReadTime $pd.examRead.JKSSB); JKPSC = (Get-ReadTime $pd.examRead.JKPSC) }   # when each site last answered
$examSeen = @{}
try {
  if (-not $jhtml) { $jhtml = [regex]::Replace((Get-Text 'https://jkssb.nic.in/whatsnew.html'), '<!--.*?-->', '', 'Singleline') }
  $scanned = 0
  foreach ($jm in [regex]::Matches($jhtml, '<a[^>]+href=["'']([^"'']+?\.pdf)["''][^>]*>(.*?)</a>', 'Singleline,IgnoreCase')) {
    if (++$scanned -gt 200) { break }
    $jh = $jm.Groups[1].Value.Trim()
    $jt = ([Net.WebUtility]::HtmlDecode(($jm.Groups[2].Value -replace '<[^>]+>', ' ')) -replace '\s+', ' ').Trim()
    $k = Get-ExamKind $jt 'JKSSB'
    if (-not $k) { continue }
    $dm = [regex]::Match($jh, '_(\d{2})(\d{2})(\d{4})\d*\.pdf$')
    if (-not $dm.Success) { continue }
    try { $ed = Get-Date -Year ([int]$dm.Groups[3].Value) -Month ([int]$dm.Groups[2].Value) -Day ([int]$dm.Groups[1].Value) } catch { continue }
    if (($now.DateTime - $ed).TotalDays -gt 60 -or $ed -gt $now.DateTime.AddDays(2)) { continue }
    $eu = 'https://jkssb.nic.in/' + ($jh -replace '^(\.\./|/)+', '')
    if ($examSeen.ContainsKey($eu)) { continue }
    $examSeen[$eu] = $true
    $examOut.Add([pscustomobject]@{ org = 'JKSSB'; kind = $k[0]; label = $k[1]; title = (Get-ExamTitle $jt); date = $ed.ToString('yyyy-MM-dd'); url = $eu; dates = (Get-NoticeDates $jt) })
  }
  $examRead.JKSSB = $now.ToString('o')
} catch { $fetchErrors.Add("JKSSB exams: $($_.Exception.Message)") }
try {
  $phtml = Get-Text 'https://jkpsc.nic.in/'
  $prx = "href='(Pdf/Downloader1\.ashx\?nid=\d+&type=n)'[^>]*>\s*([^<]+?)\s*</a>(?:(?!Downloader1).){0,700}?visible='false'>\s*(\d\d)/(\d\d)/(\d{4})"
  $syl = 0
  foreach ($pm in [regex]::Matches($phtml, $prx, 'Singleline')) {
    $pt = ([Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode($pm.Groups[2].Value)) -replace '\s+', ' ').Trim()
    $k = Get-ExamKind $pt 'JKPSC'
    if (-not $k) { continue }
    if ($k[0] -eq 'syllabus' -and ++$syl -gt 3) { continue }
    try { $ed = Get-Date -Year ([int]$pm.Groups[5].Value) -Month ([int]$pm.Groups[4].Value) -Day ([int]$pm.Groups[3].Value) } catch { continue }
    if (($now.DateTime - $ed).TotalDays -gt 90 -or $ed -gt $now.DateTime.AddDays(2)) { continue }
    $eu = 'https://jkpsc.nic.in/' + $pm.Groups[1].Value
    if ($examSeen.ContainsKey($eu)) { continue }
    $examSeen[$eu] = $true
    $examOut.Add([pscustomobject]@{ org = 'JKPSC'; kind = $k[0]; label = $k[1]; title = (Get-ExamTitle $pt); date = $ed.ToString('yyyy-MM-dd'); url = $eu; dates = (Get-NoticeDates $pt) })
  }
  # results, marks cards and question papers are listed as links whose text starts with the date
  foreach ($pm in [regex]::Matches($phtml, "href='([^']+)'[^>]*>\s*(\d\d)/(\d\d)/(\d{4})\s+([^<]+?)\s*</a>", 'Singleline')) {
    $pt = ([Net.WebUtility]::HtmlDecode($pm.Groups[5].Value) -replace '\s+', ' ').Trim() -replace '(?i)^download ', ''
    $k = Get-ExamKind $pt 'JKPSC'
    if (-not $k -or $k[0] -eq 'new') { continue }
    try { $ed = Get-Date -Year ([int]$pm.Groups[4].Value) -Month ([int]$pm.Groups[3].Value) -Day ([int]$pm.Groups[2].Value) } catch { continue }
    if (($now.DateTime - $ed).TotalDays -gt 90 -or $ed -gt $now.DateTime.AddDays(2)) { continue }
    $eu = $pm.Groups[1].Value
    if ($eu -notmatch '^https?://') { $eu = 'https://jkpsc.nic.in/' + ($eu -replace '^(\.\./|/)+', '') }
    $eu = $eu -replace '^http://', 'https://'
    if ($examSeen.ContainsKey($eu)) { continue }
    $examSeen[$eu] = $true
    $examOut.Add([pscustomobject]@{ org = 'JKPSC'; kind = $k[0]; label = $k[1]; title = (Get-ExamTitle $pt); date = $ed.ToString('yyyy-MM-dd'); url = $eu; dates = (Get-NoticeDates $pt) })
  }
  $examRead.JKPSC = $now.ToString('o')
} catch { $fetchErrors.Add("JKPSC: $($_.Exception.Message)") }
# a site that does not answer keeps the notices it gave last time (JKPSC often refuses the robot), up to 90 days old
foreach ($org in 'JKSSB', 'JKPSC') {
  if (@($examOut | Where-Object { $_.org -eq $org }).Count) { continue }
  foreach ($old in @($pd.exams | Where-Object { $_.org -eq $org -and $_.date -ge $now.AddDays(-90).ToString('yyyy-MM-dd') })) { $examOut.Add($old) }
}
$examOut = @($examOut | Sort-Object date -Descending | Select-Object -First 70)

# ---------- 9e. Current affairs archive: the day's most important checked stories, kept for 120 days ----------
# Feeds the monthly current affairs in Exam prep. Each run adds or updates today's top stories.
function Get-WordSet([string]$t) {
  $h = @{}
  foreach ($w in ([regex]::Matches($t.ToLower(), '[a-z0-9]{4,}') | ForEach-Object { $_.Value })) { $h[$w] = 1 }
  return $h
}
function Get-Overlap($a, $b) {
  if (-not $a.Count -or -not $b.Count) { return 0 }
  $n = 0; foreach ($k in $a.Keys) { if ($b.ContainsKey($k)) { $n++ } }
  return $n / [Math]::Min($a.Count, $b.Count)
}
function Update-CaArchive($list, [string]$path, [double]$hours) {
  $ist = [TimeSpan]::FromHours(5.5)
  $items = New-Object System.Collections.Generic.List[object]
  if (Test-Path $path) {
    try { foreach ($a in @((Get-Content $path -Raw -Encoding utf8 | ConvertFrom-Json).items)) { if ($a) { if ($a.d -is [datetime]) { $a.d = $a.d.ToString('yyyy-MM-dd') }; $items.Add($a) } } } catch { }
  }
  $cutoff = [DateTimeOffset]::UtcNow.AddHours(-$hours)
  $cands = @($list | Where-Object {
      ($_.label -eq 'official' -or $_.label -eq 'corroborated') -and -not $_.sensitive -and
      [DateTimeOffset]::Parse($_.latest) -gt $cutoff -and $_.title -notmatch '(?i)news on air|bulletin|^live\b'
    } | Sort-Object score -Descending | Select-Object -First 40)
  foreach ($s in $cands) {
    $t = ($s.title -replace '\s+\|\s+[^|]*$', '').Trim()
    if (($t -split '\s+').Count -lt 6) { continue }
    $d = [DateTimeOffset]::Parse($s.first).ToOffset($ist).ToString('yyyy-MM-dd')
    $ld = @($s.sources | Where-Object { $_.lede } | ForEach-Object { $_.lede })[0]
    if ($ld -and $ld.Length -gt 240) { $ld = $ld.Substring(0, 235).TrimEnd() + [char]0x2026 }
    $ws = Get-WordSet $t
    $hit = $null
    foreach ($x in $items) {
      if ($x.k -eq $s.link) { $hit = $x; break }
      $dd = [Math]::Abs(([datetime]$x.d - [datetime]$d).TotalDays)
      if ($dd -le 1 -and (Get-Overlap $ws (Get-WordSet $x.t)) -ge 0.6) { $hit = $x; break }
    }
    $n = @($s.sources).Count
    $off = $s.label -eq 'official'
    if ($hit) {
      if ($n -gt $hit.n) { $hit.n = $n }
      if ($s.score -gt $hit.s) { $hit.s = $s.score }
      if (-not $hit.l -and $ld) { $hit.l = $ld }
      if ($off) { $hit.o = $true }
    } else {
      $items.Add([pscustomobject]@{ d = $d; t = $t; c = $s.cat; l = $ld; n = $n; o = $off; k = $s.link; s = $s.score })
    }
  }
  $oldest = [DateTimeOffset]::UtcNow.ToOffset($ist).AddDays(-120).ToString('yyyy-MM-dd')
  $keep = New-Object System.Collections.Generic.List[object]
  foreach ($g in ($items | Where-Object { $_.d -ge $oldest } | Group-Object d)) {
    foreach ($x in ($g.Group | Sort-Object s -Descending | Select-Object -First 12)) { $keep.Add($x) }
  }
  $out = [ordered]@{ updated = [DateTimeOffset]::UtcNow.ToString('o'); items = @($keep | Sort-Object @{ e = 'd'; Descending = $true }, @{ e = 's'; Descending = $true }) }
  [IO.File]::WriteAllText($path, ($out | ConvertTo-Json -Depth 5 -Compress), (New-Object Text.UTF8Encoding $false))
  return $keep.Count
}
try { [void](Update-CaArchive $stories (Join-Path $here 'ca-archive.json') 36) } catch { $fetchErrors.Add("Current affairs archive: $($_.Exception.Message)") }

# ---------- 9f. Season (sets the colours of the website, reels and posts) ----------
# Kashmir's seasons follow the real weather in Srinagar, not fixed dates, and only move forward:
#   autumn (chinar crimson) -> winter (snow blue): at least 2 cm of snow in Srinagar in the last 3 days (Nov-Feb),
#                                                 or Chillai Kalan (21 Dec) arrives without snow
#   winter -> spring (almond pink): 5 days in a row warmer than 15 C by day with no snow (Feb-May), or 1 April
#   spring -> summer (Dal lake teal): 5 days in a row warmer than 27 C by day (May-Aug), or 1 July
#   summer -> autumn: 5 nights in a row colder than 10 C (Aug-Nov), or 15 October
# season.json can set one by hand: {"force":"winter"}; leave force empty for the weather to decide.
$seasonOut = $null
try {
  $order = @('autumn', 'winter', 'spring', 'summer')
  $cur = if ($oldSeason -and ($order -contains [string]$oldSeason.name)) { $oldSeason } else { [pscustomobject]@{ name = 'autumn'; since = '2026-09-15'; why = 'Chinar leaves turning' } }
  $ist = $now.ToUniversalTime().AddHours(5.5)
  $today = $ist.ToString('yyyy-MM-dd'); $m = $ist.Month; $dd = $ist.Day
  $next = ''; $why = ''
  $force = ''
  $sf = Join-Path $here 'season.json'
  if (Test-Path $sf) { try { $force = [string](([IO.File]::ReadAllText($sf, [Text.Encoding]::UTF8) | ConvertFrom-Json).force) } catch { } }
  if ($force -and ($order -contains $force)) {
    if ($force -ne $cur.name) { $next = $force; $why = 'Set by hand' }
  } else {
    $s = Invoke-RestMethod -Uri 'https://api.open-meteo.com/v1/forecast?latitude=34.08&longitude=74.80&hourly=temperature_2m,snowfall&timezone=Asia%2FKolkata&past_days=7&forecast_days=1' -TimeoutSec 30
    $nowKey = $ist.ToString('yyyy-MM-ddTHH:00'); $from72 = $ist.AddHours(-72).ToString('yyyy-MM-ddTHH:00')
    $snow72 = 0.0; $byDay = [ordered]@{}
    for ($i = 0; $i -lt $s.hourly.time.Count; $i++) {
      $t = [string]$s.hourly.time[$i]; if ($t -gt $nowKey) { break }
      $sn = if ($null -ne $s.hourly.snowfall[$i]) { [double]$s.hourly.snowfall[$i] } else { 0 }
      if ($t -gt $from72) { $snow72 += $sn }
      $day = $t.Substring(0, 10)
      if ($day -lt $today -and $null -ne $s.hourly.temperature_2m[$i]) {
        $v = [double]$s.hourly.temperature_2m[$i]
        if (-not $byDay.Contains($day)) { $byDay[$day] = [pscustomobject]@{ max = $v; min = $v; snow = 0.0 } }
        $o = $byDay[$day]; if ($v -gt $o.max) { $o.max = $v }; if ($v -lt $o.min) { $o.min = $v }; $o.snow += $sn
      }
    }
    $last5 = @($byDay.Values | Select-Object -Last 5)
    $five = $last5.Count -ge 5
    switch ($cur.name) {
      'autumn' {
        if ($m -in 11, 12, 1, 2 -and $snow72 -ge 2) { $next = 'winter'; $why = "$([Math]::Round($snow72, 1)) cm of snow in Srinagar" }
        elseif (($m -eq 12 -and $dd -ge 21) -or $m -in 1, 2, 3) { $next = 'winter'; $why = 'Chillai Kalan began' }
      }
      'winter' {
        if ($m -in 2, 3, 4, 5 -and $five -and -not ($last5 | Where-Object { $_.max -le 15 -or $_.snow -gt 0 })) { $next = 'spring'; $why = 'Five days warmer than 15 C in Srinagar' }
        elseif ($m -in 4, 5, 6) { $next = 'spring'; $why = 'April arrived' }
      }
      'spring' {
        if ($m -in 5, 6, 7, 8 -and $five -and -not ($last5 | Where-Object { $_.max -le 27 })) { $next = 'summer'; $why = 'Five days warmer than 27 C in Srinagar' }
        elseif ($m -in 7, 8) { $next = 'summer'; $why = 'July arrived' }
      }
      'summer' {
        if ($m -in 8, 9, 10, 11 -and $five -and -not ($last5 | Where-Object { $_.min -ge 10 })) { $next = 'autumn'; $why = 'Five nights colder than 10 C in Srinagar' }
        elseif (($m -eq 10 -and $dd -ge 15) -or $m -in 11, 12) { $next = 'autumn'; $why = 'Mid-October arrived' }
      }
    }
  }
  if ($next) { $seasonOut = [ordered]@{ name = $next; since = $today; why = $why; changed = $now.ToString('o') } }
  else { $seasonOut = $cur }
} catch {
  $fetchErrors.Add("Season: $($_.Exception.Message)")
  $seasonOut = if ($oldSeason) { $oldSeason } else { [ordered]@{ name = 'autumn'; since = '2026-09-15'; why = 'Chinar leaves turning' } }
}

# ---------- 10. Write data.json ----------

$allSources = @($stories | ForEach-Object { $_.sources } | ForEach-Object { $_.name } | Sort-Object -Unique)
$out = [ordered]@{
  updated = $now.ToString('o')
  season = $seasonOut
  alerts = $alerts.ToArray()
  weather = $weatherOut.ToArray()
  roads = $roadOut.ToArray()
  reports = $reportOut.ToArray()
  layers = $layers
  stories = @($stories | Sort-Object score, latest -Descending | Select-Object -First 180)
  global = $globalOut.ToArray()
  worldbank = $wbOut.ToArray()
  videos = $videoOut.ToArray()
  longvideos = $longOut.ToArray()
  jobs = $jobsOut.ToArray()
  instJobs = @($instOut)
  exams = @($examOut)
  examRead = $examRead
  stats = [ordered]@{
    fetched = $fetched; sources = $allSources.Count; stories = $stories.Count
    duplicates = $exactDuplicates + $merged; lowQuality = $lowQuality; old = $tooOld; held = $held
  }
  errors = $fetchErrors.ToArray()
}
Save-Json $out 'data.json'
"Fetched $fetched reports from $($allSources.Count) sources -> $($stories.Count) stories. Removed $($exactDuplicates + $merged) duplicates, $lowQuality low-quality, $tooOld old; held $held sensitive single-source. Errors: $($fetchErrors.Count)"
