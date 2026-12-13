# ChinarNet data builder.
# Gathers Kashmir news, weather, road reports and mandi prices from free sources,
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
  @{ cat = 'farming'; q = 'Kashmir (apple OR horticulture OR saffron OR orchard OR mandi OR agriculture OR farmers OR walnut) when:6d' },
  @{ cat = 'farming'; q = '("Agriculture Department" OR "Horticulture Department" OR SKUAST OR "Krishi Vigyan Kendra" OR "agro advisory" OR "crop advisory") Kashmir when:6d' },
  @{ cat = 'civic';   q = 'Kashmir (KPDCL OR "power supply" OR curtailment OR "water supply" OR JKSSB OR JKBOSE OR "Kashmir University" OR exam OR recruitment OR admission) when:4d' }
)

# How much each source is trusted. Anything not listed counts as "other".
$tiers = @{
  official = @('News On AIR','All India Radio','PIB','Press Information Bureau','DD News','DD India','Prasar Bharati')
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
  @{ cat = 'farming'; org = 'IMD MeT Centre Srinagar'; title = 'Agromet advisory for farmers'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/agromet.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Daily weather bulletin'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/daily.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'District forecast and warnings'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/state.pdf' },
  @{ cat = 'roads';   org = 'IMD MeT Centre Srinagar'; title = 'Highway weather forecast'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/high_way.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Rainfall and snowfall report'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/rainfall.pdf' },
  @{ cat = 'weather'; org = 'IMD MeT Centre Srinagar'; title = 'Extended range forecast'; url = 'https://mausam.imd.gov.in/srinagar/mcdata/srf.pdf' }
)
$reportLinks = @(
  @{ cat = 'farming'; org = 'J&K Agriculture Department'; title = 'Circulars and orders'; url = 'https://agriculture.jk.gov.in/CommonForms/frm_CircularDisplay.aspx' },
  @{ cat = 'farming'; org = 'SKUAST-Kashmir'; title = 'University news and advisories'; url = 'https://www.skuastkashmir.ac.in/' },
  @{ cat = 'weather'; org = 'IMD'; title = 'District-wise warnings for J&K'; url = 'https://mausam.imd.gov.in/imd_latest/contents/districtwise-warning_mc.php?id=18' }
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
$prev = Join-Path $here 'data.json'
if (Test-Path $prev) {
  try {
    $pd = [IO.File]::ReadAllText($prev, [Text.Encoding]::UTF8) | ConvertFrom-Json
    foreach ($s in @($pd.stories)) { if ($s.image) { foreach ($x in @($s.sources)) { $oldImages[[string]$x.link] = $s.image.url } } }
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
      $raw.Add([pscustomobject]@{ title = $title; source = $f.name; link = (& $node 'link'); when = $when; cat = 'news'; image = (Get-ImageFromXml $it.OuterXml) })
    }
  } catch { $fetchErrors.Add("feed $($f.name): $($_.Exception.Message)") }
}

foreach ($s in $searches) {
  Start-Sleep -Seconds 2
  $url ='https://news.google.com/rss/search?q=' + [uri]::EscapeDataString($s.q) + '&hl=en-IN&gl=IN&ceid=IN:en'
  try {
    $items = @(Invoke-RestMethod -Uri $url -TimeoutSec 40)
    foreach ($it in $items) {
      if ($null -eq $it.title) { continue }
      if ($it.source -is [string]) { $src = $it.source } else { $src = [string]$it.source.'#text' }
      $title = [string]$it.title
      $cut = $title.LastIndexOf(' - ')
      if ($cut -gt 20) { $title = $title.Substring(0, $cut) }
      try { $when = [DateTimeOffset]::Parse([string]$it.pubDate) } catch { $when = $now }
      $raw.Add([pscustomobject]@{ title = $title.Trim(); source = $src.Trim(); link = [string]$it.link; when = $when; cat = $s.cat; image = $null })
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
  if ($r.title -notmatch '(?i)kashmir|srinagar|jammu|j&k|\bjk\b|gulmarg|pahalgam|sonamarg|baramulla|anantnag|sopore|shopian|pulwama|kupwara|budgam|ganderbal|bandipora|kulgam|zojila|mughal road|banihal|ladakh|gurez|pampore|dal lake|samba|kathua|udhampur|reasi|ramban|doda|kishtwar|rajouri|poonch|handwara|tral|awantipora|bijbehara|qazigund|uri\b|kargil|\bleh\b|skuast|kpdcl|jkssb|jkbose|lg sinha|omar abdullah') { $lowQuality++; continue }
  $seen[$key] = $r
  $clean.Add($r)
}
$exactDuplicates = $fetched - $seen.Count

# ---------- 4. Group the same story from different sources ----------

$catOrder = @{ roads = 1; weather = 2; farming = 3; civic = 4; news = 5 }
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
    [pscustomobject]@{ name = $_.source; tier = $t; score = $tierScore[$t]; link = $_.link; title = $_.title; when = $_.when }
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
    if ($lead.title -imatch 'highway|mughal road|zojila|traffic|nh-44|tunnel|flight|airport') { $cat = 'roads' }
    elseif ($lead.title -imatch 'snow|rain|weather|cold|temperature|avalanche|met office|minus|sub-zero|fog') { $cat = 'weather' }
    elseif ($lead.title -imatch 'apple|orchard|horticultur|saffron|farmer|agricultur|mandi|walnut|crop|fruit') { $cat = 'farming' }
    elseif ($lead.title -imatch 'power|electricity|kpdcl|water supply|exam|recruit|admission|jkssb|jkbose|university|school|hospital|ration') { $cat = 'civic' }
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
    sources = @($srcs | ForEach-Object { [pscustomobject]@{ name = $_.name; tier = $_.tier; link = $_.link } })
  })
}
$merged = $clean.Count - $clusters.Count

