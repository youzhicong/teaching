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
    const result = () => p.locator('.ray-result').innerText();
    const reading = field('学生入射角');
    const save = button('记录本次实验');
    const canvas = p.locator('.ray-bench');
    const task = field('光路任务');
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
      await click('光路实操');
      await canvas.waitFor();
      assert.equal(
        await task.inputValue(),
        { reflection: '0', refraction: '1', totalreflection: '2', glass: '3' }[
          scene
        ],
      );
      const clipped = await p.locator('.ray-controls').evaluate((el) => {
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
      assert.deepEqual(clipped, [], '光路操作区裁切');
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
      const scale = Math.min((box.width - 8) / 1000, (box.height - 68) / 480);
      const px = (n) => box.x + box.width / 2 + (n - 500) * scale;
      const py = (n) => box.y + 57 + (box.height - 62) / 2 + (n - 240) * scale;
      await p.mouse.move(px(x), py(y));
      await p.mouse.down();
      await p.mouse.move(px(u), py(v), { steps: 6 });
      await p.mouse.up();
    }

    const output = field('学生出射角');
    const kind = field('折射光去向');
    const pair = field('传播方向与介质');
    const source = field('光源方位');
    function move(name, value) {
      return field(name).evaluate((el, v) => {
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    }
    function turn(from, to, radius) {
      function position(degrees) {
        const radians = (degrees * Math.PI) / 180;
        return [
          311 + radius * Math.sin(radians),
          240 - radius * Math.cos(radians),
        ];
      }
      return drag(...position(from), ...position(to));
    }
    async function submit(a, b, n) {
      await reading.fill(String(a));
      if (b !== undefined) {
        await output.fill(String(b));
      }
      if (n !== undefined) {
        await field('学生折射率').fill(String(n));
      }
      assert.ok(await save.isDisabled());
      await click('核对');
      assert.ok(await save.isEnabled());
    }
    let old = await enter('reflection');
    await turn(-35, -60, 149);
    assert.equal(await source.inputValue(), '60');
    await turn(-60, -35, 149);
    assert.equal(await source.inputValue(), '35');
    await click('遮住出射光');
    assert.ok(await save.isDisabled());
    await click('设为全班起点');
    await guess.fill('从镜面起，两个角都应为 55°。');
    await click('从界面量');
    await turn(20, 35, 173);
    await click('填入游标 55°');
    assert.equal(await output.inputValue(), '55');
    await click('核对');
    assert.ok(await reading.evaluate((el) => el.validity.valueMissing));
    await submit(55);
    assert.match(await result(), /读成了余角/);
    assert.ok(await button('遮住出射光').isVisible());
    await click('光路分析');
    assert.match(await result(), /入射角 35° · 反射角 35°/);
    await thought.fill('从镜面量，两个读数相等，但紫色虚线没有贴住反射光。');
    await save.click();
    await click('下一组');
    assert.ok(await button('显示光路').isVisible());
    assert.equal(await reading.inputValue(), '');
    assert.equal(await guess.inputValue(), '');
    assert.ok(await button('测角表 · 1').isHidden());
    await guess.fill('用法线作起点，反射角应该是 35°。');
    await turn(20, 35, 173);
    await click('填入游标 35°');
    await submit(35);
    assert.match(await result(), /作答正确/);
    await click('光路分析');
    await thought.fill('改用法线后，预测方向和实际光束重合。');
    await save.click();
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    await click('隐藏读数');
    assert.equal(await p.locator('.paired .photo img').count(), 0);
    assert.equal(await p.locator('.paired .ray-bench').count(), 2);
    assert.doesNotMatch(await p.locator('.paired').innerText(), /55°|35°/);
    await click('揭晓读数');
    assert.equal(await p.locator('.paired .photo img').count(), 2);
    assert.match(await p.locator('.paired').innerText(), /55°/);
    await p.locator('.paired .side').first().getByRole('button').click();
    await click('全班对照');
    assert.match(
      await p.locator('.class-data').innerText(),
      /测点正确 1 \/ 2 份 · 误读余角 1 份/,
    );
    await click('回到实验台');
    await downloads([
      '界面起量',
      '法线起量',
      '55° / 55°',
      '从界面量角',
      '预测方向和实际光束重合',
    ]);
    await p.locator('.log button').filter({ hasText: '界面起量' }).click();
    await click('师生互动');
    assert.equal(await reading.inputValue(), '55');
    if (!offline) {
      await p.reload();
      assert.equal(await reading.inputValue(), '55');
    }
    await click('取消起点');
    await click('改从法线量');
    await move('镜面转角', 10);
    const rotation = field('反射光转过的角度');
    await rotation.fill('10');
    await submit(35, 35);
    assert.match(await result(), /法线也转了/);
    await submit(25, 25);
    assert.match(await result(), /两角读对了/);
    await rotation.fill('20');
    await submit(25, 25);
    assert.match(await result(), /作答正确/);
    if (await button('光路分析').isVisible()) {
      await click('光路分析');
    }
    assert.match(await result(), /反射光转 20°/);
    await click('测角表 · 2');
    assert.equal(await p.locator('.ray-sheet tbody tr').count(), 2);
    await p.locator('.ray-sheet button').first().click();
    assert.equal(await reading.inputValue(), '55');
    await click('换一道题');
    assert.equal(await task.inputValue(), '1');
    await leave(old);
    old = await enter('refraction');
    assert.ok(await button('到临界').isDisabled());
    await kind.selectOption('total');
    await submit(45);
    assert.match(await result(), /当前方向没有全反射临界角/);
    await kind.selectOption('pass');
    await submit(45, 32);
    assert.match(await result(), /作答正确/);
    await click('光路分析');
    assert.match(await result(), /折射角 32\.12°/);
    await pair.selectOption('6');
    assert.match(await result(), /折射角 45°/);
    await pair.selectOption('1');
    assert.match(await result(), /临界角 48.75°/);
    await leave(old);
    old = await enter('totalreflection');
    await click('光路分析');
    await click('临界前 1°');
    assert.match(await result(), /折射角 78\.62°/);
    await kind.selectOption('pass');
    await submit(41, 79);
    await click('到临界');
    await kind.selectOption('total');
    await submit(42);
    assert.match(await result(), /沿界面与全反射要分开判断/);
    await kind.selectOption('edge');
    await submit(41.81);
    assert.match(await result(), /临界 · 折射角 90°/);
    await click('3D 近看');
    if (webgl) {
      await button('全景操作').waitFor();
      await p.locator('.apparatus .model canvas').waitFor();
    } else {
      await canvas.waitFor();
    }
    await click('临界后 1°');
    await kind.selectOption('total');
    assert.ok(await output.isHidden());
    await submit(43);
    assert.match(await result(), /全反射 · 无折射光/);
    assert.match(await result(), /作答正确/);
    if (webgl) {
      await click('全景操作');
    }
    await click('测角表 · 3');
    assert.equal(await p.locator('.ray-sheet tbody tr').count(), 3);
    await click('收起测角表');
    await leave(old);
    old = await enter('glass');
    await p.setViewportSize({ width: 1280, height: 720 });
    await submit(49, 30, 1.63);
    assert.match(await result(), /检查分子、分母/);
    await submit(49, 30, 1.51);
    assert.match(await result(), /作答正确/);
    assert.match(await result(), /实测 n ≈ 1.509/);
    await click('光路分析');
    assert.match(await result(), /样品折射率 1.50/);
    assert.ok(
      await save.evaluate(
        (el) => el.getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    await move('光源方位', 0);
    assert.ok(await field('学生折射率').isHidden());
    await submit(0, 0);
    assert.match(await result(), /请改为斜入射/);
    await pair.selectOption('8');
    await move('光源方位', 60);
    assert.match(await result(), /样品折射率 1.60/);
    await leave(old);
    assert.deepEqual(errors, []);
    console.log(
      offline ? '离线' : '在线',
      webgl ? '3D' : '无 WebGL',
      '拖光源和游标、余角错例、遮挡预测、临界与全反射、测折射率、分组回放、两种导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false, true);
await check(true, false);
await check(true, true);
