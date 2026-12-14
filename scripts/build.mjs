// Builds M3U playlists from the iptv-org database (https://github.com/iptv-org/api).
// Usage: node scripts/build.mjs   -> writes dist/*.m3u and dist/index.html
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { isIP } from "node:net";

const API = "https://iptv-org.github.io/api";
const OUT = new URL("../dist/", import.meta.url);
const config = JSON.parse(
  await readFile(new URL("../playlists.config.json", import.meta.url), "utf8"),
);

async function load(name) {
  const res = await fetch(`${API}/${name}.json`);
  if (!res.ok) throw new Error(`Failed to fetch ${name}.json: ${res.status}`);
  return res.json();
}

const [channels, feeds, streams, logos] = await Promise.all(
  ["channels", "feeds", "streams", "logos"].map(load),
);

const channelById = new Map(channels.map((c) => [c.id, c]));
const feedByKey = new Map(feeds.map((f) => [`${f.channel}@${f.id}`, f]));
const mainFeed = new Map(
  feeds.filter((f) => f.is_main).map((f) => [f.channel, f]),
);
const logoFor = new Map();
for (const l of logos) {
  const key = l.feed ? `${l.channel}@${l.feed}` : l.channel;
  if (!logoFor.has(key)) logoFor.set(key, l.url);
}

// For playlists with trustedHostsOnly: skip streams served from bare IP addresses,
// dynamic-DNS hosts or personal proxies. These are almost always unofficial
// re-broadcasts and are also the least reliable.
const UNTRUSTED_HOST =
  /(\.|^)(ddns\.net|duckdns\.org|no-ip\.\w+|hopto\.org|zapto\.org|dyndns\.\w+|workers\.dev)$/i;
function isTrustedHost(url) {
  try {
    const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
    return !isIP(host) && !UNTRUSTED_HOST.test(host);
  } catch {
    return false;
  }
}

const qualityRank = (q) => parseInt(q ?? "0", 10) || 0;

// Resolve every stream to { channel, feed, stream }. Streams that iptv-org has not
// linked to a channel get a stand-in channel named after the stream title; they are
// only used by playlists that opt in with "addTitles".
const entries = [];
for (const s of streams) {
  const channel = channelById.get(s.channel) ?? {
    id: "",
    name: s.title,
    categories: [],
    country: null,
    is_nsfw: false,
    unlinked: true,
  };
  const feed =
    (s.feed && feedByKey.get(`${s.channel}@${s.feed}`)) ||
    mainFeed.get(s.channel) ||
    null;
  entries.push({ channel, feed, stream: s });
}

function matches(p, { channel, feed, stream }) {
  if (p.excludeNsfw && channel.is_nsfw) return false;
  if (p.trustedHostsOnly && !isTrustedHost(stream.url)) return false;
  if (channel.unlinked)
    return !!p.addTitles && new RegExp(p.addTitles, "i").test(channel.name);
  if (p.addChannels?.includes(channel.id)) return true;
  if (p.channels) return p.channels.includes(channel.id);
  const langs = feed?.languages ?? [];
  const byLang = p.languages?.some((l) => langs.includes(l));
  const byCountry = p.countries?.includes(channel.country);
  if ((p.languages || p.countries) && !byLang && !byCountry) return false;
  if (p.categories && !p.categories.some((c) => channel.categories.includes(c)))
    return false;
  return true;
}

