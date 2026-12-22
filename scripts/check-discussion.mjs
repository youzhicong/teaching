import assert from 'node:assert/strict';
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
  const link = t.getByRole('link', { name: /打开学生页/ });
  await link.waitFor();
  const join = new URL(await link.getAttribute('href'), base).href;
  const a = await page(false, 390);
  const b = await page(false, 375);
  await t.locator('.caption').filter({ hasText: '刀口经过五个面' }).waitFor();
  for (const [p, alias, content] of [
    [a, '松树组', '我猜是五边形，因为经过五个面。'],
    [b, '竹子组', '我想知道五边形的面积怎么求？'],
  ]) {
    await p.goto(join);
    await p.getByText('刀口经过五个面，截面有几条边？').waitFor();
    await p.locator('canvas').waitFor();
    if (p === a) {
      await p.getByLabel('输入实验偏移').fill('20');
      assert.equal(await p.locator('.shape').innerText(), '五边形');
    } else {
      await p.getByLabel('附上当前模型').uncheck();
    }
    await p.locator('#alias').fill(alias);
    await p.locator('#content').fill(content);
    await button(p, '发送给老师').click();
    await p.getByText('已送达，等待老师回复。').waitFor();
  }
  await t.locator('.entry').filter({ hasText: '竹子组' }).waitFor();
  await t.locator('.distribution').filter({ hasText: '五边形 × 1' }).waitFor();
  assert.equal(await t.locator('.view-model').count(), 1);
  await t.locator('.view-model').click();
  assert.equal(await t.getByLabel('输入实验偏移').inputValue(), '20');
  await button(t, '对照原题').click();
  assert.equal(await t.getByLabel('输入实验偏移').inputValue(), '0');
  await button(t, '学生提交').click();
  await t.getByLabel('输入实验偏移').fill('80');
  const pine = t.locator('.entry').filter({ hasText: '松树组' });
  await button(pine, '老师回复').click();
  await button(pine, '附上当前演示').click();
  await pine.getByLabel('老师点评').fill('比较一下更靠近顶点时的切口。');
  await button(pine, '发送回复').click();
  await button(a, '查看老师演示 ↗').click();
  assert.equal(await a.getByLabel('输入实验偏移').inputValue(), '80');
  await button(a, '查看提交时的模型').click();
  assert.equal(await a.getByLabel('输入实验偏移').inputValue(), '20');
  assert.equal(await button(b, '查看老师演示 ↗').count(), 0);
  await button(t, '学生提交').click();
  assert.equal(await t.getByLabel('输入实验偏移').inputValue(), '20');
  await button(t, '返回讲台').click();
  assert.equal(await t.locator('#cut').inputValue(), '0');
  await reply(t, '竹子组', '先尝试分成三个三角形。');
  await b.getByText(/先尝试分成三个三角形/).waitFor();
  assert.equal(await a.getByText(/竹子组|先尝试分成三个三角形/).count(), 0);
  assert.equal(await b.getByText(/松树组/).count(), 0);
  await button(t, '带入验证').click();
  await t.locator('#cut').fill('20');
  await button(t, '验证结果').click();
  await t.locator('.correct').waitFor();
  await button(t, '师生互动').click();
  await t.reload();
  await button(t, '师生互动').click();
  await t.locator('.comment').first().waitFor();
  await button(t, '＋ 再提一题').click();
  await t.getByLabel('老师的问题').fill('怎样切出正方形？');
  await button(t, '发起提问').click();
  await a.getByText('怎样切出正方形？').waitFor();
  assert.equal(await a.getByLabel('输入实验偏移').inputValue(), '0');
  await b.getByText('怎样切出正方形？').waitFor();
  await end(t);
  await a.getByText(/课堂已结束/).waitFor();
  await t.goto(base + '?mode=challenge#lever');
  await button(t, '把本题发给全班').click();
  await link.waitFor();
  const leverLink = new URL(await link.getAttribute('href'), base).href;
  // 同一个学生标签页继续进入物理课。
  const c = a;
  await c.goto(leverLink);
  await c.getByLabel('输入右侧格数').fill('4');
  await button(c, '填入实验结果').click();
  assert.match(await c.locator('#content').inputValue(), /水平平衡/);
  await button(c, '发送给老师').click();
  await t.locator('.view-model').click();
  assert.equal(await t.locator('.shape').innerText(), '水平平衡');
  await end(t);
  console.log(
    '在线课堂通过：输入、两组作答、点评隔离、带入验证、刷新恢复、换题、结束。',
  );
  const local = await page(true, 390);
  await local.goto(pathToFileURL('课件/数学与物理互动课堂.html').href);
  await button(local, '实验大厅').click();
  await local.getByText(/杠杆的平衡条件/).click();
  await button(local, '动手挑战').click();
  await button(local, '把本题发给全班').click();
  await button(local, '动手实验').click();
  await local.getByLabel('输入右侧格数').fill('4');
  await button(local, '写下实验结果').click();
  await button(local, '提交回答和模型').click();
  await local.locator('.view-model').click();
  assert.equal(await local.getByLabel('输入右侧格数').inputValue(), '4');
  await button(local, '返回讲台').click();
  await respond(local, '一组', '第4格');
  await reply(local, '一组', '试着拖动右侧钩码。');
  await button(local, '带入验证').click();
  await local.getByLabel('输入右臂刻度').fill('4');
  assert.equal(await local.locator('#arm').inputValue(), '4');
  await button(local, '验证结果').click();
  await local.locator('.correct').waitFor();
  await button(local, '师生互动').click();
  await end(local);
  assert.ok(
    await local.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log('离线课堂通过：断网同屏提问、作答、老师回复与杠杆验证。');
} finally {
  await browser.close();
}
