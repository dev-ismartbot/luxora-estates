import fs from 'node:fs/promises';
const dir = 'data/property-research';
const catalogs = JSON.parse(await fs.readFile(`${dir}/catalogs.json`, 'utf8'));
const clean = (s = '') =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ')
    .trim();
async function page(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(25000),
    headers: { 'User-Agent': 'LuxoraPropertyResearch/1.0 (public factual research; no images)' },
  });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  const html = await response.text();
  if (/access denied|verify you are human|just a moment/i.test(html.slice(0, 3000)))
    throw Error('Access challenge');
  return { html, finalUrl: response.url };
}
function links(html, base) {
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const u = new URL(m[1], base);
      if (u.protocol === 'https:')
        out.push({ url: u.href.split('#')[0].split('?')[0], label: clean(m[2]) });
    } catch {
      // Ignore invalid navigation URLs.
    }
  }
  return out;
}
async function mapLimit(items, n, fn) {
  const out = [];
  let index = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (index < items.length) {
        const i = index++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}
const expansions = [];
for (const c of catalogs) {
  for (const l of c.links ?? []) {
    if (
      (c.publisher === 'Berkeley Group' &&
        /^\/developments\/[^/]+$/.test(new URL(l.url).pathname) &&
        !/portfolio|coming-soon|completed|commercial|for-rent/.test(l.url)) ||
      (c.publisher === 'Emaar' && /\/our-communities\//.test(l.url)) ||
      (c.publisher === 'Taylor Wimpey Spain' && /\/area\/|\/property\/$/.test(l.url))
    )
      expansions.push({ ...c, ...l, links: undefined });
  }
}
const uniqueExp = [...new Map(expansions.map((x) => [x.url, x])).values()];
const extra = await mapLimit(uniqueExp, 3, async (c) => {
  try {
    const p = await page(c.url);
    return { ...c, links: links(p.html, p.finalUrl) };
  } catch (e) {
    return { ...c, error: e.message };
  }
});
catalogs.push(...extra);
await fs.writeFile(`${dir}/catalogs-expanded.json`, JSON.stringify(catalogs, null, 2));
const candidates = [];
for (const c of catalogs)
  for (const l of c.links ?? []) {
    const p = new URL(l.url).pathname;
    let ok = false;
    if (c.publisher === 'Godrej Properties')
      ok = /^\/[^/]+\/residential\/[^/]+$/.test(p) && !p.includes('undefined');
    if (c.publisher === 'SOBHA Limited')
      ok =
        /^\/(bengaluru|chennai|gift-city-gujarat|delhi-ncr|hyderabad|kochi|kozhikode|pune|thiruvananthapuram|thrissur)\/[^/]+\/$/.test(
          p,
        ) || /^\/city\/mumbai\/sobha-/.test(p);
    if (c.publisher === 'Toll Brothers') ok = /^\/luxury-homes-for-sale\/[^/]+\/[^/]+$/.test(p);
    if (c.publisher === 'Berkeley Group')
      ok = /^\/developments\/[^/]+\/[^/]+/.test(p) && !p.includes('/plots/');
    if (c.publisher === 'Emaar') ok = /^\/en\/properties\/[^/]+/.test(p);
    if (c.publisher === 'Taylor Wimpey Spain') ok = /^\/property\/[^/]+\/$/.test(p);
    if (ok)
      candidates.push({
        publisher: c.publisher,
        country: c.country,
        url: l.url,
        catalogUrl: c.url,
        label: l.label,
      });
  }
const unique = [...new Map(candidates.map((c) => [c.url.replace(/\/$/, ''), c])).values()];
console.log(
  'Candidate counts',
  JSON.stringify(
    Object.fromEntries(
      [...new Set(unique.map((c) => c.publisher))].map((k) => [
        k,
        unique.filter((c) => c.publisher === k).length,
      ]),
    ),
  ),
);
await fs.writeFile(`${dir}/candidates.json`, JSON.stringify(unique, null, 2));
// Limit first pass per source; fetch additional candidates only if the target needs them.
const cap = {
  'SOBHA Limited': 36,
  'Godrej Properties': 105,
  'Toll Brothers': 130,
  'Berkeley Group': 55,
  Emaar: 55,
  'Taylor Wimpey Spain': 45,
};
const work = Object.entries(cap).flatMap(([k, n]) =>
  unique.filter((c) => c.publisher === k).slice(0, n),
);
const records = await mapLimit(work, 4, async (c, i) => {
  try {
    const p = await page(c.url);
    const title = clean(p.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
    const h1 = clean(p.html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
    const canonical = p.html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
    const metadata = {};
    for (const m of p.html.matchAll(/<meta\b[^>]+>/gi)) {
      const name = m[0].match(/(?:name|property)=["']([^"']+)/i)?.[1];
      const value = m[0].match(/content=["']([^"']*)/i)?.[1];
      if (name && value) metadata[name] = clean(value);
    }
    const jsonld = [];
    for (const m of p.html.matchAll(
      /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    )) {
      try {
        jsonld.push(JSON.parse(m[1]));
      } catch {
        // Malformed source JSON-LD does not become a verified fact.
      }
    }
    const r = {
      ...c,
      sourcePageTitle: title,
      sourceHeading: h1,
      canonicalUrl: canonical ?? null,
      finalUrl: p.finalUrl,
      metadata,
      jsonld,
      checkedAt: new Date().toISOString(),
      httpStatus: 200,
    };
    await fs.writeFile(
      `${dir}/page-${String(i).padStart(3, '0')}.json`,
      JSON.stringify(r, null, 2),
    );
    if ((i + 1) % 20 === 0) console.log('Checked', i + 1, 'of', work.length);
    return r;
  } catch (e) {
    return { ...c, error: e.message };
  }
});
await fs.writeFile(`${dir}/checked-pages.json`, JSON.stringify(records, null, 2));
console.log('Finished', records.filter((x) => !x.error).length, 'successful of', records.length);
