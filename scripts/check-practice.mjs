import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const base = 'http://127.0.0.1:5666/';
const all = await lessonList();
const rows = all.filter((row) => ['化学', '物理'].includes(row.subject));
const errors = [];

// 读取原课例的基准值，分别通过两套页面的控件复现。断网页只接收数值，不加载在线模块。
async function targets() {
  const page = await browser.newPage();
  await page.goto(base + 'loading.html');
  const values = await page.evaluate(async () => {
    const { examples } = await import('/src/lab/mistakes/catalog.ts');
    const { taskFor } = await import('/src/lab/mistakes/tasks.ts');
    const targets = {};
    for (const [scene, list] of Object.entries(examples)) {
      targets[scene] = list.map((ex) => {
        const { change } = ex;
        switch (taskFor(ex).kind) {
          case 'bench':
            return [0];
          case 'circuit':
            return [1, 1, 1];
          case 'filter':
            return [0, 5];
          case 'lens':
            return [30, 15];
          case 'meniscus':
            return [0, 30];
          case 'meter':
            return [
              Number(ex.illustration === 'break' || scene === 'voltmeter'),
              0,
              1,
            ];
          case 'quantity':
            return [change.topic[change.axis][4]];
          case 'titration':
            return [];
          default:
            throw new Error('未知练习 ' + scene);
        }
      });
    }
    return targets;
  });
  await page.close();
  return values;
}
async function visit(offline, answers) {
  const name = offline ? '断网' : '在线';
  const page = await browser.newPage({
    offline,
    viewport: { width: offline ? 1024 : 1280, height: offline ? 768 : 720 },
  });
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 160)));
  page.on('request', (r) => {
    if (offline && r.url().startsWith('http')) {
      errors.push('离线排错请求了网络');
    }
  });
  page.setDefaultTimeout(12000);
  const button = (text) =>
    page.getByRole('button', { name: text, exact: true });
  const click = (text) => button(text).click();
  const field = (label) =>
    page.getByRole('spinbutton', { name: label, exact: true });
  const result = page.locator('.practice-result');
  const task = page.locator('#task-index');
  const save = page.locator('.save');
  const file = pathToFileURL('课件/七科互动课堂.html').href;
  await page.goto(offline ? file : base + '#lens');
  const open = async (scene) => {
    const row = all.find((row) => row.scene === scene);
    if (offline) {
      await page
        .locator('.library .lesson')
        .nth(all.indexOf(row))
        .evaluate((el) => el.click());
    } else {
      await page.goto(base + '#' + scene);
    }
    await page.locator('.pc-head h1').filter({ hasText: row.title }).waitFor();
  };
  const back = async () => {
    await click('返回正常实验');
    if (offline) {
      await page.locator('.pc-back').evaluate((el) => el.click());
    }
  };
  const point = async (x, y) => {
    const box = await page.locator('canvas.instrument').boundingBox();
    const scale = Math.min((box.width - 36) / 900, (box.height - 86) / 360);
    return [
      box.x + box.width / 2 + (x - 450) * scale,
      box.y + 68 + (box.height - 86) / 2 + (y - 180) * scale,
    ];
  };
  async function drag(x, y, u, v) {
    await page.mouse.move(...(await point(x, y)));
    await page.mouse.down();
    await page.mouse.move(...(await point(u, v)), { steps: 10 });
    await page.mouse.up();
  }
  async function check(pass) {
    await page.locator('.verify').click();
    await result
      .getByText(pass ? '操作通过' : '还需调整', { exact: true })
      .waitFor();
    assert.ok(await save.isEnabled());
  }
  await open('lens');
  await page.locator('#pc-question').fill('测试前的问题');
  await click('错误演示');
  await click('动手排错');
  await page.locator('#pc-prediction').fill('往左移动光屏');
  await check(false);
  await save.click();
  await drag(265 + 27 * 6.6, 274, 265 + 15 * 6.6, 274);
  assert.equal(await field('屏距').inputValue(), '15');
  assert.ok(await save.isDisabled());
  await check(true);
  await save.click();
  await click('下一组');
  assert.equal(await field('屏距').inputValue(), '27');
  assert.equal(await page.locator('#pc-prediction').inputValue(), '');
  await click('实验记录 · 2');
  await click('双组同屏');
  assert.equal(await page.locator('.photo img').count(), 2);
  await page.locator('.paired .side').last().getByRole('button').click();
  assert.equal(await field('屏距').inputValue(), '15');
  for (const action of ['本课报告 ↓', '导出表格 ↓']) {
    const download = page.waitForEvent('download');
    await click(action);
    const data = await readFile(await (await download).path(), 'utf8');
    for (const word of [
      '屏距 15 cm',
      '屏距 27 cm',
      '第 2 次核对',
      '往左移动光屏',
      '已通过',
      '待改进',
    ]) {
      assert.ok(data.includes(word), action + ' 缺少 ' + word);
    }
  }
  await click('师生互动');
  await result.getByText('操作通过', { exact: true }).waitFor();
  await click('教师演示');
  await page.locator('#fault-time').waitFor();
  await click('返回正常实验');
  assert.equal(await page.locator('#pc-question').inputValue(), '测试前的问题');
  if (offline) {
    await page.locator('.pc-back').evaluate((el) => el.click());
  }
  await open('meniscus');
  await click('动手排错');
  await drag(424, 77, 424, 177);
  assert.equal(await field('视线高度').inputValue(), '0');
  await check(false);
  await field('我的读数').fill('30');
  await check(true);
  await back();
  await open('titration');
  await click('动手排错');
  await task.selectOption('2');
  await check(false);
  assert.match(await result.innerText(), /0.30 mL/);
  await click('排气后复测');
  for (let i = 0; i < 2; i++) {
    await click('＋0.25 mL');
  }
  await check(true);
  await page.mouse.click(...(await point(411, 181)));
  await check(false);
  assert.match(await result.innerText(), /20.05/);
  await back();
  await open('filter');
  await click('动手排错');
  await drag(432, 125, 432, 85);
  await check(false);
  assert.match(await result.innerText(), /破口与纸边/);
  await click('滤纸 · 完整');
  await check(false);
  await drag(432, 85, 432, 125);
  await check(true);
  await back();
  await open('fault');
  await click('动手排错');
  await click('仪表位置 · 串联');
  await check(false);
  await page.mouse.click(...(await point(376, 277)));
  await check(true);
  await task.selectOption('3');
  await page.mouse.click(...(await point(177, 102)));
  await check(true);
  await back();
  console.log(name, '拖动、组合故障、换组、记录、复现和报告均通过');
  let count = 0;
  for (const row of rows) {
    try {
      await open(row.scene);
      await click('动手排错');
      count += await page.evaluate(async (values) => {
        const next = () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        const list = document.querySelector('#task-index');
        const save = document.querySelector('.save');
        if (!list?.length) {
          throw new Error('缺少排错入口');
        }
        for (let i = 0; i < list.length; i++) {
          list.selectedIndex = i;
          list.dispatchEvent(new Event('change', { bubbles: true }));
          await next();
          const sheet = document.querySelector(
            'canvas.instrument,canvas.mistake-sheet',
          );
          const panel = document.querySelector('.practice-controls');
          if (
            !sheet?.width ||
            !save.disabled ||
            panel.scrollWidth > panel.clientWidth + 1
          ) {
            throw new Error(
              '初始画布、记录状态或操作区异常 ' +
                i +
                ' ' +
                panel.scrollWidth +
                '/' +
                panel.clientWidth,
            );
          }
          const check = panel.querySelector('.verify');
          async function submit() {
            check.click();
            const start = performance.now();
            do {
              await next();
            } while (save.disabled && performance.now() - start < 5000);
          }
          await submit();
          const result = document.querySelector('.practice-result').innerText;
          if (
            !result.includes('还需调整') ||
            save.disabled ||
            /NaN|Infinity|undefined/.test(result)
          ) {
            throw new Error('初始故障未被识别 ' + result);
          }
          const edit =
            panel.querySelector('.fields button[aria-pressed=false]') ||
            panel.querySelector('.dose-row button');
          if (edit) {
            edit.click();
          } else {
            const bar = panel.querySelector('input[type=range]');
            bar.value = bar.value === bar.min ? bar.max : bar.min;
            bar.dispatchEvent(new Event('input', { bubbles: true }));
          }
          await next();
          if (!save.disabled || check.disabled) {
            throw new Error('改动后未重置结果');
          }
          if (!values[i].length) {
            const dose = panel.querySelectorAll('.dose-row button');
            dose[3].click();
            await next();
            for (let n = 0; n < 2; n++) {
              dose[1].click();
              await next();
            }
          } else {
            const fields = panel.querySelectorAll('.field');
            for (const [j, answer] of values[i].entries()) {
              const input = fields[j].querySelector('input[type=number]');
              if (input) {
                input.value = String(answer);
                if (!input.validity.valid) {
                  throw new Error('输入超出范围 ' + answer);
                }
                input.dispatchEvent(new Event('input', { bubbles: true }));
              } else {
                fields[j].querySelectorAll('button')[answer].click();
              }
              await next();
            }
          }
          await submit();
          const reviewed = document.querySelector('.practice-result').innerText;
          if (!reviewed.includes('操作通过') || save.disabled) {
            throw new Error('无法通过页面修复 ' + i + ' ' + reviewed);
          }
        }
        return list.length;
      }, answers[row.scene]);
      await back();
    } catch (error) {
      throw new Error(
        name + ' ' + row.scene + ' ' + String(error).slice(0, 270),
        { cause: error },
      );
    }
  }
  assert.equal(count, 207);
  console.log(name, rows.length, '节理化课', count, '项动手排错通过');
  await page.close();
}
try {
  const answers = await targets();
  await Promise.all([visit(true, answers), visit(false, answers)]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
