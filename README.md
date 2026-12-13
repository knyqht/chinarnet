# Valley Brief

A free Kashmir briefing app: news checked against several sources, weather for valley towns, road status, alerts, farming news and mandi prices.

## What each file does

| File | What it does |
|---|---|
| `index.html` | The app page people open on their phone |
| `data.json` | The latest updates. Made automatically, don't edit by hand |
| `build.ps1` | The script that gathers news, weather and prices, removes duplicates and junk, rates trust, and writes `data.json` |
| `prices.json` | Mandi rates you collect from contacts. Edit this one yourself |
| `.github/workflows/update.yml` | Tells GitHub to run `build.ps1` every 30 minutes for free |

## Putting it online for free (about 15 minutes)

1. **Create a free GitHub account** at github.com.
2. **Create a new public repository**, for example `valley-brief`. It must be public for free automatic updates.
3. **Upload all the files in this folder**, keeping the `.github/workflows` folder structure. Use "Add file → Upload files" in the repository.
4. **Turn on the website:** Settings → Pages → Source: "Deploy from a branch" → Branch: `main`, folder `/ (root)` → Save. After a minute your app is live at `https://YOUR-USERNAME.github.io/valley-brief/`.
5. **Turn on automatic updates:** open the Actions tab and enable workflows if asked. Then open "Update Valley Brief data" and click "Run workflow" once to test it. After that it runs every 30 minutes on its own.
6. **Optional, official mandi prices:** register for a free API key at data.gov.in, then in the repository go to Settings → Secrets and variables → Actions → New repository secret. Name it `DATA_GOV_KEY` and paste the key.

Total cost: ₹0. GitHub Pages and GitHub Actions are free for public repositories.

## Adding mandi rates yourself

Edit `prices.json` on GitHub (click the file, then the pencil icon). Each rate looks like this:

```json
[
  { "item": "Apple, Delicious A grade", "market": "Sopore", "price": "₹1,100 per box", "date": "2026-12-13" }
]
```

Only enter rates you have actually confirmed with a trader.

## Changing sources

Open `build.ps1`. Near the top:

- `$searches`: what news to look for in each section
- `$tiers`: which outlets count as official, trusted Kashmir media or trusted national media
- `$places`: the towns shown in the weather section
- `$roads`: the roads watched for closures
- `$junk`: words that mark a headline as low quality

## Running it on your own computer

In PowerShell, inside this folder:

```powershell
.\build.ps1
```

## Good to know

- News comes from Google News search feeds, which collect headlines from many publishers. The app shows headlines and links to the original articles; it does not copy articles.
- Road status is guessed from the latest headlines. It is not an official traffic feed.
- Labels are automatic. Review the feed daily, especially stories marked "One trusted source".
- If a repository has no activity for 60 days, GitHub may pause scheduled runs. Check the Actions tab now and then.
- Before calling it a news service publicly, read up on the IT Rules 2021 for digital news publishers.
