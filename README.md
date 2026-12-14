# My IPTV Playlists

Custom M3U playlists built from the [iptv-org](https://github.com/iptv-org/iptv) database and hosted on GitHub Pages. They are rebuilt every day.

| Playlist | File |
|---|---|
| Nepali Channels | `nepali.m3u` |
| Hindi Channels | `hindi.m3u` |
| English Channels | `english.m3u` |
| Champions League | `champions-league.m3u` |
| Premier League | `premier-league.m3u` |
| LaLiga | `laliga.m3u` |
| Bundesliga | `bundesliga.m3u` |
| Kids Channels | `kids.m3u` |
| Everything | `all.m3u` |

Playlist URL: `https://<your-github-username>.github.io/<repo-name>/<file>`

## Edit the playlists
Change `playlists.config.json`:
- `languages`: ISO 639-3 codes (`nep`, `hin`, `eng`, …)
- `countries`: ISO country codes (`NP`, `IN`, …)
- `categories`: iptv-org categories (`kids`, `sports`, `news`, …)
- `channels`: exact iptv-org channel ids (find them at https://iptv-org.github.io)
- `extra`: your own streams as `{ "name": "...", "url": "...", "logo": "..." }`. Add only streams you are licensed to watch.

Streams served from bare IP addresses or dynamic-DNS hosts are skipped. These are usually unofficial re-broadcasts and break often.

## Build locally
```
npm run build      # writes dist/
npm run preview    # build + serve at http://localhost:3000
```
