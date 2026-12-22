import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
async function check(offline, webgl) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: webgl
      ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
      : ['--disable-webgl'],
  });
  try {
    const p = await browser.newPage({
      offline,
      viewport: { width: offline ? 1024 : 1366, height: 768 },
    });
    p.setDefaultTimeout(16000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('request', (r) => {
      if (offline && r.url().startsWith('http')) {
        errors.push('离线课件访问网络');
      }
    });
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const question = p.locator('#pc-question');
    const guess = p.locator('#pc-prediction');
    const thought = p.locator('#pc-reason');
    const result = () => p.locator('.cell-result').innerText();
    const save = button('记录本次实验');
    const canvas = p.locator('.cell-bench');
    const task = field('金属任务');
    async function enter(scene) {
      const idx = lessons.findIndex((r) => r.scene === scene);
      if (offline) {
        await p
          .locator('.library .lesson')
          .nth(idx)
          .evaluate((el) => el.click());
      } else {
        await p.goto('http://127.0.0.1:5666/#' + scene);
      }
      await p
        .locator('.pc-head h1')
        .filter({ hasText: lessons[idx].title })
        .waitFor();
      const original = await question.inputValue();
      await click('金属实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { metals: '0', redox: '1', battery: '2', electrolysis: '3' }[scene],
      );
      const clipped = await p.locator('.cell-controls').evaluate((el) => {
        const box = el.parentElement.getBoundingClientRect();
        return [...el.querySelectorAll('button,input,select')]
          .filter((node) => {
            const r = node.getBoundingClientRect();
            return (
              r.left < box.left ||
              r.right > box.right ||
              r.bottom > box.bottom ||
              r.bottom > innerHeight
            );
          })
          .map((node) => node.textContent);
      });
      assert.deepEqual(clipped, [], '金属操作区裁切');
      return original;
    }
    async function leave(original) {
      await click('返回原实验');
      assert.equal(await question.inputValue(), original);
      if (offline) {
        await p.locator('.pc-back').click();
      }
    }
    async function downloads(words) {
      for (const label of ['本课报告 ↓', '导出表格 ↓']) {
        const download = p.waitForEvent('download');
        await click(label);
        const file = await download;
        const doc = await readFile(await file.path(), 'utf8');
        for (const word of words) {
          assert.ok(doc.includes(word), word);
        }
        if (label === '本课报告 ↓') {
          const report = await browser.newPage({ offline: true });
          report.on('request', (r) => {
            if (r.url().startsWith('http')) {
              errors.push('离线报告访问网络');
            }
          });
          await report.setContent(doc);
          assert.ok(
            await report
              .locator('article img')
              .evaluateAll(
                (list) =>
                  list.length === 2 &&
                  list.every((img) => img.naturalWidth > 0),
              ),
          );
          assert.equal(await report.locator('article dl').count(), 2);
          assert.ok((await report.locator('article tbody tr').count()) >= 2);
          await report.close();
        }
      }
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
    }
    async function drag(x, y, u, v) {
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 8) / 1060, (box.height - 66) / 490);
      const px = (n) => box.x + box.width / 2 + (n - 530) * scale;
      const py = (n) => box.y + 58 + (box.height - 58) / 2 + (n - 245) * scale;
      await p.mouse.move(px(x), py(y));
      await p.mouse.down();
      await p.mouse.move(px(u), py(v), { steps: 6 });
      await p.mouse.up();
    }

    function move(name, value) {
      return field(name).evaluate((el, v) => {
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    }

    async function submit(data, feedback) {
      const fields = p.locator('.cell-result input,.cell-result select');
      assert.equal(await fields.count(), data.length);
      for (const [i, v] of data.entries()) {
        const el = fields.nth(i);
        if (await el.evaluate((n) => n.tagName === 'SELECT')) {
          await el.selectOption(String(v));
        } else {
          await el.fill(String(v));
        }
      }
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.match(await result(), feedback);
      assert.ok(await save.isEnabled());
    }
    async function inspect(step) {
      await click('3D 近看');
      if (webgl) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await click(step);
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click(step);
      }
    }
    const rows = p.locator('.cell-sheet tbody tr');
    let old = await enter('metals');
    assert.ok(await save.isDisabled());
    await click('设为全班起点');
    await guess.fill('不见红色就能说明铁不活泼吗？');
    await click('覆盖隔离膜');
    await inspect('下一轮');
    await submit([0, 2], /接触证据/);
    await click('金属分析');
    assert.match(await result(), /去膜/);
    await click('移除隔离膜');
    await click('下一轮');
    await click('下一轮');
    await submit([2, 1], /核对正确/);
    await click('过程表');
    assert.equal(await rows.count(), 3);
    assert.match(await rows.first().innerText(), /隔离膜/);
    assert.match(await rows.last().innerText(), /红色铜.*30.80/s);
    await click('收起表');
    await thought.fill('第一轮有膜，后两轮才接触。');
    await save.click();
    await click('下一组');
    assert.ok(await button('覆盖隔离膜').isVisible());
    assert.equal(await field('片上析出').inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    await guess.fill('裸片从第一轮就参与反应。');
    await drag(338, 205, 338, 90);
    await button('浸入金属片').waitFor();
    await drag(338, 99, 338, 215);
    await click('连续观察');
    await button('暂停').waitFor();
    await p.waitForFunction(
      () =>
        JSON.parse(sessionStorage.getItem('ganxue-cell-metals'))?.current
          .history.length > 0,
    );
    await click('暂停');
    await click('换新样品');
    for (let i = 0; i < 3; i++) {
      await click('下一轮');
    }
    await submit([2, 2], /排除同种/);
    await thought.fill('三轮都接触。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .cell-bench').count(), 2);
    assert.doesNotMatch(
      await p.locator('.paired').innerText(),
      /核对正确|裸片从|三轮都|红色铜/,
    );
    await click('揭晓读数');
    await click('分段对照');
    await click('同步推进');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) >= 1,
    );
    await click('暂停对照');
    await move('共同观察进度', 1);
    assert.match(
      await p.locator('.paired h3').innerText(),
      /首次操作差异在第 1 轮/,
    );
    assert.match(
      await p.locator('.paired .side').first().innerText(),
      /隔离膜阻挡接触/,
    );
    assert.match(
      await p.locator('.paired .side').last().innerText(),
      /15.40 mg/,
    );
    await move('共同观察进度', 3);
    assert.match(
      await p.locator('.paired .side').first().innerText(),
      /30.80 mg/,
    );
    assert.match(
      await p.locator('.paired .side').last().innerText(),
      /46.20 mg/,
    );
    await click('回到作答');
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /核对正确 1 \/ 2 份/,
    );
    await click('回到实验台');
    await downloads([
      '第一轮有膜',
      '三轮都接触',
      '金属片较弱',
      '隔离膜阻挡接触',
      '30.80',
      '46.20',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '30.80 mg' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await field('依据本次证据').inputValue(), '1');
    if (!offline) {
      await p.reload();
      assert.equal(await field('依据本次证据').inputValue(), '1');
    }
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('redox');
    await click('下一轮');
    await submit([4, 127.1, 1], /净变化/);
    await submit([4, -3.66, 1], /核对正确/);
    await field('换样组合').selectOption('1');
    assert.ok(await save.isDisabled());
    await click('+5 轮');
    await submit([20, 760.95, 3], /银离子/);
    await submit([10, 760.95, 3], /核对正确/);
    await click('金属分析');
    assert.match(await result(), /2Ag⁺.*2Ag/);
    await leave(old);
    old = await enter('battery');
    await drag(350, 193, 350, 98);
    await button('插入盐桥').waitFor();
    await click('+30 s');
    await submit([1, 1, 0.5], /盐桥/);
    await submit([0, 0, 0], /核对正确/);
    await drag(350, 119, 350, 209);
    await button('拔出盐桥').waitFor();
    await drag(352, 54, 352, 54);
    await inspect('+30 s');
    await submit([2, 2, -0.5], /表笔/);
    await submit([1, 1, -0.5], /核对正确/);
    await click('金属分析');
    assert.match(await result(), /锌片 -5.08 mg.*铜片 \+4.94 mg/);
    await drag(509, 51, 509, 51);
    await button('闭合开关').waitFor();
    await submit([0, 0, 0], /核对正确/);
    await leave(old);
    old = await enter('electrolysis');
    await p.setViewportSize({ width: 1280, height: 720 });
    await click('+150 s');
    await click('提起右片');
    await click('+30 s');
    await click('浸入右片');
    await click('调换电源');
    await inspect('+150 s');
    await submit([330, 0, 0], /通电时间/);
    await submit([300, 98.8, 300], /逐段/);
    await submit([300, 0, 0], /核对正确/);
    await click('金属分析');
    assert.match(await result(), /累计通过 300 C.*0.00 mg/);
    await field('恒流设定').selectOption('2');
    await click('+30 s');
    await submit([330, -19.76, -60], /核对正确/);
    await click('退一步');
    await submit([300, 0, 0], /核对正确/);
    await click('过程表');
    assert.equal(await rows.count(), 11);
    assert.match(await rows.nth(5).innerText(), /右片未浸入/);
    assert.match(await rows.nth(10).innerText(), /B 接正.*0.00/s);
    await click('换新样品');
    assert.ok(await rows.first().isHidden());
    assert.ok(await button('过程表').isDisabled());
    assert.ok(
      await save.evaluate(
        (el) => el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '金属置换、电子守恒、断路、反接、分段累计、学生核对、两组回放与导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
