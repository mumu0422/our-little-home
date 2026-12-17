// 人工查看用的截图脚本：node tests/visual-check.mjs
// 不依赖外网，启动本地静态服务器并打开 demo 构建。
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, process.env.VISUAL_DIST ?? 'dist-demo');
const outDir = path.join(root, process.env.VISUAL_OUT ?? '.artifacts/screens');
mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1');
  let filePath = path.join(dist, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(dist)) {
    response.writeHead(403).end();
    return;
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = path.join(dist, 'index.html');
  response.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
  response.end(readFileSync(filePath));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/`;

const executablePath =
  process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath, headless: true });
const issues = [];

async function openPage(context) {
  const page = await context.newPage();
  page.on('pageerror', (error) => issues.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(`console: ${message.text()}`);
  });
  return page;
}

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const page = await openPage(mobile);
await page.goto(baseUrl, { waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(outDir, '01-auth-mobile.png') });
await page.getByRole('button', { name: '进入小屋' }).click();
await page.getByRole('heading', { name: /好|夜深了/ }).waitFor();
await page.waitForTimeout(450);
await page.screenshot({ path: path.join(outDir, '02-home-mobile.png') });

for (const [tab, name] of [
  ['任务', '03-tasks-mobile'],
  ['留言', '04-messages-mobile'],
  ['约定', '05-promises-mobile'],
]) {
  await page.getByRole('button', { name: tab, exact: true }).click();
  await page.waitForTimeout(480);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
}

await page.getByRole('button', { name: '打开我的名片与设置' }).click();
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(outDir, '06-profile-mobile.png') });
await page.getByRole('button', { name: '关闭' }).click();

await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole('button', { name: '首页', exact: true }).click();
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(outDir, '07-home-mobile-viewport.png') });

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 980 },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
});
const wide = await openPage(desktop);
await wide.goto(baseUrl, { waitUntil: 'networkidle' });
await wide.getByRole('button', { name: '进入小屋' }).click();
await wide.getByRole('heading', { name: /好|夜深了/ }).waitFor();
await wide.waitForTimeout(450);
await wide.screenshot({ path: path.join(outDir, '08-home-desktop.png') });
await wide.getByRole('button', { name: '任务', exact: true }).click();
await wide.waitForTimeout(480);
await wide.screenshot({ path: path.join(outDir, '09-tasks-desktop.png') });

await browser.close();
server.close();
console.log(JSON.stringify({ outDir, issues }, null, 2));
if (issues.length > 0) process.exitCode = 1;
