import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const api = new URL(process.env.PUBLIC_ORIGIN || 'about:blank');
if (api.protocol !== 'https:' || api.port || api.username || api.password ||
    api.pathname !== '/' || api.search || api.hash) {
  throw new Error('Set PUBLIC_ORIGIN to the Worker HTTPS origin without a path');
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
let html = await readFile('public/index.html', 'utf8');
const headers = [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  X-Frame-Options: DENY',
  '  Referrer-Policy: no-referrer',
  `  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src ${api.origin}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
  '/\n  Cache-Control: no-store, max-age=0',
  '/index.html\n  Cache-Control: no-store, max-age=0',
];
for (const name of ['app.js', 'app.css']) {
  const content = (await readFile('public/' + name, 'utf8')).replace('__API_ORIGIN__', api.origin);
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const asset = name.replace('.', '.' + hash + '.');
  html = html.replace('/' + name, '/' + asset);
  headers.push('/' + asset + '\n  Cache-Control: public, max-age=31536000, immutable');
  await writeFile('dist/' + asset, content);
}
await Promise.all([
  writeFile('dist/index.html', html),
  writeFile('dist/icon.svg', await readFile('public/icon.svg')),
  writeFile('dist/_headers', headers.join('\n') + '\n'),
]);