const attr = (v) => String(v ?? "").replace(/"/g, "'");

function toM3U(items) {
  const lines = ["#EXTM3U"];
  for (const it of items) {
    lines.push(
      `#EXTINF:-1 tvg-id="${attr(it.tvgId)}" tvg-logo="${attr(it.logo)}" group-title="${attr(it.group)}",${it.title}`,
    );
    if (it.referrer) lines.push(`#EXTVLCOPT:http-referrer=${it.referrer}`);
    if (it.userAgent) lines.push(`#EXTVLCOPT:http-user-agent=${it.userAgent}`);
    lines.push(it.url);
  }
  return lines.join("\n") + "\n";
}

function build(p) {
  // Keep the best-quality stream per channel feed.
  const best = new Map();
  for (const e of entries) {
    if (!matches(p, e)) continue;
    const key = e.channel.unlinked
      ? `title:${e.channel.name.toLowerCase()}`
      : `${e.channel.id}@${e.feed?.id ?? ""}`;
    const prev = best.get(key);
    if (
      !prev ||
      qualityRank(e.stream.quality) > qualityRank(prev.stream.quality)
    )
      best.set(key, e);
  }
  // Drop unlinked streams whose title duplicates a channel already in the playlist.
  const linkedNames = new Set(
    [...best.values()]
      .filter((e) => !e.channel.unlinked)
      .map((e) => e.channel.name.toLowerCase()),
  );
  for (const [key, e] of best) {
    if (e.channel.unlinked && linkedNames.has(e.channel.name.toLowerCase()))
      best.delete(key);
  }
  const items = [...best.values()].map(({ channel, feed, stream }) => {
    const feedName =
      feed && !feed.is_main && !channel.name.endsWith(feed.name)
        ? ` ${feed.name}`
        : "";
    const tags = [stream.quality, ...(stream.labels ?? [])].filter(Boolean);
    return {
      tvgId: feed ? `${channel.id}@${feed.id}` : channel.id,
      logo:
        logoFor.get(`${channel.id}@${feed?.id}`) ??
        logoFor.get(channel.id) ??
        "",
      group: p.group,
      title: `${channel.name}${feedName}${tags.length ? ` (${tags.join(", ")})` : ""}`,
      url: stream.url,
      referrer: stream.referrer,
      userAgent: stream.user_agent,
    };
  });
  for (const x of p.extra ?? []) {
    items.push({
      tvgId: "",
      logo: x.logo ?? "",
      group: p.group,
      title: x.name,
      url: x.url,
    });
  }
  items.sort((a, b) => a.title.localeCompare(b.title));
  return items;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const summary = [];
const all = [];
for (const p of config.playlists) {
  const items = build(p);
  all.push(...items);
  await writeFile(new URL(`${p.id}.m3u`, OUT), toM3U(items));
  summary.push({ ...p, count: items.length });
  console.log(`${p.name.padEnd(20)} ${items.length} channels`);
}
await writeFile(new URL("all.m3u", OUT), toM3U(all));
console.log(`${"All (combined)".padEnd(20)} ${all.length} channels`);

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const rows = [
  { id: "all", name: "All playlists combined", count: all.length },
  ...summary,
]
  .map(
    (p) => `<li>
  <div><strong>${esc(p.name)}</strong><span class="count">${p.count} channel${p.count === 1 ? "" : "s"}</span></div>
  <div class="url"><code data-file="${p.id}.m3u"></code><button type="button">Copy</button></div>
</li>`,
  )
  .join("\n");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>My IPTV Playlists</title>
<style>
  :root { color-scheme: light dark; --fg:#1a1a1a; --muted:#666; --bg:#fafafa; --card:#fff; --line:#e3e3e3; --accent:#2457d6; }
  @media (prefers-color-scheme: dark) { :root { --fg:#eee; --muted:#9a9a9a; --bg:#121212; --card:#1c1c1c; --line:#2e2e2e; --accent:#7aa2ff; } }
  body { font: 16px/1.5 system-ui, sans-serif; margin:0; background:var(--bg); color:var(--fg); }
  main { max-width: 760px; margin: 0 auto; padding: 32px 20px; }
  h1 { margin: 0 0 4px; font-size: 1.6rem; }
  p { color: var(--muted); margin: 0 0 24px; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
  li { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; display: grid; gap: 8px; }
  li > div:first-child { display: flex; justify-content: space-between; gap: 12px; }
  .count { color: var(--muted); font-size: .9rem; white-space: nowrap; }
  .url { display: flex; gap: 8px; align-items: center; }
  code { flex: 1; overflow-x: auto; white-space: nowrap; font-size: .85rem; padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; }
  button { font: inherit; font-size: .85rem; padding: 6px 12px; border-radius: 6px; border: 1px solid var(--accent); background: none; color: var(--accent); cursor: pointer; }
  footer { margin-top: 28px; font-size: .85rem; color: var(--muted); }
  a { color: var(--accent); }
</style>
</head>
<body>
<main>
  <h1>My IPTV Playlists</h1>
  <p>Paste a playlist URL into any IPTV player (VLC, TiviMate, IPTV Smarters, Kodi…). Rebuilt daily from iptv-org. Last update: ${new Date().toISOString().slice(0, 10)}.</p>
  <ul>
${rows}
  </ul>
  <footer>Streams come from the public <a href="https://github.com/iptv-org/iptv">iptv-org</a> database. Live matches of the major football leagues are licensed to paid broadcasters and are not included.</footer>
</main>
<script>
  const base = new URL('.', location.href).href;
  for (const code of document.querySelectorAll('code[data-file]')) {
    code.textContent = base + code.dataset.file;
    code.nextElementSibling.addEventListener('click', async (e) => {
      await navigator.clipboard.writeText(code.textContent);
      e.target.textContent = 'Copied';
      setTimeout(() => (e.target.textContent = 'Copy'), 1500);
    });
  }
</script>
</body>
</html>
`;
await writeFile(new URL("index.html", OUT), html);
