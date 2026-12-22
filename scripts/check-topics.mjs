import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const errors = [];
const base = 'http://127.0.0.1:5666/';
const file = pathToFileURL('课件/七科互动课堂.html').href;
async function check(offline) {
  const page = await browser.newPage({
    offline,
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 130)));
  page.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push('离线课件访问网络');
    }
  });
  await page.goto(offline ? file : base);
  const cards = page.locator(offline ? '.library .lesson' : 'article a');
  await cards.first().waitFor();
  assert.equal(await cards.count(), lessons.length);
  const names = await cards.evaluateAll((list, local) => {
    const catalog = local
      ? JSON.parse(document.getElementById('lesson-list').textContent)
      : [];
    return list.map((el, i) => ({
      index: i,
      name: el.querySelector(local ? 'strong' : 'b').textContent.trim(),
      scene: local ? catalog[i].scene : el.hash.slice(1),
    }));
  }, offline);
  assert.equal(new Set(names.map((x) => x.scene)).size, lessons.length);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  await btn('初中').click();
  await btn('物理').click();
  await page.getByLabel('课标主题').selectOption({ label: '声与光' });
  await btn('变量探究').click();
  assert.equal(await cards.count(), 6);
  await page.getByRole('searchbox').fill('凸透镜');
  assert.equal(await cards.count(), 1);
  await page.reload();
  await cards.first().waitFor();
  const topics = new Set(
    lessons.filter((k) => Number(k.lessonId) > 1000).map((k) => k.scene),
  );
  const added = names.filter((k) => topics.has(k.scene));
  assert.equal(added.length, topics.size);
  let checked = 0;
  let plotted = 0;
  for (const { scene, name, index } of added) {
    try {
      await cards.nth(index).evaluate((el) => el.click());
      await page.locator('.topic-controls').waitFor();
      assert.equal(await page.locator('.pc-head h1').innerText(), name);
      const status = await page.evaluate(async () => {
        const pause = () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        await pause();
        const root = document.querySelector('.podium');
        const controls = root.querySelector('.topic-controls');
        const sheet = root.querySelector('.study-sheet');
        const webgl = root.querySelector('.specimen canvas');
        if (!sheet?.width || !webgl?.width) {
          throw new Error('装置未绘制');
        }
        const numeric = controls.querySelectorAll('input[type=number]');
        if (numeric.length === 2) {
          for (const field of numeric) {
            field.value = field.value === field.max ? field.min : field.max;
            field.dispatchEvent(new Event('input', { bubbles: true }));
          }
          await pause();
          root.querySelector('.plot-toggle').click();
          await pause();
          const input = root.querySelector('.plot-entry input');
          if (
            !numeric[1].disabled ||
            numeric[0].disabled ||
            !root.querySelector('.save').disabled
          ) {
            throw new Error('未能固定第二项或空值可以直接记录');
          }
          input.value = '0';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.form.requestSubmit();
          await pause();
          const answer = root.querySelector('.plot-entry strong')?.textContent;
          if (
            !answer ||
            /NaN|undefined|Infinity/.test(answer) ||
            root.querySelector('.save').disabled
          ) {
            throw new Error('小组输入零值后未生成有效差值');
          }
          controls.querySelector('button[aria-pressed="false"]').click();
          await pause();
          if (
            !numeric[0].disabled ||
            numeric[1].disabled ||
            !root.querySelector('.save').disabled
          ) {
            throw new Error('更换固定项未清除上次数值');
          }
          root.querySelector('.plot-entry .quantity button').click();
          await pause();
        } else {
          if (root.querySelector('.plot-toggle')) {
            throw new Error('观察类课例出现数值作图入口');
          }
          if (!root.querySelector('.save').disabled) {
            throw new Error('未选材料即可记录');
          }
          controls.querySelectorAll('button')[1].click();
          await pause();
          controls.querySelector('.contrast button').click();
        }
        await pause();
        if ([...numeric].some((el) => !el.validity.valid)) {
          throw new Error('输入超出范围');
        }
        root.querySelector('.save').click();
        await pause();
        const read = root.querySelector('.result strong')?.textContent;
        if (!read || /NaN|undefined|Infinity/.test(read)) {
          throw new Error('无有效读数');
        }
        root.querySelector('.tabs button:last-child').click();
        await pause();
        const record = root.querySelector('.log button');
        if (!record) {
          throw new Error('缺少记录');
        }
        record.click();
        await pause();
        return {
          plotted: numeric.length === 2,
          image: sheet.toDataURL().length,
          overflow: controls.scrollWidth - controls.clientWidth,
        };
      });
      assert.ok(status.image > 3000);
      if (status.plotted) {
        plotted++;
      }
      assert.ok(status.overflow <= 1, '控制区横向溢出 ' + status.overflow);
      const saved = await page.evaluate((key) => {
        const frames = JSON.parse(
          sessionStorage.getItem(key + '-frames') ?? '[]',
        );
        const trial = JSON.parse(sessionStorage.getItem(key) ?? '[]')[0];
        sessionStorage.removeItem(key + '-frames');
        return frames[0]?.length > 4000 && trial?.inquiry?.scene;
      }, 'ganxue-podium-' + scene);
      assert.equal(saved, scene);
      if (offline) {
        await page
          .locator('.pc-head button')
          .filter({ hasText: '课堂自测' })
          .evaluate((el) => el.click());
        await page
          .locator('.quiz button')
          .first()
          .evaluate((el) => el.click());
        await page.locator('.quiz [role=status]').waitFor();
      }
      await page.locator('.pc-back').evaluate((el) => el.click());
      await cards.first().waitFor();
      checked++;
      if (checked % 25 === 0) {
        console.log(offline ? '断网' : '在线', checked);
      }
    } catch (error) {
      throw new Error(scene + ' ' + name + ' ' + String(error).slice(0, 250), {
        cause: error,
      });
    }
  }
  assert.equal(plotted, 188);
  console.log(
    offline ? '断网' : '在线',
    checked,
    '节主题探究通过，其中',
    plotted,
    '节分组作图通过',
  );
  await page.close();
}
try {
  await Promise.all([check(true), check(false)]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
