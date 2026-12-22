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
        errors.push('课件试图访问网络');
      }
    });
    p.setDefaultTimeout(9500);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const task = field('天平任务');
    const sample = field('样品位置');
    const rider = field('游码位置');
    const answer = field('称得质量');
    const density = field('计算密度');
    const estimate = field('游码读数');
    const save = button('记录本次实验');
    const question = p.locator('#pc-question');
    const result = () => p.locator('.balance-result').innerText();
    const canvas = p.locator('.balance-bench');
    const still = () =>
      p.waitForFunction(
        () =>
          !document
            .querySelector('.balance-result')
            ?.innerText.includes('摆动中'),
      );
    const visible = async () => {
      const clipped = await p.locator('.balance-controls').evaluate((el) => {
        const bounds = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('button,input,select')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.left < bounds.left ||
              r.right > bounds.right ||
              r.bottom > bounds.bottom
            );
          })
          .map((b) => b.textContent);
      });
      assert.deepEqual(clipped, [], '天平控件被裁切');
    };
    async function enter(scene, initial) {
      const index = all.findIndex((r) => r.scene === scene);
      if (offline) {
        await p
          .locator('.library .lesson')
          .nth(index)
          .evaluate((el) => el.click());
      } else {
        await p.goto('http://127.0.0.1:5666/#' + scene);
      }
      await p
        .locator('.pc-head h1')
        .filter({ hasText: all[index].title })
        .waitFor();
      const original = await question.inputValue();
      await click('天平称量');
      await canvas.waitFor();
      await visible();
      assert.equal(await task.inputValue(), String(initial));
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function drag(x1, y1, x2, y2) {
      const box = await canvas.boundingBox();
      const zoom = Math.min((box.width - 6) / 1000, (box.height - 66) / 452);
      const x = (v) => box.x + box.width / 2 + (v - 500) * zoom;
      const y = (v) => box.y + 56 + (box.height - 60) / 2 + (v - 226) * zoom;
      await p.mouse.move(x(x1), y(y1));
      await p.mouse.down();
      await p.mouse.move(x(x2), y(y2), { steps: 12 });
      await p.mouse.up();
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    let original = await enter('balance', 0);
    await click('更换样品');
    await click('复位');
    await drag(149, 400, 200, 135);
    assert.equal(await sample.inputValue(), '1');
    await drag(406, 404, 800, 125);
    await still();
    assert.match(await result(), /左盘偏重/);
    await drag(290, 262, 290 + 12 * 17.6, 262);
    assert.equal(await rider.inputValue(), '2.4');
    await answer.fill('50');
    assert.ok(await save.isDisabled());
    await click('核对');
    assert.match(await result(), /漏读游码，少算了 2.4 g/);
    await save.click();
    await click('3D 近看');
    if (offline) {
      await canvas.waitFor();
    } else {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
      await rider.fill('2.6');
      assert.match(await p.locator('.ribbon').innerText(), /右盘下沉/);
      await rider.fill('2.4');
      await click('全景操作');
    }
    await task.selectOption('1');
    await click('放大读数');
    assert.ok(await rider.isHidden());
    await click('设为全班起点');
    await estimate.fill('2.6');
    await answer.fill('52.4');
    await click('核对');
    assert.match(await result(), /游码读数偏大/);
    await estimate.fill('2.4');
    await click('核对');
    assert.match(await result(), /游码加反/);
    await save.click();
    await click('下一组');
    assert.equal(await estimate.inputValue(), '');
    assert.equal(await answer.inputValue(), '');
    await estimate.fill('2.4');
    await answer.fill('47.6');
    await click('核对');
    assert.match(await result(), /计算正确，摆放不规范/);
    await save.click();
    await click('去点评');
    assert.ok(await button('分组数据图').isHidden());
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /指针居中 3 \/ 3 次 · 规范完成 1 次/,
    );
    await click('回到实验台');
    for (const label of ['本课报告 ↓', '导出表格 ↓']) {
      const download = p.waitForEvent('download');
      await click(label);
      const doc = await readFile(await (await download).path(), 'utf8');
      for (const text of [
        '游码加反',
        '学生读游码 2.4 g',
        '漏读游码',
        '摆放不规范',
        '47.6 g',
      ]) {
        assert.ok(doc.includes(text), text);
      }
    }
    await p.locator('.log button').nth(1).click();
    await click('师生互动');
    assert.equal(await estimate.inputValue(), '2.4');
    if (!offline) {
      await p.reload();
      assert.equal(await answer.inputValue(), '52.4');
    }
    await click('返回称量');
    await click('取消起点');
    await click('清空两盘');
    await sample.selectOption('1');
    for (const label of ['20 g甲 砝码', '20 g乙 砝码', '5 g 砝码']) {
      await click(label);
    }
    await rider.fill('2.6');
    await answer.fill('47.6');
    await click('核对');
    assert.match(await result(), /称量正确/);
    await task.selectOption('2');
    await still();
    assert.match(await result(), /游码还在 1.0 g/);
    await sample.selectOption('1');
    await click('50 g 砝码');
    await rider.fill('3.4');
    await answer.fill('53.4');
    await click('核对');
    assert.match(await result(), /偏大 1.0 g/);
    await click('清空两盘');
    await rider.fill('0');
    await still();
    assert.match(await result(), /向右调/);
    await click('螺母右调');
    await click('空盘调平');
    await still();
    assert.match(await result(), /空盘已调平/);
    await leave(original);
    original = await enter('density', 3);
    await sample.selectOption('1');
    for (const label of ['50 g 砝码', '20 g甲 砝码', '5 g 砝码']) {
      await click(label);
    }
    await rider.fill('3');
    await answer.fill('78');
    await density.fill('1.95');
    await click('核对');
    assert.match(await result(), /质量正确/);
    await density.fill('7.8');
    await click('核对');
    assert.match(await result(), /质量和密度均正确/);
    await leave(original);
    original = await enter('liquiddensity', 4);
    await sample.selectOption('1');
    for (const label of ['50 g 砝码', '20 g甲 砝码', '10 g 砝码']) {
      await click(label);
    }
    const volume = field('倒出体积');
    for (const value of ['9', '50.5', '51']) {
      await volume.fill(value);
      assert.ok(await button('记数并倒出 ' + value + ' mL').isDisabled());
    }
    await volume.fill('50');
    await click('设为全班起点');
    await click('记数并倒出 50 mL');
    await still();
    assert.match(await result(), /倒出前 80.0 g/);
    await click('50 g 砝码');
    await click('10 g 砝码');
    await answer.fill('80');
    await density.fill('1.6');
    await click('核对');
    assert.match(await result(), /扣除烧杯/);
    await answer.fill('60');
    await density.fill('1.2');
    await click('核对');
    assert.match(await result(), /质量和密度均正确/);
    await save.click();
    await click('下一组');
    await volume.fill('25');
    await click('记数并倒出 25 mL');
    await click('20 g甲 砝码');
    await click('10 g 砝码');
    await answer.fill('30');
    await density.fill('1.2');
    await click('核对');
    assert.match(await result(), /量筒中 25 mL/);
    assert.match(await result(), /质量和密度均正确/);
    await save.click();
    await click('去点评');
    await click('全班对照');
    const table = await p.locator('.class-data').innerText();
    assert.match(table, /50 mL/);
    assert.match(table, /25 mL/);
    await click('回到实验台');
    await click('师生互动');
    await leave(original);
    original = await enter('labtools', 0);
    assert.ok(await button('容量瓶定容').isHidden());
    await task.selectOption('1');
    await click('放大读数');
    await estimate.fill('2.4');
    await answer.fill('47.6');
    await click('核对');
    await save.click();
    await click('返回称量');
    await click('返回原实验');
    assert.equal(await question.inputValue(), original);
    await click('容量瓶定容');
    await p.locator('.flask-bench').waitFor();
    assert.ok(await button('天平称量').isHidden());
    await p.locator('.tabs button').last().click();
    await p.locator('.log button').first().click();
    await click('师生互动');
    assert.equal(await answer.inputValue(), '47.6');
    await leave(original);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '托盘天平四课、拖放、游码盲读与纠错、两种密度、换组复现和报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
