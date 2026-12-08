import { writeFile } from "node:fs/promises";

const SITE = "https://docs.sportmonks.com/sitemap.xml";
const MAX_PAGES = 5000;      // safety limit
const CONCURRENCY = 5;       // be polite
const DELAY_MS = 100;
const TIMEOUT_MS = 15000;

const origin = new URL(SITE).origin;
const visitedSitemaps = new Set();
const pageUrls = new Set();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": "url-lister/1.0" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return { text: await res.text(), type: res.headers.get("content-type") || "" };
}

function extractTags(xml, tag) {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}\\s*>`, "gi");
  return [...xml.matchAll(regex)].map((m) =>
    m[1].trim().replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&")
  );
}

// ---------- 1. Sitemap strategy ----------

async function discoverSitemapUrls() {
  const candidates = new Set([
    `${origin}/sitemap.xml`,
    `${origin}/sitemap_index.xml`,
    `${origin}/sitemap-index.xml`,
  ]);

  try {
    const { text } = await fetchText(`${origin}/robots.txt`);
    for (const m of text.matchAll(/^\s*sitemap:\s*(\S+)/gim)) candidates.add(m[1]);
  } catch {
    /* no robots.txt, fine */
  }
  return [...candidates];
}

async function crawlSitemap(url) {
  if (visitedSitemaps.has(url)) return;
  visitedSitemaps.add(url);

  let xml;
  try {
    ({ text: xml } = await fetchText(url));
  } catch {
    return; // missing or broken sitemap, just skip
  }
  if (!/<(urlset|sitemapindex)[\s>]/i.test(xml)) return; // not really a sitemap

  console.log(`Reading sitemap: ${url}`);

  if (/<sitemapindex[\s>]/i.test(xml)) {
    for (const block of extractTags(xml, "sitemap")) {
      const loc = extractTags(block, "loc")[0];
      if (loc) await crawlSitemap(loc);
    }
    return;
  }

  for (const loc of extractTags(xml, "loc")) {
    if (/^https?:\/\//i.test(loc)) pageUrls.add(loc);
  }
}

// ---------- 2. Link-crawl fallback ----------

const SKIP_EXT =
  /\.(png|jpe?g|gif|svg|webp|ico|pdf|zip|gz|mp4|mp3|css|js|json|xml|woff2?|ttf|map)$/i;

function normalize(href, base) {
  try {
    const u = new URL(href, base);
    if (u.origin !== origin) return null;          // same site only
    if (!/^https?:$/.test(u.protocol)) return null; // skip mailto:, tel:, etc.
    if (SKIP_EXT.test(u.pathname)) return null;
    u.hash = "";
    if (u.pathname.length > 1 && u.pathname.endsWith("/")) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.href;
  } catch {
    return null;
  }
}

function extractLinks(html, base) {
  const links = new Set();
  for (const m of html.matchAll(/<a\s[^>]*?href\s*=\s*["']([^"']+)["']/gi)) {
    const url = normalize(m[1].replace(/&amp;/g, "&"), base);
    if (url) links.add(url);
  }
  return links;
}

async function crawlLinks() {
  console.log("No sitemap found, crawling links instead...");
  const start = normalize(SITE, SITE);
  const seen = new Set([start]);
  const queue = [start];

  async function worker() {
    while (queue.length && pageUrls.size < MAX_PAGES) {
      const url = queue.shift();
      try {
        const { text, type } = await fetchText(url);
        if (!type.includes("text/html")) continue;

        pageUrls.add(url);
        console.log(`[${pageUrls.size}] ${url}`);

        for (const link of extractLinks(text, url)) {
          if (!seen.has(link)) {
            seen.add(link);
            queue.push(link);
          }
        }
      } catch (err) {
        console.warn(`Skip ${url}: ${err.message}`);
      }
      await sleep(DELAY_MS);
    }
  }

  // Workers share the queue. Each exits when it sees an empty queue,
  // so restart until nothing is left in flight.
  let idle = 0;
  while ((queue.length || idle < 1) && pageUrls.size < MAX_PAGES) {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    idle++;
    if (!queue.length) break;
  }
}

// ---------- Run ----------

try {
  for (const sitemapUrl of await discoverSitemapUrls()) {
    await crawlSitemap(sitemapUrl);
  }

  if (pageUrls.size === 0) await crawlLinks();

  const urls = [...pageUrls].sort();
  await writeFile("urls.txt", urls.join("\n") + "\n");
  await writeFile(
    "urls.csv",
    ["url", ...urls.map((u) => `"${u.replace(/"/g, '""')}"`)].join("\n") + "\n"
  );

  console.log(`\nSitemaps visited: ${visitedSitemaps.size}`);
  console.log(`Unique page URLs: ${urls.length}`);
} catch (error) {
  console.error("Extraction failed:", error.message);
  process.exitCode = 1;
}