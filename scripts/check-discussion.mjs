import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const base = 'http://127.0.0.1:5666/';
const errors = [];
async function page(offline = false, width = 1366) {
  const p = await browser.newPage({
    offline,
    viewport: { width, height: 840 },
  });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
  if (offline) {
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) {
        errors.push('离线页面发出了网络请求');
      }
    });
  }
  return p;
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
async function respond(p, name, text) {
  await p.getByLabel('小组名').fill(name);
  await p.getByLabel('同屏回答').fill(text);
  await button(p, '提交回答').click();
  await p.locator('.entry').filter({ hasText: text }).first().waitFor();
}
async function reply(p, name, text) {
  const card = p.locator('.entry').filter({ hasText: name }).first();
  await button(card, '老师回复').click();
  await card.getByLabel('老师点评').fill(text);
  await button(card, '发送回复').click();
  await card.locator('.comment').filter({ hasText: text }).waitFor();
}
async function end(p) {
  await button(p, '结束互动').click();
  await button(p, '确认结束').click();
  await button(p, '发起提问').waitFor();
}
try {
  const t = await page();
  await t.goto(base + '?mode=challenge#slice');
  await t.locator('#answer').fill('五六条');
  await t.locator('#answer').press('Enter');
  await t.locator('.invalid').waitFor();
  assert.equal(await t.locator('#cut').isDisabled(), true);
  await t.locator('#answer').fill('三角形');
  await t.locator('#reason').fill('有三条棱相交');
  await t.locator('#answer').press('Enter');
  await t.getByLabel('输入切面偏移').fill('60');
  assert.equal(await t.locator('#cut').inputValue(), '60');
  await button(t, '验证结果').click();
  await t.locator('.correct').waitFor();
  assert.match(await t.locator('.submitted').innerText(), /有三条棱相交/);
  await button(t, '下一关').click();
  assert.equal(await t.locator('#reason').inputValue(), '');
  await t.locator('#class-question').fill('刀口经过五个面，截面有几条边？');
  await button(t, '向全班提问').click();
  await respond(t, '松树组', '五边形');
  await reply(t, '松树组', '请数一数截面的边。');
  await button(t, '带入验证').click();
  await t.locator('#cut').fill('20');
  await button(t, '验证结果').click();
  await t.locator('.correct').waitFor();
  await button(t, '师生互动').click();
  await end(t);
  await t.goto(base + '#lever');
  await t.setViewportSize({ width: 1280, height: 720 });
  const state = (name) =>
    t.locator('.ribbon').filter({ hasText: name }).waitFor();
  const record = button(t, '记录本次实验');
  await state('左端下沉');
  assert.equal(await t.getByText(/扫码|学生页/).count(), 0);
  await t.getByLabel('老师提问').fill('右侧要挂在什么位置？');
  await button(t, '随机点组').click();
  assert.notEqual(await t.getByLabel('上台小组').inputValue(), '第 1 组');
  await t.getByLabel('上台小组').fill('青松组');
  await t.getByLabel('先猜一猜').fill('8 cm');
  await button(t, '计时').click();
  await button(t, '暂停').click();
  await button(t, '板书').click();
  const box = await t.locator('.chalkboard').boundingBox();
  assert.ok(box);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height * 0.427;
  await t.mouse.move(cx, cy);
  await t.mouse.down();
  await t.mouse.move(cx + 70, cy + 60, { steps: 10 });
  await t.mouse.up();
  assert.equal(await t.locator('polyline[points]').count(), 1);
  await button(t, '撤销').click();
  assert.equal(await t.locator('polyline[points]').count(), 0);
  await button(t, '结束板书').click();
  await t.getByLabel('实验观察与解释').fill('左侧下沉，右边需要向外移。');
  await record.click();
  await button(t, '去点评').click();
  await t.getByLabel('老师点评').fill('试着比较两边力和距离的乘积。');
  await button(t, '下一组上台').click();
  await t.getByLabel('上台小组').fill('飞鸟组');
  assert.equal(await t.getByLabel('先猜一猜').inputValue(), '');
  await t.getByLabel('先猜一猜').fill('12 cm');
  await button(t, '扶平').click();
  await state('已扶平');
  assert.equal(await record.isDisabled(), true);
  await button(t, '正视').click();
  const gap = Math.min(box.width / 25.3, box.height / 12.7);
  await t.waitForTimeout(150);
  await t.mouse.move(cx + gap * 4, cy + gap);
  await t.mouse.down();
  await t.mouse.move(cx + gap * 6, cy + gap, { steps: 12 });
  await t.mouse.up();
  assert.equal(await t.getByLabel('右侧刻度').inputValue(), '12');
  await button(t, '松手').click();
  await state('水平平衡');
  await button(t, '标注').click();
  await t.getByLabel('实验观察与解释').fill('钩码少的一侧，需要挂得更远。');
  await button(t, '揭晓结果').click();
  assert.match(await t.locator('.result').innerText(), /6 = 6 N·cm/);
  await record.click();
  assert.ok(
    await t
      .locator('.save')
      .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
    '记录按钮超出投影范围',
  );
  await button(t, '去点评').click();
  await button(t, '全班对照').click();
  assert.equal(await t.locator('tbody tr').count(), 2);
  await t.locator('tbody button').first().click();
  await state('左端下沉');
  assert.equal(await t.getByLabel('右侧刻度').inputValue(), '8');
  assert.match(await t.getByLabel('老师点评').inputValue(), /乘积/);
  const output = t.waitForEvent('download');
  await button(t, '导出表格 ↓').click();
  const csv = await readFile(await (await output).path(), 'utf8');
  assert.match(csv, /青松组/);
  assert.match(csv, /飞鸟组/);
  assert.match(csv, /乘积/);
  await t.reload();
  await button(t, '实验记录 · 2').click();
  await button(t, '清空记录').click();
  await button(t, '确认清空').click();
  await button(t, '师生互动').click();
  await button(t, '从空台开始').click();
  await button(t, '装上杠杆').click();
  await state('空杆调平');
  await button(t, '螺母向右 →').click();
  await button(t, '螺母向右 →').click();
  await state('空杆已调平');
  await button(t, '挂上左侧钩码').click();
  await button(t, '挂上右侧钩码').click();
  await state('右端下沉');
  await t.getByLabel('右侧刻度').fill('6');
  assert.equal(await record.isDisabled(), true);
  await state('水平平衡');
  await button(t, '自由探索与挑战').click();
  await button(t, '讲台实验').click();
  assert.equal(await t.getByLabel('右侧刻度').inputValue(), '6');
  console.log(
    '电脑讲台通过，已验证装杆调平、实际拖挂、扶平松手、读数、板书、问答、分组、回放与导出。',
  );
  const local = await page(true, 1024);
  await local.setViewportSize({ width: 1024, height: 768 });
  await local.goto(pathToFileURL('课件/数学与物理互动课堂.html').href);
  await local.locator('.ribbon').filter({ hasText: '左端下沉' }).waitFor();
  await button(local, '自由探索与挑战').click();
  await button(local, '动手挑战').click();
  await button(local, '用本题现场提问').click();
  await button(local, '动手实验').click();
  await local.getByLabel('输入右侧格数').fill('4');
  await button(local, '写下实验结果').click();
  await button(local, '提交回答和模型').click();
  await local.locator('.view-model').click();
  assert.equal(await local.getByLabel('输入实验偏移').count(), 0);
  assert.equal(await local.getByLabel('输入右侧格数').inputValue(), '4');
  await button(local, '返回讲台').click();
  await end(local);
  await button(local, '实验大厅').click();
  await local.getByText(/正方体截面与外接球/).click();
  await button(local, '慢放切割').click();
  await local.waitForTimeout(350);
  await button(local, '暂停切割').click();
  const position = await local.getByLabel('偏移百分比').inputValue();
  assert.ok(Number(position) > 0 && Number(position) < 88);
  await local.waitForTimeout(120);
  assert.equal(await local.getByLabel('偏移百分比').inputValue(), position);
  await local.getByLabel('偏移百分比').fill('68');
  await button(local, '揭晓结果').click();
  assert.match(await local.locator('.result').innerText(), /正三角形/);
  await button(local, '记录本次实验').click();
  await button(local, '回中心').click();
  assert.match(await local.locator('.result').innerText(), /正六边形/);
  await button(local, '自由斜切').click();
  await local.getByLabel('偏移百分比').fill('20');
  assert.match(await local.locator('.result').innerText(), /五边形/);
  await local.getByLabel('横向斜率').fill('0');
  assert.match(await local.locator('.result').innerText(), /四边形/);
  await button(local, '记录本次实验').click();
  await button(local, '实验记录 · 2').click();
  await local.locator('.log button').first().click();
  assert.equal(await local.getByLabel('偏移百分比').inputValue(), '68');
  assert.ok(
    await local.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    '断网课件通过，已验证同屏回答、老师演示、两课切换、截面测量与复现。',
  );
} finally {
  await browser.close();
}
