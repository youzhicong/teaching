import process from 'node:process';

// 只允许转发到专用的 HTTPS 源站。主站指向 Vercel，不能用作自己的源站。
const origin = process.env.GANXUE_API_ORIGIN?.trim();
if (!origin || !/^https:\/\/(?:[a-z\d-]+\.)+[a-z]{2,}\/?$/i.test(origin)) {
  throw new Error('请设置 GANXUE_API_ORIGIN，填写后端的 HTTPS 域名，不含路径');
}
const api = new URL(origin);
if (
  [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL].includes(
    api.hostname,
  )
) {
  throw new Error('后端地址不能指向 Vercel 前端自身');
}

export const config = {
  framework: 'vite',
  installCommand: 'corepack pnpm install --frozen-lockfile',
  buildCommand: 'corepack pnpm run build',
  outputDirectory: 'dist',
  headers: [
    {
      source: '/prod-api/:path*',
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    },
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
  ],
  rewrites: [
    { source: '/prod-api/:path*', destination: api.origin + '/:path*' },
    // 已存在的文件（包括 high-school.html 和模型）优先，其他路径交给管理端路由。
    { source: '/(.*)', destination: '/index.html' },
  ],
};
