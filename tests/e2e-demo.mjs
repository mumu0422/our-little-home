// Demo 构建的端到端冒烟测试：node tests/e2e-demo.mjs（需先构建 dist-demo）。
// Demo 数据只存在同一个浏览器里；这里通过退出再换另一个演示账号登录，
// 验证两个人看到的是同一份本地预览数据（云端共享需按 README 配置后实测）。
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, process.env.E2E_DIST ?? 'dist-demo');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1');
  let filePath = path.join(dist, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(dist)) return void response.writeHead(403).end();
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) filePath = path.join(dist, 'index.html');
  response.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
  response.end(readFileSync(filePath));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

const executablePath =
  process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath, headless: true });
// 使用手机尺寸的普通鼠标上下文，便于用 page.mouse 真实按下、移动、松开手柄。
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
const steps = [];
async function step(name, action) {
  await action();
  steps.push(name);
  console.log(`  ✓ ${name}`);
}
const nav = (name) => page.getByRole('button', { name, exact: true });
// 拖动中的 DragOverlay 也是 .task-card，断言真实列表时一律排除它。
const taskCards = page.locator('.task-card:not(.task-card--overlay)');
async function signIn(email, password) {
  await page.getByLabel('邮箱', { exact: true }).fill(email);
  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByRole('button', { name: '进入小屋' }).click();
}
async function signOut() {
  await page.getByRole('button', { name: '打开我的名片与设置' }).click();
  await page.getByRole('button', { name: '退出登录' }).click();
  await expect(page.getByRole('button', { name: '进入小屋' })).toBeVisible();
}

