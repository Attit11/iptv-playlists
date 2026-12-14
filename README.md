# My IPTV Playlists

Custom M3U playlists built from the [iptv-org](https://github.com/iptv-org/iptv) database and hosted on GitHub Pages. They are rebuilt every day at 12:00 AM EST (05:00 UTC).

## All channels in one link

```
https://attit11.github.io/iptv-playlists/all.m3u
```

Paste this into any IPTV player (VLC, TiviMate, IPTV Smarters, Kodi…). Every playlist below shows up inside it as its own group. To browse and copy individual playlist links, open **https://attit11.github.io/iptv-playlists/**.

## Individual playlists

| Playlist | File |
|---|---|
| Nepali | `nepali.m3u` |
| Hindi Religious | `hindi-religious.m3u` |
| Hindi Movies | `hindi-movies.m3u` |
| Hindi All | `hindi.m3u` |
| English | `english.m3u` |
| English Movies | `english-movies.m3u` |
| Sports | `sports.m3u` |
| Cricket | `cricket.m3u` |
| Kids | `kids.m3u` |
| Series | `series.m3u` |
| News | `news.m3u` |
| Everything | `all.m3u` |

Playlist URL: `https://attit11.github.io/iptv-playlists/<file>`, e.g. https://attit11.github.io/iptv-playlists/nepali.m3u

## Edit the playlists
Change `playlists.config.json`:
- `languages`: ISO 639-3 codes (`nep`, `hin`, `eng`, …)
- `countries`: ISO country codes (`NP`, `IN`, …)
- `categories`: iptv-org categories (`kids`, `sports`, `news`, …)
- `channels`: exact iptv-org channel ids (find them at https://iptv-org.github.io)
- `extra`: your own streams as `{ "name": "...", "url": "...", "logo": "..." }`. Add only streams you are licensed to watch.
- `excludeNsfw`: `true` leaves adult channels out of that playlist
- `addChannels`: extra iptv-org channel ids to include on top of the filters
- `addTitles`: a case-insensitive pattern (e.g. `bollywood|hindi`) that adds streams iptv-org hasn't linked to a channel, matched by title

## Build locally
```
npm run build      # writes dist/
npm run preview    # build + serve at http://localhost:3000
```
