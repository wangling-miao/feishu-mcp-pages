import { spawnSync } from 'node:child_process';

const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token, PAGES_PROJECT_NAME: name } = process.env;
if (!/^[a-f0-9]{32}$/i.test(account || '') || !token || !/^[a-z0-9][a-z0-9-]{0,57}$/.test(name || '')) {
  throw new Error('Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and PAGES_PROJECT_NAME');
}

const build = spawnSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });
if (build.status !== 0) throw new Error('Pages build failed');

const projects = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects`;
const auth = { Authorization: 'Bearer ' + token };
let response = await fetch(`${projects}/${name}`, { headers: auth });
if (response.status === 404) {
  response = await fetch(projects, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, production_branch: 'main' }),
  });
}
const result = await response.json();
if (!response.ok || !result.success) {
  throw new Error('Unable to open Pages project: ' + (result.errors || []).map(({ code, message }) => `${code} ${message}`).join(', '));
}
if (result.result.source) throw new Error('This Pages project is connected to Git. Deploy from its production branch.');

const deployment = spawnSync('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', 'dist',
  '--project-name', name, '--branch', result.result.production_branch || 'main'], { stdio: 'inherit' });
if (deployment.error) throw deployment.error;
if (deployment.status !== 0) throw new Error('Pages deployment failed');