try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await step('未登录只看到登录页，没有公开注册入口', async () => {
    await expect(page.getByRole('heading', { name: '我们的小屋' })).toBeVisible();
    await expect(page.getByRole('button', { name: '注册' })).toHaveCount(0);
    await expect(page.getByText('这里没有公开注册')).toBeVisible();
  });
  await signIn('me@demo.love', 'ourhome2026');
  await expect(page.getByRole('heading', { name: /好|夜深了/ })).toBeVisible();

  await step('首页显示在一起的天数、开始日期、寄语，演示标识可见', async () => {
    await expect(page.locator('.hero-days__number')).toHaveText(/^\d+$/);
    await expect(page.getByText('2026年8月12日')).toBeVisible();
    await expect(page.locator('.quote-card')).toBeVisible();
    await expect(page.getByText('演示模式', { exact: false }).first()).toBeVisible();
  });

  await nav('任务').click();
  await expect(taskCards).toHaveCount(4);
  await step('新增任务并保存到演示数据', async () => {
    await page.getByLabel('下一件想一起做的事').fill('一起看星星');
    await page.getByRole('button', { name: '添加任务' }).click();
    await expect(taskCards).toHaveCount(5);
    await expect(taskCards.filter({ hasText: '一起看星星' })).toBeVisible();
  });

  await step('勾选完成后文字划掉，可再次取消', async () => {
    await page.getByRole('checkbox', { name: '勾选完成“一起看星星”' }).click();
    const card = taskCards.filter({ hasText: '一起看星星' });
    await expect(card).toHaveClass(/is-done/);
    await expect(card.getByRole('checkbox')).toBeChecked();
    const decoration = await card.locator('.task-title').evaluate((node) => getComputedStyle(node).textDecorationLine);
    expect(decoration).toContain('line-through');
    await card.getByRole('checkbox').click();
    await expect(card).not.toHaveClass(/is-done/);
    await expect(card.getByRole('checkbox')).not.toBeChecked();
    await card.getByRole('checkbox').click();
    await expect(card).toHaveClass(/is-done/);
  });

  await step('鼠标按住手柄拖动排序，顺序持久化', async () => {
    const before = await taskCards.locator('.task-title').allTextContents();
    expect(before[before.length - 1]).toBe('一起看星星');
    const handle = page.getByRole('button', { name: '按住拖动排序：一起看星星' });
    const box = await handle.boundingBox();
    const firstTitle = taskCards.locator('.task-title').first();
    const targetBox = await firstTitle.boundingBox();
    if (!box || !targetBox) throw new Error('没有找到拖动手柄的位置');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y - 16, { steps: 8 });
    // 手柄位于卡片中部；拖到第一行上方一点，让悬浮卡片中心越过第一行中心。
    await page.mouse.move(box.x + box.width / 2, targetBox.y - 100, { steps: 24 });
    await page.waitForTimeout(220);
    await page.mouse.up();
    await expect(taskCards.locator('.task-title').first()).toHaveText('一起看星星');
    await expect(taskCards.filter({ hasText: '一起看星星' })).toHaveClass(/is-done/);
  });

  await step('刷新页面后仍从同一份数据恢复新增、勾选和排序', async () => {
    await page.waitForTimeout(700);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(taskCards.locator('.task-title').first()).toHaveText('一起看星星');
    await expect(taskCards.filter({ hasText: '一起看星星' })).toHaveClass(/is-done/);
    await expect(taskCards).toHaveCount(5);
  });

  await step('删除任务前二次确认，删除后刷新不再出现', async () => {
    await page.getByRole('button', { name: '删除任务：一起看星星' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: '先留着' }).click();
    await expect(taskCards.filter({ hasText: '一起看星星' })).toBeVisible();
    await page.getByRole('button', { name: '删除任务：一起看星星' }).click();
    await page.getByRole('button', { name: '删除', exact: true }).click();
    await expect(taskCards.filter({ hasText: '一起看星星' })).toHaveCount(0);
    await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(taskCards).toHaveCount(4);
    await expect(taskCards.filter({ hasText: '一起看星星' })).toHaveCount(0);
  });

  await nav('留言').click();
  await expect(page.locator('.message-card:not(.message-card--pending)')).toHaveCount(3);
  const note = '今天也想你一点点。';
  await step('发布留言后立即出现在最上面，带昵称、时间和“我”的标记', async () => {
    await page.getByLabel('留言内容').fill(note);
    await page.getByRole('button', { name: '留在这里' }).click();
    const first = page.locator('.message-card:not(.message-card--pending)').first();
    await expect(first).toContainText(note);
    await expect(first.locator('.message-card__name')).toHaveText('阿慕');
    await expect(first.locator('.message-card__body')).toHaveText(note);
    await expect(first.locator('time')).toHaveAttribute('datetime', /.+/);
    await expect(first).toHaveClass(/is-mine/);
  });

  await signOut();
  await signIn('ta@demo.love', 'ourhome2026');
  // 退出登录不会丢掉当前网址里的栏目（#messages），重新登录后回到留言板。
  await expect(page.getByRole('heading', { name: '留言板' })).toBeVisible();
  await step('换成小满登录，能读到阿慕刚留的话，且不再标成“我的”', async () => {
    const message = page.locator('.message-card:not(.message-card--pending)', { hasText: note });
    await expect(message).toBeVisible();
    await expect(message.locator('.message-card__name')).toHaveText('阿慕');
    await expect(message).not.toHaveClass(/is-mine/);
  });

  const reply = '我也有好好想你。';
  await step('小满回复后两条留言都在，刷新后仍存在', async () => {
    await page.getByLabel('留言内容').fill(reply);
    await page.getByRole('button', { name: '留在这里' }).click();
    const first = page.locator('.message-card:not(.message-card--pending)').first();
    await expect(first).toContainText(reply);
    await expect(first.locator('.message-card__name')).toHaveText('小满');
    await expect(first).toHaveClass(/is-mine/);
    await expect(page.locator('.message-card', { hasText: note })).toBeVisible();
    await page.waitForTimeout(450);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('.message-card', { hasText: reply })).toBeVisible();
    await expect(page.locator('.message-card', { hasText: note })).toBeVisible();
  });

  await nav('约定').click();
  await expect(page.locator('.promise-card')).toHaveCount(4);
  const promise = '再忙也要说晚安';
  await step('新增小约定', async () => {
    await page.getByLabel('写下一件想一起守住的小事').fill('每天都说晚安');
    await page.getByRole('button', { name: '添加约定' }).click();
    await expect(page.locator('.promise-card')).toHaveCount(5);
    await expect(page.locator('.promise-card', { hasText: '每天都说晚安' })).toBeVisible();
  });
  await step('修改约定内容', async () => {
    await page.getByRole('button', { name: '修改约定：每天都说晚安' }).click();
    await page.getByLabel('约定内容').fill(promise);
    await page.getByRole('button', { name: '保存修改' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.promise-card', { hasText: promise })).toBeVisible();
    await expect(page.locator('.promise-card', { hasText: '每天都说晚安' })).toHaveCount(0);
  });
  await step('关闭约定后刷新仍是关闭状态，再次启用成功', async () => {
    const off = page.getByRole('switch', { name: `关闭约定：${promise}` });
    await expect(off).toHaveAttribute('aria-checked', 'true');
    await off.click();
    await expect(page.getByRole('switch', { name: `启用约定：${promise}` })).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('.promise-card', { hasText: promise })).toHaveClass(/is-paused/);
    await page.waitForTimeout(500);
    await page.reload({ waitUntil: 'networkidle' });
    const on = page.getByRole('switch', { name: `启用约定：${promise}` });
    await expect(on).toHaveAttribute('aria-checked', 'false');
    await on.click();
    await expect(page.getByRole('switch', { name: `关闭约定：${promise}` })).toHaveAttribute('aria-checked', 'true');
    await page.waitForTimeout(450);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('switch', { name: `关闭约定：${promise}` })).toHaveAttribute('aria-checked', 'true');
  });

  await step('修改昵称后留言作者名跟着更新', async () => {
    await page.getByRole('button', { name: '打开我的名片与设置' }).click();
    await page.getByLabel('我的昵称').fill('小满满');
    await page.getByRole('button', { name: '保存昵称' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await nav('留言').click();
    await expect(page.locator('.message-card', { hasText: reply }).locator('.message-card__name')).toHaveText('小满满');
  });

  await step('退出后刷新不会回到小屋，旧会话已失效', async () => {
    await signOut();
    await page.waitForTimeout(350);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('button', { name: '进入小屋' })).toBeVisible();
    await expect(taskCards).toHaveCount(0);
  });

  if (errors.length > 0) throw new Error(`浏览器报错：\n${errors.join('\n')}`);
  console.log(JSON.stringify({ ok: true, steps: steps.length, errors }, null, 2));
} catch (error) {
  await page.screenshot({ path: path.join(root, '.artifacts', 'e2e-failure.png'), fullPage: true }).catch(() => {});
  console.error(`FAILED after ${steps.length} steps: ${error instanceof Error ? error.message : String(error)}`);
  console.error(JSON.stringify(errors));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
