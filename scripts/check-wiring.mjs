import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const all = await lessonList();
const scenes = [
  'fault',
  'series',
  'parallel',
  'resistance',
  'voltmeter',
  'power',
  'ohm',
  'joule',
  'rheostat',
];
const base = 'http://127.0.0.1:5666/';
const errors = [];
async function visit(offline) {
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
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('离线页面请求网络');
      }
    });
    const tag = offline ? '断网' : '在线';
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const label = (name) => p.getByLabel(name, { exact: true });
    const preset = (value) => label('布置电路').selectOption(value);
    const state = () => p.locator('.wiring-result').innerText();
    const setup = async (scene) => {
      const row = all.find((r) => r.scene === scene);
      if (offline) {
        await p
          .locator('.library .lesson')
          .nth(all.indexOf(row))
          .evaluate((el) => el.click());
      } else {
        await p.goto(base + '#' + scene);
      }
      await p.locator('.pc-head h1').filter({ hasText: row.title }).waitFor();
      const q = await p.locator('#pc-question').inputValue();
      await click('自由接线');
      await p.locator('canvas.wire-bench').waitFor();
      return q;
    };
    const back = async (q) => {
      await click('返回原实验');
      assert.equal(await p.locator('#pc-question').inputValue(), q);
      if (offline) {
        await p.locator('.pc-back').evaluate((el) => el.click());
      }
    };
    const check = async (pattern) => {
      await click('核对接法');
      assert.match(await state(), pattern);
    };
    const linked = async (a, b, drag) => {
      if (drag) {
        await button(a).dragTo(button(b));
      } else {
        await click(a);
        await click(b);
      }
    };
    await p.goto(
      offline ? pathToFileURL('课件/七科互动课堂.html').href : base + '#fault',
    );
    const original = await setup('fault');
    await p.locator('#pc-prediction').fill('两灯串联时电流相同');
    await click('闭合开关');
    await check(/回路未通/);
    await click('记录本次实验');
    await linked('电流表负端', '乙灯右端', true);
    assert.match(await state(), /5 根导线/);
    await click('切换刀闸');
    await check(/接线通过/);
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.photo img').count(), 2);
    assert.match(await p.locator('.values').last().innerText(), /0.3 A/);
    await p.locator('.paired .side').first().getByRole('button').click();
    await button('断开开关').waitFor();
    for (const format of ['导出表格 ↓', '本课报告 ↓']) {
      const wait = p.waitForEvent('download');
      await click(format);
      const doc = await readFile(await (await wait).path(), 'utf8');
      for (const token of [
        '回路未通',
        '接线通过',
        '电流表负端—乙灯右端',
        '两灯串联时电流相同',
      ]) {
        assert.ok(doc.includes(token), format + token);
      }
    }
    await click('师生互动');
    assert.match(await state(), /回路未通/);
    if (offline) {
      await preset('clear');
    } else {
      await click('空台接线');
    }
    assert.ok(await button('记录本次实验').isDisabled());
    const series = [
      ['电源正极', '开关左端'],
      ['开关右端', '甲灯左端'],
      ['甲灯右端', '乙灯左端'],
      ['乙灯右端', '电流表正端'],
      ['电流表负端', '电源负极'],
    ];
    for (const [i, [a, b]] of series.entries()) {
      await linked(a, b, i % 2 === 1);
      assert.match(await state(), new RegExp(i + 1 + ' 根导线'));
    }
    await click('遮住读数');
    await click('闭合开关');
    await check(/接线通过/);
    assert.ok(!/ W/.test(await state()));
    await click('显示读数');
    await click('看电流');
    await click('拆线');
    await label('选择导线').selectOption('1');
    await click('拆除所选');
    await click('结束拆线');
    await check(/开关断开/);
    await click('撤销');
    await check(/接线通过/);
    await linked('电源正极', '电源负极', false);
    assert.match(await state(), /短路保护/);
    await click('撤销');
    await check(/接线通过/);
    await preset('1');
    await preset('save');
    await preset('example');
    await click('下一组');
    await click('闭合开关');
    await check(/甲灯被短接/);
    await preset('2');
    await click('闭合开关');
    await check(/仪表反偏/);
    await preset('3');
    await click('闭合开关');
    await check(/无负载电流/);
    await label('接线任务').selectOption('adjust');
    await preset('example');
    await click('闭合开关');
    await check(/接线通过/);
    await label('变阻器阻值').fill('30');
    await check(/0.225 W/);
    const box = await p.locator('canvas.wire-bench').boundingBox();
    const scale = Math.min((box.width - 26) / 960, (box.height - 75) / 434);
    const point = (x, y) => [
      box.x + box.width / 2 + (x - 480) * scale,
      box.y + 62 + (box.height - 73) / 2 + (y - 217) * scale,
    ];
    await p.mouse.move(...point(856, 74));
    await p.mouse.down();
    await p.mouse.move(...point(776, 74), { steps: 8 });
    await p.mouse.up();
    assert.equal(await label('变阻器阻值').inputValue(), '10');
    await p.mouse.move(...point(890, 74));
    assert.equal(await label('变阻器阻值').inputValue(), '10');
    await p.mouse.click(...point(224, 167), { button: 'right' });
    assert.match(await state(), /6 根导线/);
    await click('撤销');
    await check(/接线通过/);
    await click('读表练习');
    assert.ok(await button('核对读数').isDisabled());
    await label('电流表估读值').fill('0.3');
    await label('电压表估读值').fill('2.5');
    await click('核对读数');
    assert.match(await p.locator('.dial-result').innerText(), /偏低 0.5 V/);
    await click('记录本次实验');
    await label('电压表估读值').fill('3');
    assert.ok(await button('记录本次实验').isDisabled());
    await click('核对读数');
    assert.match(await p.locator('.dial-result').innerText(), /2 \/ 2/);
    await click('记录本次实验');
    await click('去点评');
    const result = p.waitForEvent('download');
    await click('本课报告 ↓');
    assert.match(
      await readFile(await (await result).path(), 'utf8'),
      /偏低 0.5 V/,
    );
    await p.locator('.log button').nth(2).click();
    await click('师生互动');
    assert.equal(await label('电压表估读值').inputValue(), '2.5');
    await click('返回接线');
    if (!offline) {
      await p.reload();
      await button('返回原实验').waitFor();
      await check(/接线通过/);
    }
    await back(original);
    console.log(tag, '拖拽、点选、空台、故障、分组、复现与导出均通过');
    for (const id of scenes) {
      const q = await setup(id);
      await preset('example');
      await click('闭合开关');
      await check(/接线通过/);
      const visible = await p
        .locator('.circuit-controls')
        .evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.getBoundingClientRect().bottom <= innerHeight,
        );
      assert.ok(visible, id + ' 操作区溢出');
      await back(q);
    }
    console.log(tag, scenes.length, '节接线实验通过');
  } finally {
    await browser.close();
  }
}
await Promise.all([visit(true), visit(false)]);
assert.deepEqual(errors, []);
