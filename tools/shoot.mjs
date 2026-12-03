// Take the staged screenshots from shots.json: one page load per
// shot, a short settle, then a 1280x480 JPEG at quality 82 into
// screenshots/. Usage: node tools/shoot.mjs [port] [chromePort]

import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, connectPage, screenshot, sleep } from './cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const port = Number(process.argv[2] || '8080');
const chromePort = Number(process.argv[3] || '9333');

const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
mkdirSync(join(root, 'screenshots'), { recursive: true });

const { child } = await launchChrome(chromePort);
try {
  for (const shot of shots) {
    const client = await connectPage(chromePort, `http://localhost:${port}/${shot.query}`);
    await sleep(1500);
    const out = join(root, 'screenshots', shot.name);
    await screenshot(client, out);
    const size = (await import('node:fs')).statSync(out).size;
    console.log(`${shot.name}: ${size} bytes`);
    await client.close();
  }
} finally {
  child.kill();
}
console.log('done');
