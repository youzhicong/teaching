import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const all = await lessonList();
const base = 'http://127.0.0.1:5666/';
const file = pathToFileURL('课件/七科互动课堂.html').href;
const rows = all.filter((row) => ['化学', '物理'].includes(row.subject));
const errors = [];
async function visit(offline) {
  const p = await browser.newPage({
    offline,
    viewport: { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(14000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 150)));
  p.on('request', (r) => {
    if (offline && r.url().startsWith('http')) {
      errors.push('断网演示请求网络资源');
    }
  });
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => btn(name).click();
  const name = offline ? '断网' : '在线';
  await p.goto(offline ? file : base + '#filter');
  const cards = p.locator('.library .lesson');
  const show = async (scene) => {
    if (offline) {
      await cards
        .nth(all.findIndex((k) => k.scene === scene))
        .evaluate((el) => el.click());
    } else {
      await p.goto(base + '#' + scene);
    }
    await p
      .locator('.pc-head h1')
      .filter({ hasText: all.find((row) => row.scene === scene).title })
      .waitFor();
  };
  await show('filter');
  await p.getByLabel('老师提问', { exact: true }).fill('原来的问题');
  await click('错误演示');
  await p.getByLabel('先猜一猜', { exact: true }).fill('泥沙会进入接收杯');
  await click('演示错误');
  await p.waitForFunction(
    () => Number(document.querySelector('#fault-time')?.value) > 0,
  );
  await click('暂停演示');
  await click('继续演示');
  await btn('重播错误').waitFor();
  await click('揭晓结果');
  assert.match(await p.locator('.result').innerText(), /滤液浑浊/);
  await click('记录本次实验');
  await click('改正重做');
  assert.match(await p.locator('.result').innerText(), /已改正/);
  await click('记录本次实验');
  await click('去点评');
  await click('双组同屏');
  assert.equal(await p.locator('.photo img').count(), 2);
  assert.match(await p.locator('.values').first().innerText(), /滤液浑浊/);
  assert.match(await p.locator('.values').last().innerText(), /滤液澄清/);
  await p.locator('.paired .side').first().getByRole('button').click();
  assert.equal(await p.locator('#fault-time').inputValue(), '100');
  const download = p.waitForEvent('download');
  await click('本课报告 ↓');
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /泥沙会进入接收杯/);
  assert.match(html, /滤液浑浊/);
  assert.match(html, /滤液澄清/);
  assert.match(html, /改正方法/);
  await click('师生互动');
  await click('返回正常实验');
  assert.equal(
    await p.getByLabel('老师提问', { exact: true }).inputValue(),
    '原来的问题',
  );
  if (offline) {
    await p.locator('.pc-back').evaluate((el) => el.click());
  }
  let checked = 0;
  for (const row of rows) {
    try {
      await show(row.scene);
      const n = await p.evaluate(async () => {
        const next = () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        const toggle = document.querySelector('.fault-toggle');
        toggle.click();
        await next();
        const list = document.querySelector('#fault-select');
        if (!list?.length) {
          throw new Error('缺少错误情境');
        }
        const slider = document.querySelector('#fault-time');
        const save = document.querySelector('.save');
        for (let i = 0; i < list.length; i++) {
          list.selectedIndex = i;
          list.dispatchEvent(new Event('change', { bubbles: true }));
          await next();
          if (!save.disabled) {
            throw new Error('还未演示就能记录');
          }
          const sheet = document.querySelector('.mistake-sheet');
          if (!sheet?.width) {
            throw new Error('对照图没有绘制');
          }
          const image = sheet.toDataURL('image/webp', 0.65);
          slider.value = '100';
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          await next();
          if (save.disabled || sheet.toDataURL('image/webp', 0.65) === image) {
            throw new Error('演示后画面或记录无效');
          }
          document.querySelector('.result button').click();
          await next();
          const outcome = document.querySelector('.result strong')?.textContent;
          if (!outcome || /undefined|NaN|Infinity/.test(outcome)) {
            throw new Error('异常结果 ' + outcome);
          }
          document
            .querySelector(
              '.mistake-controls .row:first-child button:last-child',
            )
            .click();
          await next();
          if (
            document.querySelector('.result strong')?.textContent !== '已改正'
          ) {
            throw new Error('未能改正');
          }
        }
        const box = document.querySelector('.mistake-controls');
        if (box.scrollWidth > box.clientWidth + 1) {
          throw new Error('控制区溢出');
        }
        toggle.click();
        return list.length;
      });
      checked += n;
      if (offline) {
        await p.locator('.pc-back').evaluate((el) => el.click());
      }
      if (checked % 30 === 0) {
        console.log(name, checked);
      }
    } catch (error) {
      throw new Error(
        name + ' ' + row.scene + ' ' + String(error).slice(0, 180),
        { cause: error },
      );
    }
  }
  assert.equal(checked, 207);
  console.log(name, rows.length, '节物理和化学课', checked, '项错误演示通过');
  await p.close();
}
try {
  await Promise.all([visit(true), visit(false)]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
