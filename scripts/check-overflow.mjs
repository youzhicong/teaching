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
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 150)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('离线课件发出网络请求');
      }
    });
    p.setDefaultTimeout(8000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const label = (name) => p.getByLabel(name, { exact: true });
    const task = label('溢水杯任务');
    const liquid = label('更换液体并复位');
    const level = label('初始液面距溢水口');
    const depth = label('柱底相对溢水口');
    const answer = label('实测浮力');
    const result = () => p.locator('.tank-result').innerText();
    const question = p.locator('#pc-question');
    const prediction = p.locator('#pc-prediction');
    const canvas = p.locator('.overflow-bench');
    const verify = async (force, value, pressure = false) => {
      await answer.fill(force);
      await label(pressure ? '上下面压强差' : '杯中液重').fill(value);
      await click('核对');
    };
    const layout = async () => {
      const clipped = await p.locator('.tank-controls').evaluate((el) => {
        const parent = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('select,input,button')]
          .filter((field) => {
            const r = field.getBoundingClientRect();
            return (
              r.left < parent.left ||
              r.right > parent.right ||
              r.bottom > parent.bottom
            );
          })
          .map(
            (field) => field.getAttribute('aria-label') || field.textContent,
          );
      });
      assert.deepEqual(clipped, [], '控件不能被裁切');
    };
    async function enter(scene, index) {
      const n = all.findIndex((row) => row.scene === scene);
      if (offline) {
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
      const original = await question.inputValue();
      await click('溢水杯实验');
      await canvas.waitFor();
      assert.equal(await task.inputValue(), String(index));
      await layout();
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function drag(from, to) {
      await p.waitForFunction(
        () => document.querySelector('.overflow-bench')?.width > 350,
      );
      const box = await canvas.boundingBox();
      const s = Math.min((box.width - 8) / 960, (box.height - 74) / 430);
      const x = box.x + box.width / 2 + (424 - 480) * s;
      const y = (d) =>
        box.y + 60 + (box.height - 68 - 430 * s) / 2 + (191 + 9.5 * d - 47) * s;
      await p.mouse.move(x, y(from));
      await p.mouse.down();
      await p.mouse.move(x, y(to), { steps: 12 });
      await p.mouse.up();
      assert.equal(await depth.inputValue(), String(to));
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    const initial = await enter('buoyancy', 0);
    await drag(-2, 5);
    await verify('0.5', '0.5');
    assert.match(await result(), /两个力相等/);
    await drag(5, 2);
    assert.equal(await answer.inputValue(), '');
    await click('受力分析');
    assert.match(await result(), /没有回流/);
    await task.selectOption('3');
    assert.equal(await level.inputValue(), '1');
    await click('设为全班起点');
    await prediction.fill('液重会偏小');
    await click('下放至 10 cm');
    assert.ok(await level.isDisabled());
    await verify('1.7', '1');
    assert.match(await result(), /再算浮力/);
    await answer.fill('1');
    assert.ok(await button('记录本次实验').isDisabled());
    await click('核对');
    assert.match(await result(), /再算液重/);
    await verify('1', '0.5');
    assert.match(await result(), /两个力不相等/);
    await click('记录本次实验');
    await click('下一组');
    assert.equal(await prediction.inputValue(), '');
    assert.equal(await depth.inputValue(), '-2');
    assert.equal(await answer.inputValue(), '');
    assert.equal(await level.inputValue(), '1');
    await click('补满重测');
    assert.equal(await level.inputValue(), '0');
    await click('下放至 10 cm');
    await verify('1', '1');
    assert.match(await result(), /两个力相等/);
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.photo img').count(), 2);
    assert.match(
      await p.locator('.values').first().innerText(),
      /1.000 N \/ 0.500 N/,
    );
    assert.match(
      await p.locator('.values').last().innerText(),
      /1.000 N \/ 1.000 N/,
    );
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /可对照 1 次 · 需重测 1 次/,
    );
    await click('回到实验台');
    for (const name of ['导出表格 ↓', '本课报告 ↓']) {
      const pending = p.waitForEvent('download');
      await click(name);
      const text = await readFile(await (await pending).path(), 'utf8');
      for (const term of [
        '液重会偏小',
        '初始缺液 50 mL',
        '学生填写浮力 1 N、液重 0.5 N',
        '两个力相等',
        '两个力不相等',
      ]) {
        assert.ok(text.includes(term), term);
      }
      if (name.includes('报告')) {
        assert.match(text, /需重测 1 次/);
      }
    }
    await click('师生互动');
    assert.equal(await label('杯中液重').inputValue(), '0.5');
    if (!offline) {
      await p.reload();
      assert.equal(await label('杯中液重').inputValue(), '0.5');
    }
    await click('复位');
    await level.selectOption('1.5');
    await click('下放至 10 cm');
    await verify('1', '0.25');
    assert.match(await result(), /初始缺液 75 mL/);
    await task.selectOption('4');
    assert.match(await result(), /暂时不要放回小杯/);
    await depth.fill('5');
    assert.match(await result(), /放回小杯，继续下放/);
    assert.equal(await answer.count(), 0);
    await click('放回小杯');
    await click('下放至 10 cm');
    await verify('1', '0.5');
    assert.match(await result(), /漏接 50 mL/);
    await task.selectOption('5');
    await liquid.selectOption('2');
    await click('下放至 10 cm');
    assert.ok(await button('空杯去皮').isDisabled());
    await verify('1.2', '1.6');
    assert.match(await result(), /40 g/);
    await verify('1.2', '1.2');
    assert.match(await result(), /两个力相等/);
    await click('3D 近看');
    if (offline) {
      await p.locator('.toast').filter({ hasText: 'WebGL' }).waitFor();
      await canvas.waitFor();
    } else {
      await p.locator('.apparatus .model canvas').waitFor();
      assert.match(
        await p.locator('.apparatus .ribbon').innerText(),
        /1.500 N · 160 g/,
      );
      await click('补满重测');
      assert.match(
        await p.locator('.apparatus .ribbon').innerText(),
        /2.700 N · 0 g/,
      );
      await click('取走小杯');
      await depth.fill('5');
      assert.match(await result(), /漏接 50 mL/);
      await click('放回小杯');
      await click('下放至 10 cm');
      assert.match(
        await p.locator('.apparatus .ribbon').innerText(),
        /1.500 N · 60 g/,
      );
      await p.mouse.move(472, 330);
      await p.mouse.down();
      await p.mouse.move(524, 360, { steps: 6 });
      await p.mouse.up();
      await click('重置视角');
      await click('全景操作');
    }
    await leave(initial);
    for (const [scene, index] of [
      ['hydro', 1],
      ['netforce', 2],
    ]) {
      const q = await enter(scene, index);
      await liquid.selectOption('1');
      await depth.fill('15');
      if (!offline) {
        await click('3D 近看');
        assert.match(await result(), /上表面 400 Pa · 下表面 1200 Pa/);
        await click('全景操作');
      }
      await verify('0.8', '1200', true);
      assert.match(await result(), /下表面压强减去/);
      await verify('0.8', '800', true);
      assert.match(await result(), /两项正确/);
      await click('受力分析');
      assert.match(await result(), /压强差 800 Pa/);
      await depth.fill('10');
      assert.equal(await answer.inputValue(), '');
      assert.match(await result(), /浮力 0.800 N/);
      await leave(q);
    }
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '溢水杯三节课、六个任务、拖动与读数、误操作、分组对照和报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
