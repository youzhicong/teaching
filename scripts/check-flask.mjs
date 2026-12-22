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
    p.setDefaultTimeout(7000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const task = field('容量瓶任务');
    const dose = field('加水体积');
    const quantity = field('瓶中溶质');
    const concentration = field('实际浓度');
    const question = p.locator('#pc-question');
    const prediction = p.locator('#pc-prediction');
    const result = () => p.locator('.flask-result').innerText();
    const canvas = p.locator('.flask-bench');
    const visible = async () => {
      const clipped = await p.locator('.flask-controls').evaluate((el) => {
        const bounds = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('input,button,select')]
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
      assert.deepEqual(clipped, [], '容量瓶控件被裁切');
    };
    async function enter(scene, i) {
      const n = all.findIndex((item) => item.scene === scene);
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
      const q = await question.inputValue();
      await click('容量瓶定容');
      await canvas.waitFor();
      await visible();
      assert.equal(await task.inputValue(), String(i));
      return q;
    }
    async function leave(q) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), q);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function answer(a, b) {
      await quantity.fill(String(a));
      await concentration.fill(String(b));
      await click('核对');
    }
    async function moveEye(ml, from, to, label) {
      await p.waitForFunction(
        () => document.querySelector('.flask-bench')?.width > 350,
      );
      const box = await canvas.boundingBox();
      const s = Math.min((box.width - 8) / 960, (box.height - 73) / 434);
      const x = box.x + box.width / 2 + (872 - 480) * s;
      const y = (eye) =>
        box.y +
        60 +
        (box.height - 68 - 434 * s) / 2 +
        (196 + (250 - ml) * 48 - eye * 64.75) * s;
      await p.mouse.move(x, y(from));
      await p.mouse.down();
      await p.mouse.move(x, y(to), { steps: 12 });
      await p.mouse.up();
      assert.equal(await button(label).getAttribute('aria-pressed'), 'true');
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    const q = await enter('molar', 0);
    assert.ok(await button('记录本次实验').isDisabled());
    assert.ok(await button('洗涤转入').isDisabled());
    await click('转入样液');
    await click('设为全班起点');
    await prediction.fill('少洗烧杯会偏稀');
    await click('加至 249 mL');
    await click('按视线定容');
    assert.ok(await button('洗涤转入').isDisabled());
    await click('摇匀');
    await answer(25, 0.1);
    assert.match(await result(), /再算溶质/);
    await quantity.fill('24.5');
    assert.ok(await button('记录本次实验').isDisabled());
    await click('核对');
    assert.match(await result(), /再算浓度/);
    await answer(24.5, 0.098);
    assert.match(await result(), /两项正确 · 浓度偏低/);
    await click('记录本次实验');
    await click('下一组');
    assert.equal(await prediction.inputValue(), '');
    assert.equal(await quantity.inputValue(), '');
    assert.ok(await button('转入样液').isDisabled());
    await click('洗涤转入');
    await click('加至 249 mL');
    for (const v of ['', '0', '-0.05', '0.02', '4.05']) {
      await dose.fill(v);
      assert.ok(await button('加水').isDisabled());
    }
    await dose.fill('0.95');
    await click('加水');
    await click('滴一滴');
    await click('摇匀');
    await answer(25, 0.1);
    assert.match(await result(), /浓度与目标相同/);
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    assert.match(
      await p.locator('.values').first().innerText(),
      /0.09800 mol\/L/,
    );
    assert.match(await p.locator('.values').last().innerText(), /配制完成/);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /平视对线 2 \/ 2 次 · 配制完成 1 次 · 对线后仍有溶质损失 1 次/,
    );
    await click('回到实验台');
    for (const name of ['导出表格 ↓', '本课报告 ↓']) {
      const file = p.waitForEvent('download');
      await click(name);
      const doc = await readFile(await (await file).path(), 'utf8');
      for (const text of [
        '少洗烧杯会偏稀',
        '原杯剩余 0.50 mmol',
        '学生填写24.5 mmol',
        '浓度偏低',
        '0.10000 mol/L',
        '配制完成',
      ]) {
        assert.ok(doc.includes(text), text);
      }
    }
    await click('师生互动');
    assert.equal(await quantity.inputValue(), '24.5');
    if (!offline) {
      await p.reload();
      assert.equal(await concentration.inputValue(), '0.098');
    }
    await click('复位');
    assert.equal(await dose.inputValue(), '2');
    await task.selectOption('1');
    assert.ok(await button('洗涤转入').isEnabled());
    await task.selectOption('2');
    await moveEye(249, -1, 1, '俯视');
    await click('按视线定容');
    await moveEye(249.5, 1, 0, '平视');
    await click('定容分析');
    assert.match(await result(), /低于刻线 · 249.50 mL/);
    await answer(25, 0.1002);
    assert.match(await result(), /浓度偏高/);
    await click('按视线定容');
    assert.equal(await concentration.inputValue(), '');
    assert.match(await result(), /250.00 mL/);
    await task.selectOption('3');
    await click('加水');
    assert.ok(await button('吸回刻线').isDisabled());
    await click('摇匀');
    await click('3D 近看');
    if (offline) {
      await p.locator('.toast').filter({ hasText: 'WebGL' }).waitFor();
      await canvas.waitFor();
    } else {
      await p.locator('.apparatus .model canvas').waitFor();
      assert.match(
        await p.locator('.apparatus .ribbon').innerText(),
        /251.00 mL/,
      );
      await p.mouse.move(395, 302);
      await p.mouse.down();
      await p.mouse.move(469, 317, { steps: 6 });
      await p.mouse.up();
      await click('重置视角');
    }
    await click('吸回刻线');
    await answer(24.9, 0.0996);
    assert.match(await result(), /两项正确 · 浓度偏低/);
    assert.match(await result(), /带走 0.0996 mmol/);
    if (!offline) {
      assert.match(
        await p.locator('.apparatus .ribbon').innerText(),
        /250.00 mL/,
      );
      await click('全景操作');
    }
    await p.setViewportSize({ width: 960, height: 600 });
    await visible();
    await leave(q);
    const original = await enter('labtools', 2);
    assert.equal(await task.locator('option').count(), 2);
    assert.equal(await quantity.count(), 0);
    await click('只看液面');
    assert.equal(await field('相差滴数').count(), 0);
    await click('按视线定容');
    // 取刻线略上方的像素。仰视恰好对线时该处为空，切回平视后该处浸入蓝色液体。
    const sample = () =>
      canvas.evaluate((el) => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        const s = Math.min((w - 8) / 960, (h - 73) / 434);
        const x = ((w / 2 - 200 * s) * el.width) / w;
        const y = ((60 + (h - 68 - 434 * s) / 2 + 196 * s) * el.height) / h;
        const rgba = el.getContext('2d').getImageData(x, y, 1, 1).data;
        return rgba[2] - rgba[0];
      });
    const before = await sample();
    await click('平视');
    assert.ok((await sample()) > before + 50, '平视后应看见液面高于红线');
    await click('仰视');
    await click('展开剖面');
    await field('平视液面位置').selectOption('0');
    await field('相差滴数').fill('10');
    await click('核对');
    assert.match(await result(), /切回平视/);
    await moveEye(250.5, -1, 0, '平视');
    await field('平视液面位置').selectOption('2');
    await click('核对');
    assert.match(await result(), /判断正确/);
    await click('记录本次实验');
    await click('去点评');
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /仰视[\s\S]*250.50 mL[\s\S]*高于刻线[\s\S]*10 滴/,
    );
    await click('回到实验台');
    await click('师生互动');
    await leave(original);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '容量瓶两节课、四项任务、视差拖动、漏洗与过线补救、两种输入、分组与报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
