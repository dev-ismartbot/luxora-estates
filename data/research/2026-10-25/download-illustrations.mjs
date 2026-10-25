// Downloads only the explicitly licensed illustrative Pexels assets in this package.
// These files must never be presented as photographs/tours of the researched projects.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const output = resolve(root, '.artifacts/research-2026-10-25/illustrations');
const relativeOutput = relative(root, output);
if (isAbsolute(relativeOutput) || relativeOutput.startsWith('..'))
  throw new Error('Output outside workspace');
const { assets } = JSON.parse(
  await readFile(new URL('./illustrative-media.json', import.meta.url), 'utf8'),
);
await mkdir(output, { recursive: true });
const results = [];
let totalBytes = 0;
for (const asset of assets) {
  const url = new URL(asset.url);
  if (
    url.protocol !== 'https:' ||
    !['images.pexels.com', 'videos.pexels.com'].includes(url.hostname)
  )
    throw new Error('Unexpected asset host');
  if (!/^\d+\.(jpg|mp4)$/.test(asset.filename) || asset.is_property_media !== false)
    throw new Error('Invalid stock asset');
  const destination = resolve(output, asset.filename);
  if (relative(output, destination).startsWith('..')) throw new Error('Invalid destination');
  let bytes;
  try {
    bytes = await readFile(destination);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!bytes) {
    const response = await fetch(url, { signal: AbortSignal.timeout(90000), redirect: 'error' });
    if (!response.ok) throw new Error(`Asset ${asset.asset_id}: HTTP ${response.status}`);
    const type = response.headers.get('content-type') || '';
    if (!type.startsWith(asset.kind === 'video' ? 'video/' : 'image/'))
      throw new Error('Unexpected asset content type');
    const parts = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > 30 * 1024 * 1024)
        throw new Error(`Asset ${asset.asset_id} exceeds local 30 MiB ceiling`);
      parts.push(chunk);
    }
    bytes = Buffer.concat(parts);
  }
  if (
    asset.kind === 'image'
      ? !(bytes[0] === 0xff && bytes[1] === 0xd8)
      : bytes.toString('ascii', 4, 8) !== 'ftyp'
  )
    throw new Error('Unexpected file signature');
  totalBytes += bytes.length;
  if (totalBytes > 150 * 1024 * 1024) throw new Error('Media download ceiling exceeded');
  await writeFile(destination, bytes);
  results.push({
    ...asset,
    local_file: `.artifacts/research-2026-10-25/illustrations/${asset.filename}`,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  console.log(`${asset.asset_id}: ${bytes.length} bytes`);
}
await writeFile(
  resolve(output, 'download-manifest.json'),
  JSON.stringify(
    { downloaded_at: new Date().toISOString(), total_bytes: totalBytes, assets: results },
    null,
    2,
  ) + '\n',
);
console.log(`Downloaded ${results.length} illustrative assets. Not assigned to any real listing.`);
