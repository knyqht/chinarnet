# ChinarNet

**Kashmir Live and checked!**

A free Kashmir news app laid out like a photo feed: news checked against several sources and sorted into sections (news, weather, roads, agri, education, employment, daily life), with stories, a live satellite map, weather for every district, official reports, recruitment and exam notices, and a Global lens on world news and what it means for Kashmir.

## What each file does

| File | What it does |
|---|---|
| `index.html` | The app people open on their phone |
| `data.json` | The latest updates. Made automatically, don't edit by hand |
| `build.ps1` | Gathers news, photos, weather, road reports, official reports, global headlines and World Bank figures, removes duplicates and junk, rates trust, and writes `data.json` |
| `scripts/lens.mjs`, `lens.json` | The Global lens: big world stories, and what happens elsewhere that touches Kashmir. The "why it matters here" lines are in `RULES` in `scripts/lens.mjs` |
| `icons/<season>/` | The app, tab and share icons for each season. The robot copies the current season's set into `icons/` |
| `roads.geojson` | The road lines drawn on the map |
| `icons/` | Logo, app icons and the link-preview image |
| `img/` | Free Kashmir photos from Wikimedia Commons, used as "representative photos" on stories without their own. `library.json` lists each photo's photographer and licence, which the app shows on the photo. Keep those credits if you add or swap photos |
| `.github/workflows/update.yml` | Tells GitHub to run `build.ps1` every 30 minutes for free |

## Changing sources

Open `build.ps1`. Near the top:

- `$searches`: what Kashmir news to look for in each section
- `$feeds`: newspapers whose own feeds supply photos
- `$globalSearches` and `$globalTrusted`: global headlines and which outlets count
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
