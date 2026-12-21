import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import vue from '@vitejs/plugin-vue';
import { build } from 'vite';

// 把两节互动课及背景一起交付给无网络的教室，不依赖本地服务。
const output = await build({
  configFile: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  publicDir: false,
  plugins: [vue()],
  logLevel: 'error',
  build: {
    write: false,
    lib: {
      entry: resolve('src/lab/workshop/standalone.ts'),
      formats: ['iife'],
      name: 'GanxueClassroom',
    },
    cssCodeSplit: false,
    target: 'es2022',
    minify: true,
  },
});
const files = (Array.isArray(output) ? output : [output]).flatMap(
  (bundle) => bundle.output,
);
const js = files.find((file) => file.type === 'chunk' && file.isEntry)?.code;
const css = files.find(
  (file) => file.type === 'asset' && file.fileName.endsWith('.css'),
)?.source;
if (!js || !css) {
  throw new Error('离线课件资源不完整');
}
const desk = await readFile('public/models/desk.png', 'base64');
const styles = String(css).replaceAll(
  '/models/desk.png',
  'data:image/png;base64,' + desk,
);
if (!styles.includes('data:image/png;base64,')) {
  throw new Error('没有嵌入书桌背景');
}
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>赣学实验室 · 互动课堂</title><style>' +
  styles +
  '</style></head><body><div id="app"></div><script>' +
  js.replaceAll('</script', '<\\/script') +
  '</script></body></html>';
await mkdir('课件', { recursive: true });
await writeFile('课件/数学与物理互动课堂.html', html);
