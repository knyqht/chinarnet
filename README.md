# ChinarNet

A free Kashmir news app laid out like a photo feed: news checked against several sources and sorted into sections (news, weather, roads, agri, education, employment, daily life), with stories, a live satellite map, weather for every district, official reports, and a Global lens on self-employment and education.

## What each file does

| File | What it does |
|---|---|
| `index.html` | The app people open on their phone |
| `data.json` | The latest updates. Made automatically, don't edit by hand |
| `build.ps1` | Gathers news, photos, weather, road reports, official reports, global headlines and World Bank figures, removes duplicates and junk, rates trust, and writes `data.json` |
| `insights.json` | The Global lens analysis. Edit this one yourself (see below) |
| `roads.geojson` | The road lines drawn on the map |
| `icons/` | Logo, app icons and the link-preview image |
| `img/` | Free Kashmir photos from Wikimedia Commons, used as "representative photos" on stories without their own. `library.json` lists each photo's photographer and licence, which the app shows on the photo. Keep those credits if you add or swap photos |
| `.github/workflows/update.yml` | Tells GitHub to run `build.ps1` every 30 minutes for free |

## Updating the Global lens analysis

`insights.json` holds two briefs, one for employment and one for education. Each has a title, a summary, Kashmir figures, points and things to watch. Every figure under `kashmir` must have a `source` and a `url` to where it was published. Change the `updated` date when you edit it. Review it about once a month.

The India-versus-world charts and the "around the world" headlines update automatically.

## Changing sources

Open `build.ps1`. Near the top:

- `$searches`: what Kashmir news to look for in each section
- `$feeds`: newspapers whose own feeds supply photos
- `$globalSearches` and `$globalTrusted`: global headlines and which outlets count
- `$wbIndicators`: World Bank figures shown in the Global lens
- `$tiers`: which outlets count as official, trusted Kashmir media or trusted national media
- `$places`: the places shown in weather
- `$roads`: the roads watched for closures
- `$reports` and `$reportLinks`: official reports and portals, by section
- `$junk`: words that mark a headline as low quality

## Running it on your own computer

In PowerShell, inside this folder:

```powershell
.\build.ps1
```

## Good to know

- Headlines link to the original publishers. Photos are shown from the publisher's own server with credit, not copied. Remove a newspaper from `$feeds` if it objects.
- The map deliberately shows no boundary lines.
- Road status is guessed from the latest headlines. It is not an official traffic feed.
- Labels are automatic. Review the feed daily, especially stories marked "One source".
- If a repository has no activity for 60 days, GitHub may pause scheduled runs. Check the Actions tab now and then.
- Before calling it a news service publicly, read up on the IT Rules 2021 for digital news publishers.