# For top stories still without a photo, read the article page's preview image (limited per run).
$looked = 0
foreach ($s in ($stories | Sort-Object score, latest -Descending)) {
  if ($looked -ge 25) { break }
  if ($s.image) { continue }
  $direct = @($s.sources | Where-Object { $_.link -notmatch 'news\.google\.com' } | Select-Object -First 1)
  if (-not $direct.Count) { continue }
  $looked++
  try {
    $html = Get-Text $direct[0].link
    $m = [regex]::Match($html, '<meta[^>]+(?:property|name)=["''](?:og:image|twitter:image)["''][^>]+content=["'']([^"'']+)["'']')
    if (-not $m.Success) { $m = [regex]::Match($html, '<meta[^>]+content=["'']([^"'']+)["''][^>]+(?:property|name)=["'']og:image["'']') }
    if ($m.Success -and $m.Groups[1].Value -match '^https?://' -and $m.Groups[1].Value -notmatch '(?i)logo|default') {
      $s.image = [pscustomobject]@{ url = [Net.WebUtility]::HtmlDecode($m.Groups[1].Value); credit = $direct[0].name; link = $direct[0].link }
    }
  } catch { }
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

# ---------- 7. Mandi prices ----------

# Official: data.gov.in (free key from data.gov.in, saved as the DATA_GOV_KEY secret).
$official = New-Object System.Collections.Generic.List[object]
if ($env:DATA_GOV_KEY) {
  try {
    $murl = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=$($env:DATA_GOV_KEY)&format=json&limit=200&filters%5Bstate.keyword%5D=Jammu%20and%20Kashmir"
    $m = Invoke-RestMethod -Uri $murl -TimeoutSec 40
    foreach ($rec in @($m.records)) {
      $official.Add([pscustomobject]@{ market = $rec.market; district = $rec.district; commodity = $rec.commodity; variety = $rec.variety; min = $rec.min_price; max = $rec.max_price; modal = $rec.modal_price; date = $rec.arrival_date })
    }
  } catch { $fetchErrors.Add("mandi: $($_.Exception.Message)") }
}
# Editor: rates you collect from mandi contacts, typed into prices.json.
$editor = @()
$pf = Join-Path $here 'prices.json'
if (Test-Path $pf) {
  try { $editor = @([IO.File]::ReadAllText($pf, [Text.Encoding]::UTF8) | ConvertFrom-Json) } catch { $fetchErrors.Add("prices.json: $($_.Exception.Message)") }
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

# ---------- 10. Write data.json ----------

$allSources = @($stories | ForEach-Object { $_.sources } | ForEach-Object { $_.name } | Sort-Object -Unique)
$out = [ordered]@{
  updated = $now.ToString('o')
  alerts = $alerts.ToArray()
  weather = $weatherOut.ToArray()
  roads = $roadOut.ToArray()
  reports = $reportOut.ToArray()
  layers = $layers
  stories = @($stories | Sort-Object score, latest -Descending | Select-Object -First 180)
  prices = [ordered]@{ official = $official.ToArray(); editor = @($editor) }
  stats = [ordered]@{
    fetched = $fetched; sources = $allSources.Count; stories = $stories.Count
    duplicates = $exactDuplicates + $merged; lowQuality = $lowQuality; old = $tooOld; held = $held
  }
  errors = $fetchErrors.ToArray()
}
Save-Json $out 'data.json'
"Fetched $fetched reports from $($allSources.Count) sources -> $($stories.Count) stories. Removed $($exactDuplicates + $merged) duplicates, $lowQuality low-quality, $tooOld old; held $held sensitive single-source. Errors: $($fetchErrors.Count)"
