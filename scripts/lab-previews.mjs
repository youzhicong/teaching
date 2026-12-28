import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import process from 'node:process';

import { chromium } from 'playwright';

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-background-networking',
  ],
});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5666/loading.html');
  const images = await page.evaluate(async (onlyPendulum) => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { science } = await import('/src/lab/science.ts');
    const { humanities } = await import('/src/lab/humanities.ts');
    const { activities } = await import('/src/lab/lessons.ts');
    const { release } = await import('/src/lab/geometry.ts');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(780, 400);
    const camera = new T.OrthographicCamera(-5.85, 5.85, 3, -3, 0.1, 100);
    camera.position.z = 18;
    const world = new T.Scene();
    const sun = new T.DirectionalLight(0xfffbef, 2.05);
    sun.position.set(-4, 7, 5);
    const rim = new T.DirectionalLight(0xb8eaff, 1.6);
    rim.position.set(3, 2, -3);
    world.add(sun, rim, new T.HemisphereLight(0xf1f7ff, 0xb7c5e9, 1.75));
    const result = {};
    for (const [key, a] of Object.entries(activities)) {
      if (key === 'pendulum' || onlyPendulum) {
        continue;
      }
      const group = new T.Group();
      world.add(group);
      science(key, group, a.initial)?.(0);
      humanities(key, group, a.initial);
      renderer.render(world, camera);
      result[key] = renderer.domElement
        .toDataURL('image/webp', 0.94)
        .split(',')[1];
      world.remove(group);
      release(group);
    }
    renderer.dispose();
    const { mountPendulum } = await import('/src/lab/pendulum.ts');
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;width:1170px;height:600px';
    document.body.append(host);
    const a = { angle: 24, length: 1.14, mass: 100 };
    const rig = await mountPendulum(host, {
      a, b: a, gravity: 9.8, damping: 0, compare: false, paused: true,
      slow: false, trail: false, forces: false,
    }, () => {}, () => {});
    result.pendulum = await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        resolve(host.querySelector('canvas').toDataURL('image/webp', 0.96).split(',')[1]);
      }));
    });
    rig.dispose();
    return result;
  }, process.argv.includes('--pendulum'));
  await mkdir('public/models', { recursive: true });
  for (const [id, data] of Object.entries(images)) {
    await writeFile(
      'public/models/' + id + '.webp',
      Buffer.from(data, 'base64'),
    );
  }
} finally {
  await browser.close();
}
