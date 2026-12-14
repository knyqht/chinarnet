# ChinarNet on Instagram

After every ChinarNet data update (every 30 minutes), `.github/workflows/instagram.yml` checks for something new worth posting.
If it finds one, it makes the post with a caption and, once posting is switched on, posts it.

| Post | When | What it shows |
|---|---|---|
| `exam_alert` | as soon as one appears | A new JKSSB or JKPSC admit card, answer key, result or advert |
| `weather_reel` | once a day, 07:00–11:00 | 20-second reel on real NASA satellite imagery with snow cover, temperatures pinned on the map, snow forecast and road alerts |
| `news_reel` | whenever a strong new story appears | 20-second reel of a confirmed J&K story (official, or 2+ outlets), with a photo of the place when a good freely licensed one exists |
| `idea_card` | once a day, 12:00–17:00 | A startup, jobs or education idea from Global lens, asking "Could this work in J&K?" |
| `ca_carousel` | once a day, 18:00–22:00 | The day's top 5 J&K stories, one per slide |
| `weekly_roundup` | Sunday evening | The week's top stories |

Pacing (in `config.json` → `pacing`): at most 8 posts a day, at least 75 minutes apart, nothing between 23:00 and 07:00 India time.
Exam alerts come first, then weather, the evening round-up, ideas and news.

**Pictures.** Everything is drawn by `social/render.html`. Weather reels use NASA's satellite imagery (public domain).
Place photos come only from Wikimedia Commons, only under licences that allow reuse (CC0, public domain, CC BY, CC BY-SA),
only large ones (1600 px or wider), preferring photos Commons rates as Quality images. Each carries its credit on the reel and in the caption.
Photos and videos from news outlets or YouTube channels are not used: they belong to the publishers.

**Sound.** `social/sound.mjs` composes each reel's soundtrack: a music bed (news, tense or weather mood) with whooshes,
an impact, clicks, pin blips and a closing chime timed to the animation. No outside music or recordings.

**Captions** say the ChinarNet website and app are launching soon. They have no links.

## Learning what works

48 hours after each post, its reach, saves, shares, comments and likes become a score per 100 followers.
Post types that score under 40% of the average are posted half as often; types over 150% get one more a day.
`social/report.md` shows the numbers by post type and by time of day.

## Posting is OFF

Nothing is posted until **both** of these are true:

1. `social/config.json` has `"enabled": true`
2. The repository secret `IG_ACCESS_TOKEN` is set

Until then each post is only a draft: a preview and the caption in `social/drafts/`, and the full images and videos in the
"instagram-drafts" download on that run's page (Actions → Instagram posts).

## Switching it on (only when the owner says start)

1. In the Instagram app: Settings → Account type and tools → switch to a **Professional account** (Creator or Business).
2. At developers.facebook.com, create an app, add the **Instagram** product and choose "API setup with Instagram login".
   Add the ChinarNet Instagram account, allow `instagram_business_basic`, `instagram_business_content_publish`
   and `instagram_business_manage_insights`, and generate an access token.
3. In GitHub: Settings → Secrets and variables → Actions → New repository secret, named `IG_ACCESS_TOKEN`, holding that token.
   Newer Meta apps use "Unified login": create a configuration with a **system-user access token** (never expires) and the
   permissions `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, then generate the token from it.
   Put the Instagram account id shown on that page in `config.json` → `igUserId`. Instagram-login keys (starting "IG") also work.
4. Optional, so the token renews itself before its 60 days run out: a fine-grained GitHub token limited to this repository with
   **Secrets: Read and write**, saved as the secret `IG_SECRETS_TOKEN`. Without it, `social/report.md` warns before the token expires.
5. Set `"enabled": true` in `social/config.json` (and the account name in `"handle"`).

To make one by hand: Actions → Instagram posts → Run workflow, and optionally pick the type.

## YouTube Shorts

Every reel (news and weather) is also uploaded to the ChinarNet YouTube channel as a Short, with the
headline as its title and the Instagram caption as its description ("Subscribe to ChinarNet…", plus #Shorts).
Image posts are not sent to YouTube.

- Keys: the YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN repository secrets (Google Cloud project
  "ChinarNet Poster", published "In production" so the key does not expire).
- Settings: `youtube` in config.json. `privacy` is `private` until Google approves the YouTube API audit,
  because YouTube keeps uploads from unreviewed apps private anyway; then set it to `public`.
- At most `maxPerDay` uploads a day (YouTube's free allowance is about 6). A YouTube failure never stops
  the Instagram post; it is listed under "Recent problems" in report.md, and views appear in a YouTube table.

## Phone notifications

After each post the robot sends a notification through [ntfy](https://ntfy.sh), a free app with no account:
"Posted" (tap to open the post), "Held back" (with the reasons the checks found) or "Posting failed".

1. Install the ntfy app on the phone and subscribe to a topic with a long, random name (anyone who knows the name can read the messages).
2. In GitHub: Settings → Secrets and variables → Actions → New repository secret, name `NTFY_TOPIC`, value the same topic name.

Without the secret nothing is sent.
