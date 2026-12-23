import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
async function check(offline, webgl, silent = false) {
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
    await p.addInitScript((silent) => {
      window.notes = [];
      if (silent) {
        Object.defineProperty(window, 'AudioContext', { value: undefined });
        return;
      }
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        window.notes.push({ when, hz: this.frequency.value });
        return start.call(this, when);
      };
    }, silent);
    const clear = () =>
      p.evaluate(() => {
        window.notes = [];
      });
    const notes = () => p.evaluate(() => window.notes);
    async function hear(label, hz, delay) {
      await clear();
      await click(label);
      if (silent) {
        await p.getByText('声音不可用，请看波形').waitFor();
        return;
      }
      await p.waitForFunction(() => window.notes.length);
      const out = await notes();
      assert.ok(Math.abs(out[0].hz - hz) < 0.001);
      if (delay) {
        assert.equal(out.length, 2);
        assert.ok(Math.abs(out[1].when - out[0].when - delay) < 1e-7);
      }
    }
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
    const result = () => p.locator('.acoustics-result').innerText();
    const save = button('记录本次实验');
    const canvas = p.locator('.acoustics-bench');
    const task = field('声波任务');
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
      await click('声波实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { echo: '0', sound: '1', doppler: '2' }[scene],
      );
      const clipped = await p.locator('.acoustics-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '声波操作区裁切');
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
          const players = report.locator('article audio');
          assert.equal(await players.count(), 6);
          assert.ok(
            await players.evaluateAll((items) =>
              items.every(
                (el) =>
                  el.controls &&
                  !el.autoplay &&
                  el.src.startsWith('data:audio/wav;base64,'),
              ),
            ),
          );
          const duration = await players.evaluateAll((items) =>
            Promise.all(
              items.map(
                (el) =>
                  new Promise((resolve, reject) => {
                    el.onloadedmetadata = () => resolve(el.duration);
                    el.onerror = () => reject(new Error('音频文件损坏'));
                    el.preload = 'metadata';
                    el.load();
                  }),
              ),
            ),
          );
          for (const [i, n] of duration.entries()) {
            const gap = [0.5, 1, 1, 0.5, 0.5, 0.5][i];
            assert.ok(Math.abs(n - gap - 0.093) < 0.001);
          }
          await players.first().evaluate(async (el) => {
            el.muted = true;
            await el.play();
            el.pause();
          });
          await report.emulateMedia({ media: 'print' });
          assert.ok(await players.first().isHidden());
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

    const inputs = p.locator('.acoustics-result input');
    const seek = field('声波时刻');
    async function submit(first, second, answer, feedback) {
      await inputs.nth(0).fill(String(first));
      await inputs.nth(1).fill(String(second));
      await p.locator('.acoustics-result select').selectOption(String(answer));
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.match(await result(), feedback);
      assert.ok(
        await p
          .locator('.acoustics-controls')
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      assert.ok(await save.isEnabled());
      assert.ok(
        await save.evaluate(
          (el) => el.getBoundingClientRect().bottom <= innerHeight,
        ),
      );
    }

    async function inspect() {
      await click('3D 近看');
      if (webgl) {
        await button('全景操作').waitFor();
        await p.locator('.apparatus .model canvas').waitFor();
        await click('2 s');
        await click('全景操作');
      } else {
        await canvas.waitFor();
        await click('2 s');
      }
    }
    const rows = p.locator('.acoustics-sheet tbody tr');

    let old = await enter('echo');
    assert.ok(await save.isDisabled());
    assert.deepEqual(await notes(), []);
    await drag(369, 115, 640, 119);
    assert.equal(await field('反射墙距离').inputValue(), '170');
    await click('开始');
    await p.waitForFunction(
      () =>
        Number(document.querySelector('.acoustics-controls input').value) >= 2,
    );
    await click('暂停');
    await inspect();
    await drag(1004, 459, 578, 459);
    assert.equal(await seek.inputValue(), '20');
    await click('停表取点');
    await submit(1, 170, 0, /核对正确/);
    await click('复位');
    await click('设为全班起点');
    await guess.fill('把往返当成单程，墙距会翻倍吗？');
    await field('记录方式').selectOption('1');
    await click('2 s');
    await drag(365, 321, 259, 321);
    await submit(0.25, 85, 0, /抵消/);
    await submit(0.25, 85, 3, /核对正确/);
    await click('捕获回声');
    await submit(0.25, 85, 1, /计时游标/);
    await submit(0.5, 85, 1, /单程记录/);
    if (!silent) {
      await hear('听作答', 730, 0.5);
    }
    await inputs.nth(1).fill('119');
    assert.equal(await button('听作答').count(), 0);
    await p
      .locator('.acoustics-result button')
      .filter({ hasText: '核对' })
      .click();
    if (!silent) {
      await hear('听作答', 730, 0.7);
    }
    await submit(0.5, 170, 0, /单程数/);
    await submit(0.5, 170, 1, /核对正确/);
    await hear('听现场', 730, 0.5);
    if (!silent) {
      await hear('听记录', 730, 1);
      await click('停止播放');
    }
    await click('逐点表');
    assert.equal(await rows.count(), 41);
    assert.equal(await rows.nth(10).locator('td').count(), 3);
    assert.match(await rows.nth(10).innerText(), /已接收.*取点/s);
    await click('收起表');
    await click('声波分析');
    assert.match(await result(), /实距 85 m.*170.00 m/);
    await click('逐点表');
    assert.equal(await rows.nth(10).locator('td').count(), 5);
    await click('查看 0.50 s');
    assert.equal(await seek.inputValue(), '10');
    await click('2 s');
    await thought.fill('计时正确，但用了一次声程。');
    await save.click();
    await click('下一组');
    assert.equal(await seek.inputValue(), '0');
    assert.equal(await guess.inputValue(), '');
    assert.equal(await inputs.first().inputValue(), '');
    await guess.fill('回声会走两个单程。');
    await click('2 s');
    await click('捕获回声');
    await submit(0.5, 85, 0, /核对正确/);
    await thought.fill('计时要除以二，才能得到单程时间。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    await click('隐藏读数');
    const pair = p.locator('.paired');
    assert.equal(await pair.locator('.acoustics-bench').count(), 2);
    assert.doesNotMatch(
      await pair.innerText(),
      /核对正确|估值偏大|170 m|85 m|听记录/,
    );
    if (!silent) {
      await clear();
      await pair.getByRole('button', { name: '听现场' }).first().click();
      await p.waitForFunction(() => window.notes.length === 2);
      await pair.getByRole('button', { name: '听现场' }).last().click();
      await p.waitForFunction(() => window.notes.length === 4);
    }
    await click('揭晓读数');
    assert.equal(await pair.getByRole('button', { name: '听记录' }).count(), 2);
    assert.equal(await pair.getByRole('button', { name: '听作答' }).count(), 2);
    assert.ok(
      await pair
        .locator('.title')
        .evaluateAll((list) =>
          list.every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
    );
    if (!silent) {
      await clear();
      await pair.getByRole('button', { name: '听作答' }).first().click();
      await p.waitForFunction(() => window.notes.length === 2);
      const played = await notes();
      assert.ok(Math.abs(played[1].when - played[0].when - 1) < 0.00001);
    }
    await click('同步回放');
    await click('一起观察');
    await p.waitForFunction(
      () => Number(document.querySelector('.timeline input').value) > 1,
    );
    await click('暂停回放');
    await move('两组共同回放时刻', 5);
    assert.doesNotMatch(await pair.innerText(), /170.00 m/);
    await move('两组共同回放时刻', 10);
    assert.match(await pair.innerText(), /170.00 m/);
    assert.match(await pair.innerText(), /85.00 m/);
    assert.match(await pair.locator('h3').innerText(), /几个单程/);
    await click('隐藏读数');
    await click('揭晓读数');
    await pair
      .locator('.side')
      .first()
      .getByRole('button', { name: /复现实验/ })
      .click();
    await click('全班对照');
    assert.match(await p.locator('.class-data').innerText(), /记录有误 1 次/);
    await click('回到实验台');
    await downloads([
      '170 m',
      '85 m',
      '累计声程',
      '当成单程',
      '估值偏大',
      '计时正确',
      '按往返算',
      '0.50 s',
    ]);
    await p
      .locator('.log button')
      .filter({ hasText: '估值偏大' })
      .first()
      .click();
    await click('师生互动');
    assert.equal(await inputs.nth(1).inputValue(), '170');
    if (!offline) {
      await p.reload();
      assert.equal(await inputs.nth(1).inputValue(), '170');
    }
    await click('校正记录');
    await submit(0.5, 85, 0, /核对正确/);
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('sound');
    await drag(979, 150, 979, 70);
    assert.equal(await field('相对振幅').inputValue(), '100');
    await field('记录方式').selectOption('1');
    await click('2 s');
    await submit(880, 440, 0, /只记/);
    await submit(880, 660, 0, /只记/);
    if (!silent) {
      await hear('听作答', 660);
    }
    await submit(880, 0, 0, /只记/);
    if (!silent) {
      assert.ok(await button('听作答').isDisabled());
    }
    await submit(880, 880, 1, /核对正确/);
    await click('声波分析');
    if (!silent) {
      await hear('听现场', 440);
      await hear('听记录', 880);
    }
    await click('校正记录');
    await submit(880, 440, 0, /核对正确/);
    await leave(old);
    old = await enter('doppler');
    await drag(734, 201, 326, 201);
    assert.equal(await field('声源速度').inputValue(), '-60');
    await field('记录方式').selectOption('1');
    await move('声波时刻', 19);
    assert.ok(await inputs.first().isDisabled());
    await click('2 s');
    await submit(374, 534.29, 1, /核对正确/);
    await click('只看现场');
    await click('对比波形');
    await click('声波分析');
    if (!silent) {
      await hear('听现场', 374);
      await hear('听记录', (440 * 340) / 280);
    }
    await click('校正记录');
    await submit(374, 374, 0, /核对正确/);
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      silent ? '无声回退' : '音频频率和间隔',
      '三课声波、拖墙、取点、计时与方向纠错、双组试听和报告通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
await check(false, false, true);
