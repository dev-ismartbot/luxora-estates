import fs from 'node:fs/promises';

const dir = 'data/property-research';
await fs.mkdir(dir, { recursive: true });
const sources = [
  ['Godrej Properties', 'India', 'https://www.godrejproperties.com/sitemap'],
  ['SOBHA Limited', 'India', 'https://www.sobha.com/sobha-projects/'],
  ['SOBHA Limited', 'India', 'https://www.sobha.com/residential/'],
  ['Toll Brothers', 'United States', 'https://www.tollbrothers.com/luxury-homes/i'],
  ['Berkeley Group', 'United Kingdom', 'https://www.berkeleygroup.co.uk/developments'],
  ['Emaar', 'United Arab Emirates', 'https://www.emaar.com/en/property-for-sale'],
  ['Emaar', 'United Arab Emirates', 'https://www.emaar.com/en'],
  ['Taylor Wimpey Spain', 'Spain', 'https://www.taylorwimpeyspain.com/'],
  [
    'Portugal Sothebys Realty',
    'Portugal',
    'https://www.portugal-sothebysrealty.com/eng/properties',
  ],
];
const clean = (s) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
async function fetchPage(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(35000),
    headers: { 'User-Agent': 'LuxoraPropertyResearch/1.0 (public factual research; no images)' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  if (/access denied|verify you are human|just a moment/i.test(html.slice(0, 3000)))
    throw new Error('Access challenge');
  return { html, finalUrl: response.url };
}
const catalogs = await Promise.all(
  sources.map(async ([publisher, country, url]) => {
    try {
      const { html, finalUrl } = await fetchPage(url);
      const links = [];
      for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        try {
          const href = new URL(match[1], finalUrl);
          if (href.protocol !== 'https:') continue;
          links.push({ url: href.href.split('#')[0].split('?')[0], label: clean(match[2]) });
        } catch {
          // Ignore non-URL navigation targets.
        }
      }
      return {
        publisher,
        country,
        url,
        links: [...new Map(links.map((x) => [x.url, x])).values()],
      };
    } catch (error) {
      return { publisher, country, url, error: error.message };
    }
  }),
);
await fs.writeFile(`${dir}/catalogs.json`, JSON.stringify(catalogs, null, 2));
for (const c of catalogs) console.log(c.publisher, c.links?.length ?? c.error);
