import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: offline
      ? { width: 1024, height: 768 }
      : { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push(r.url());
    }
  });
  const base = offline
    ? pathToFileURL('课件/高中互动课堂.html').href
    : 'http://127.0.0.1:5666/high-school.html';
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();

  const bench = p.locator('.cb-bench');
  const field = (name) => bench.getByLabel(name, { exact: true });
  const rig = bench.locator('.cb-rig');

  const state = async () =>
    (await bench.locator('.scene .state').innerText()).replaceAll(/\s+/g, ' ');
  const fits = async () => {
    const overflow = await bench
      .locator('article,aside,header,.state,.timeline,.controls,.aim,.choices')
      .evaluateAll((els) =>
        els
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.className || el.tagName),
      );
    assert.deepEqual(overflow, []);
  };

  const group = field('碳键实验小组');
  const reason = field('碳键判断理由');
  const angle = field('预测 H–C–C 键角');
  const twist = field('右端扭转角');
  const note = () => bench.locator('aside .note').innerText();
  const selected = async (name) =>
    assert.equal(await button(name).getAttribute('aria-pressed'), 'true', name);
  const tap = async (x, y) => {
    const box = await rig.boundingBox();
    assert.ok(box);
    const scale = Math.min(box.width / 960, box.height / 450);
    await p.mouse.click(
      box.x + box.width / 2 + (x - 480) * scale,
      box.y + box.height / 2 + (y - 225) * scale,
    );
  };
  const both = async (count) => {
    await click('左碳接 ' + count + ' 个氢');
    await click('右碳接 ' + count + ' 个氢');
  };
  const frame = async (index = 0) =>
    rig.nth(index).evaluate((el) => el.toDataURL());
  const drag = async (index) => {
    const box = await rig.nth(index).boundingBox();
    assert.ok(box);
    const x = box.x + box.width * 0.26;
    const y = box.y + box.height * 0.42;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 90, y + 35, { steps: 6 });
    await p.mouse.up();
  };
  const dual = async () => {
    const before = await frame(0);
    const other = await frame(1);
    await drag(0);
    assert.notEqual(await frame(0), before);
    assert.notEqual(await frame(1), other);
  };

  await p.goto(base + '#organic');
  await click('碳键实操');
  await rig.waitFor();
  await p.evaluate(() => document.fonts.ready);
  await fits();
  const original = await group.inputValue();
  assert.match(await state(), /乙烯.*共面不共线.*120°/);
  const before = await frame();
  assert.ok(before.length > 14000);
  await drag(0);
  assert.ok((await frame()) !== before);
  await rig.press('ArrowUp');
  await click('侧看');
  const side = await frame();
  await click('量键角');
  await selected('量键角');
  assert.ok(side !== (await frame()));
  assert.match(await bench.locator('.tip').innerText(), /黄弧/);
  await tap(743, 194);
  await selected('三键');
  assert.match(await state(), /5 \/ 5/);
  assert.ok(await button('量键角').isDisabled());
  await tap(676, 106);
  await selected('左碳接 1 个氢');
  assert.match(await state(), /4 \/ 5/);
  await tap(810, 106);
  assert.match(await state(), /乙炔.*180°/);
  assert.match(await note(), /搭出的是乙炔/);
  await tap(676, 106);
  await selected('左碳接 2 个氢');
  await rig.press('Enter');
  await selected('单键');
  await click('乙烯少一键');
  assert.match(await state(), /3 \/ 3/);
  assert.match(await note(), /各少/);
  await click('对照参考');
  assert.equal(await rig.count(), 2);
  await dual();
  await fits();
  await click('按目标纠正');
  await selected('双键');
  await click('氢数放偏');
  assert.match(await state(), /5 \/ 3/);
  assert.match(await note(), /总数正确.*分配/);
  await click('按目标纠正');
  await click('乙烯少一键');
  await click('按键配氢');
  assert.match(await note(), /乙烷/);
  assert.match(await state(), /乙烷 C₂H₆.*109.5°/);
  await click('乙烷');
  await click('沿碳轴看');
  const axial = await frame();
  await twist.press('Home');
  assert.match(await note(), /投影重合/);
  assert.ok((await frame()) !== axial);
  await twist.press('ArrowRight');
  assert.equal(await twist.inputValue(), '5');
  await click('量键角');
  await selected('量键角');
  await click('慢转模型');
  await p.waitForFunction(() =>
    document
      .querySelector('.cb-bench .timeline .focus')
      ?.textContent?.includes('暂停'),
  );
  await click('暂停');
  await fits();
  await click('乙炔');
  await click('量键角');
  assert.match(await bench.locator('.tip').innerText(), /180°/);
  assert.equal(await twist.count(), 0);
  await click('乙烯');
  await click('暂不揭晓');
  await selected('左碳接 0 个氢');
  assert.equal(await button('按键配氢').count(), 0);
  assert.equal(await button('量键角').count(), 0);
  assert.doesNotMatch(await state(), /120°|成键数/);
  await both(2);
  await click('共线');
  await angle.fill('181');
  assert.ok(await button('请填写 0 到 180 之间的键角').isDisabled());
  await angle.fill('180');
  await reason.fill('侧看以为原子都共线');
  await click('记录搭建');
  assert.match(await note(), /已保存/);
  assert.ok(await button('导出实验').isDisabled());
  await click('下一组接手 →');
  assert.notEqual(await group.inputValue(), original);
  assert.equal(await reason.inputValue(), '');
  assert.equal(await angle.inputValue(), '');
  await selected('右碳接 0 个氢');
  await both(2);
  await tap(743, 194);
  await selected('双键');
  await click('共面不共线');
  await angle.fill('120');
  await reason.fill('正视后看见六个原子');
  await click('记录搭建');
  await click('分组对照 · 2');
  await dual();
  assert.doesNotMatch(
    await bench.innerText(),
    /正确|键级不同|成键数|欠键|核对搭建/,
  );
  await click('揭晓结果');
  assert.match(await bench.innerText(), /键级不同/);
  assert.match(await bench.innerText(), /结构与判断正确/);
  assert.match(await bench.innerText(), /投影共线/);
  await fits();
  await click('放大模型');
  await click('框选截图');
  await p.locator('.crop-box').waitFor();
  await p.keyboard.press('Enter');
  await p.waitForFunction(
    () => document.querySelector('.picture-canvas')?.width > 200,
  );
  await click('返回课堂');
  await click('显示作答');
  await button('恢复条件').first().click();
  assert.equal(await group.inputValue(), original);
  assert.equal(await reason.inputValue(), '侧看以为原子都共线');
  assert.equal(await angle.inputValue(), '180');
  await selected('共线');
  await selected('单键');
  await click('核对并记录');
  await click('对照后纠正');
  await click('按目标纠正');
  await selected('双键');
  assert.equal(await angle.inputValue(), '');
  await click('共面不共线');
  await angle.fill('119');
  await click('核对并记录');
  assert.match(await note(), /结构与判断正确/);
  await p.reload();
  await click('碳键实操');
  await click('分组对照 · 4');
  const dl = p.waitForEvent('download');
  await click('导出实验');
  const html = await readFile(await (await dl).path(), 'utf8');
  for (const t of [
    '双组对照',
    '侧看以为原子都共线',
    '投影共线',
    '参考模型',
    '正视后看见六个原子',
    '左右接氢 2 / 2',
    '键级不同',
    '3 / 3',
    '119°',
  ]) {
    assert.ok(html.includes(t), t);
  }
  await click('清空碳键记录');
  await click('确认清空');
  assert.ok(await button('分组对照 · 0').isDisabled());
  await p.close();
  console.log(
    offline ? '断网' : '联网',
    '碳键实操通过，含三维转动、点键拆接氢、错式修复、沿轴扭转、量键角、遮答、双组对照、截图与导出。',
  );
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
