import { resolve } from 'node:path';

import vue from '@vitejs/plugin-vue';
import { build } from 'vite';

// 学生加入页和离线课件共用打包入口，浏览器无需访问项目源码。
export async function classroomPage(entry, title, desk = '') {
  const output = await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    publicDir: false,
    plugins: [vue()],
    logLevel: 'error',
    build: {
      write: false,
      lib: {
        entry: resolve(entry),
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
  let styles = String(css);
  if (desk) {
    styles = styles.replaceAll(
      '/models/desk.png',
      'data:image/png;base64,' + desk,
    );
    if (!styles.includes('data:image/png;base64,')) {
      throw new Error('没有嵌入书桌背景');
    }
  }
  return (
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:," /><title>' +
    title +
    '</title><style>' +
    styles +
    '</style></head><body><div id="app"></div><script>' +
    js.replaceAll('</script', '<\\/script') +
    '</script></body></html>'
  );
}
