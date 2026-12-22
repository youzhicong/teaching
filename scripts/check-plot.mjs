import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';
const all = await lessonList();

async function check(offline) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: offline
      ? ['--disable-webgl']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    const p = await browser.newPage({
      offline,
      viewport: { width: offline ? 1024 : 1366, height: 768 },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('断网时试图请求网络');
      }
    });
    p.setDefaultTimeout(9000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const voltage = field('输入电源电压');
    const resistance = field('输入电阻');
    const source = field('数值来源');
    const input = field('小组数值');
    const sets = field('对照条件');
    const save = button('记录本次实验');
    const result = () => p.locator('.plot-entry').innerText();
    const chart = p.locator('.class-graph');
    const dots = chart.locator('[data-point]');
    const footer = () => chart.locator('footer').innerText();
    const records = () => p.locator('.tabs button').last().click();
    async function enter(scene) {
      const n = all.findIndex((item) => item.scene === scene);
      if (offline) {
        if (await p.locator('.pc-back').isVisible()) {
          await p.locator('.pc-back').click();
        }
        await p
          .locator('.library .lesson')
          .nth(n)
          .evaluate((el) => el.click());
      } else {
        await p.goto('http://127.0.0.1:5666/#' + scene);
      }
      await p
        .locator('.pc-head h1')
        .filter({ hasText: all[n].title })
        .waitFor();
    }
    async function readFileFrom(name) {
      const saved = p.waitForEvent('download');
      await click(name);
      return readFile(await (await saved).path(), 'utf8');
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    await enter('ohm');
    await click('分组作图');
    assert.equal(await resistance.inputValue(), '10');
    assert.ok(await resistance.isDisabled());
    assert.ok(await field('电阻').isDisabled());
    assert.ok(await voltage.isEnabled());
    assert.ok(await save.isDisabled());
    assert.ok(await button('播放变化').isHidden());
    for (const [i, x] of [2, 4, 6].entries()) {
      if (i > 0) {
        await click('下一组');
      }
      assert.equal(await input.inputValue(), '');
      assert.ok(await save.isDisabled());
      await voltage.fill(String(x));
      await input.fill(['0.2', '0.45', '0.35'][i]);
      await input.press('Enter');
      assert.ok(await save.isEnabled());
      assert.match(
        await result(),
        [/差值 0 A/, /差值 \+0.05 A/, /差值 -0.25 A/][i],
      );
      await save.click();
    }
    await click('下一组');
    await click('固定电源电压');
    assert.ok(await voltage.isDisabled());
    assert.ok(await resistance.isEnabled());
    assert.equal(await voltage.inputValue(), '6');
    await resistance.fill('20');
    await input.fill('0');
    await click('核对');
    assert.match(await result(), /差值 -0.3 A/);
    await source.selectOption('measurement');
    assert.equal(await input.inputValue(), '');
    assert.ok(await save.isDisabled());
    await input.fill('0.29');
    await click('核对');
    await save.click();
    await click('下一组');
    await input.fill('0.31');
    await click('核对');
    await save.click();
    await click('去点评');
    await click('分组数据图');
    await dots.first().waitFor({ state: 'attached' });
    assert.equal(await sets.locator('option').count(), 2);
    assert.equal(await sets.inputValue(), '1');
    assert.match(
      await chart.innerText(),
      /2 次实测，0.29 A 至 0.31 A，平均 0.3 A/,
    );
    await chart.locator('.points button').first().click();
    assert.match(await footer(), /实测 0.29 A/);
    assert.match(await footer(), /差值 -0.01 A/);
    await sets.selectOption('0');
    assert.equal(await dots.count(), 3);
    assert.match(await chart.innerText(), /从 2 V 到 6 V/);
    await chart.locator('[data-point="1"] path').click();
    assert.match(await footer(), /第 2 组/);
    await p.locator('#comment').fill('再测一次电流');
    await click('只画小组值');
    assert.equal(await chart.locator('circle').count(), 0);
    assert.doesNotMatch(await chart.innerText(), /模型值从|差值|0.4 A/);
    assert.doesNotMatch(await p.locator('.log').innerText(), /0.4 A/);
    await click('叠加模型');
    assert.match(await footer(), /差值 \+0.05 A/);
    const overflow = await chart.evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ]);
    assert.deepEqual(overflow, [0, 0]);
    const csv = await readFileFrom('导出表格 ↓');
    assert.match(csv, /固定条件/);
    assert.match(csv, /电阻 = 10 Ω/);
    assert.match(csv, /实测/);
    assert.match(csv, /第 2 组.*再测一次电流/);
    const html = await readFileFrom('本课报告 ↓');
    assert.match(html, /分组数据图/);
    assert.match(html, /2 次实测，0.29 A 至 0.31 A，平均 0.3 A/);
    assert.match(html, /差 \+0.05 A/);
    const report = await browser.newPage({ offline: true });
    await report.setContent(html);
    assert.equal(await report.locator('figure svg').count(), 2);
    assert.equal(await report.locator('figure [data-point]').count(), 5);
    assert.equal(await report.locator('script').count(), 0);
    await report.close();
    await click('复现实验');
    await click('师生互动');
    assert.equal(await input.inputValue(), '0.45');
    assert.equal(await voltage.inputValue(), '4');
    assert.ok(await resistance.isDisabled());
    await input.fill('0.4');
    assert.ok(await save.isDisabled());
    await click('核对');
    await voltage.fill('5');
    await voltage.blur();
    assert.ok(await save.isDisabled());
    assert.equal(await input.inputValue(), '');
    await click('退出作图');
    assert.ok(await resistance.isEnabled());
    await click('分组作图');
    await click('自由接线');
    await click('返回原实验');
    await button('分组作图').waitFor();
    assert.ok(await voltage.isEnabled());
    if (!offline) {
      await p.reload();
    }
    await records();
    await click('分组数据图');
    await sets.selectOption('1');
    await chart.locator('.points button').first().click();
    await click('复现实验');
    await click('师生互动');
    assert.equal(await source.inputValue(), 'measurement');
    assert.equal(await input.inputValue(), '0.29');
    assert.ok(await voltage.isDisabled());
    await enter('solution');
    await click('分组作图');
    await input.fill('9');
    await click('核对');
    assert.match(await result(), /模型 10 % · 差值 -1 个百分点/);
    await save.click();
    await click('去点评');
    await click('分组数据图');
    await click('看数据表');
    assert.match(await p.locator('.class-data').innerText(), /差 -1 个百分点/);
    await enter('indicator');
    await p.locator('.topic-controls').waitFor();
    assert.ok(await button('分组作图').isHidden());
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '锁定条件、数值核对、分组作图、隐藏模型、点评复现、化学百分数及课后导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
