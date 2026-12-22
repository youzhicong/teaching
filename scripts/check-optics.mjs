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
        errors.push('离线课堂请求网络');
      }
    });
    p.setDefaultTimeout(7000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const task = (n) => field('光具座任务').selectOption(String(n));
    const mask = (s) => field('透镜遮挡').selectOption(s);
    const state = () => p.locator('.optical-result').innerText();
    const canvas = p.locator('.optical-rail');
    const question = p.locator('#pc-question');
    const bounds = async () => {
      await p.waitForFunction(
        () => document.querySelector('.optical-rail')?.width > 350,
      );
      const box = await canvas.boundingBox();
      const scale = Math.min((box.width - 12) / 1000, (box.height - 70) / 410);
      return {
        x: box.x + (box.width - 1000 * scale) / 2,
        y: box.y + 62 + (box.height - 68 - 410 * scale) / 2,
        scale,
      };
    };
    const drag = async (from, to, y = 317, end = y) => {
      const f = await bounds();
      const point = (cm, v) => [
        f.x + (34 + cm * 6.42) * f.scale,
        f.y + v * f.scale,
      ];
      await p.mouse.move(...point(from, y));
      await p.mouse.down();
      await p.mouse.move(...point(to, end), { steps: 14 });
      await p.mouse.up();
    };
    // 取屏面内部像素，测量非背景区域的面积和红色通道的增量。
    const intensity = async () =>
      canvas.evaluate((el) => {
        const h = el.clientHeight;
        const w = el.clientWidth;
        const k = Math.min((w - 12) / 1000, (h - 70) / 410);
        const x = ((w / 2 + 354 * k) * el.width) / w;
        const y = ((62 + (h - 68) / 2 - 28 * k) * el.height) / h;
        const radius = (90 * k * el.width) / w;
        const { data } = el
          .getContext('2d')
          .getImageData(x - radius, y - radius, 2 * radius, 2 * radius);
        let light = 0;
        let pixels = 0;
        for (let i = 0; i < data.length; i += 4) {
          light += Math.max(0, data[i] - 13);
          if (data[i] > 55) {
            pixels++;
          }
        }
        return { light, pixels };
      });
    async function visible() {
      assert.equal(
        await p.locator('.optics-controls').evaluate((el) => {
          const parent = el.parentElement.getBoundingClientRect();
          return [...el.querySelectorAll('select,input,button')].every((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.left >= parent.left &&
              r.right <= parent.right &&
              r.bottom <= parent.bottom
            );
          });
        }),
        true,
        '底部控件超出实验台',
      );
    }
    if (offline) {
      await p.goto(pathToFileURL('课件/七科互动课堂.html').href);
      await p
        .locator('.library .lesson')
        .nth(all.findIndex((row) => row.scene === 'lens'))
        .evaluate((el) => el.click());
    } else {
      await p.goto('http://127.0.0.1:5666/#lens');
    }
    const q = await question.inputValue();
    await click('自由光具座');
    await visible();
    await drag(76, 65);
    assert.match(await state(), /清晰完整/);
    await drag(50, 51);
    assert.equal(await field('透镜刻度').inputValue(), '51');
    await drag(20, 30);
    assert.equal(await field('光源刻度').inputValue(), '30');
    await task(1);
    await click('分析光路');
    assert.match(await state(), /倒立放大/);
    await field('透镜焦距').selectOption('15');
    await click('分析光路');
    assert.match(await state(), /无穷远/);
    await task(2);
    const full = await intensity();
    assert.ok(full.pixels > 250);
    await click('设为全班起点');
    await p.locator('#pc-prediction').fill('遮住后只剩半个字母');
    await click('记录本次实验');
    await click('下一组');
    assert.equal(await p.locator('#pc-prediction').inputValue(), '');
    for (const side of ['lower', 'upper']) {
      await mask(side);
      const half = await intensity();
      assert.ok(Math.abs(half.light / full.light - 0.5) < 0.08);
      assert.ok(Math.abs(half.pixels / full.pixels - 1) < 0.08);
      assert.match(await state(), /亮度降低/);
    }
    await click('记录本次实验');
    await click('去点评');
    await click('双组同屏');
    assert.equal(await p.locator('.photo img').count(), 2);
    assert.match(await p.locator('.values').last().innerText(), /亮度降低/);
    await p.locator('.paired .side').last().getByRole('button').click();
    await click('师生互动');
    assert.equal(await field('透镜遮挡').inputValue(), 'upper');
    await mask('closed');
    assert.equal((await intensity()).pixels, 0);
    await click('复位');
    assert.equal(await field('透镜遮挡').inputValue(), 'open');
    await task(3);
    assert.match(await state(), /像不完整/);
    await drag(30, 30, 145, 181);
    await drag(70, 70, 145, 181);
    assert.match(await state(), /清晰完整/);
    await click('3D 近看');
    if (offline) {
      await p.locator('.toast').filter({ hasText: 'WebGL' }).waitFor();
      await canvas.waitFor();
    } else {
      await p.locator('.apparatus .model canvas').waitFor();
      await p.mouse.move(442, 322);
      await p.mouse.down();
      await p.mouse.move(547, 383, { steps: 6 });
      await p.mouse.up();
      await click('重置视角');
      await click('全景操作');
    }
    await task(4);
    await click('虚像示意');
    await click('分析光路');
    assert.match(await state(), /正立放大虚像/);
    await click('看光屏');
    await field('光源刻度').fill('39');
    await click('分析光路');
    assert.match(await state(), /超出了导轨/);
    await task(5);
    assert.equal(await field('透镜焦距').count(), 0);
    assert.equal(await field('实测像距').count(), 0);
    await drag(86, 74);
    await field('实测物距').fill('26');
    await field('实测像距').fill('74');
    await field('实测焦距').fill('10');
    await click('核对');
    assert.match(await state(), /再量物距/);
    await field('实测物距').fill('24');
    await click('核对');
    assert.match(await state(), /再量像距/);
    await field('实测像距').fill('24');
    await click('核对');
    assert.match(await state(), /乘积/);
    await field('实测焦距').fill('12');
    assert.ok(await button('记录本次实验').isDisabled());
    assert.doesNotMatch(await state(), /读数正确/);
    await click('核对');
    assert.match(await state(), /测量正确/);
    await click('显示光路');
    assert.match(await state(), /测量正确/);
    await click('记录本次实验');
    await click('去点评');
    await click('全班对照');
    assert.match(await p.locator('.class-data').innerText(), /平均焦距 12 cm/);
    await click('回到实验台');
    for (const name of ['导出表格 ↓', '本课报告 ↓']) {
      const pending = p.waitForEvent('download');
      await click(name);
      const doc = await readFile(await (await pending).path(), 'utf8');
      if (name.includes('报告')) {
        assert.match(doc, /平均焦距 12 cm/);
      }
      for (const text of [
        '遮住后只剩半个字母',
        '遮上半片',
        '亮度降低',
        '测量正确',
        '学生填写',
      ]) {
        assert.ok(doc.includes(text), text);
      }
    }
    await click('师生互动');
    if (!offline) {
      await p.reload();
      assert.match(await state(), /测量正确/);
    }
    await click('换未知镜片');
    assert.equal(await field('实测物距').count(), 0);
    await p.setViewportSize({ width: 960, height: 600 });
    await visible();
    await task(0);
    await visible();
    await click('返回原实验');
    assert.equal(await question.inputValue(), q);
    await click('动手排错');
    await button('核对操作').waitFor();
    assert.deepEqual(errors, []);
    console.log(
      offline ? '断网无 WebGL' : '在线 3D',
      '六项任务、鼠标拖动、屏面亮度与面积、测量、换组、记录和导出通过',
    );
  } finally {
    await browser.close();
  }
}
await check(false);
await check(true);
