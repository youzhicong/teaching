import process from 'node:process';

function deployment() {
  const origin = process.env.GANXUE_API_ORIGIN?.trim();
  if (!origin) {
    // 默认只发布学生课堂，不配置接口代理或管理端的路由回退。
    return {
      buildCommand: 'corepack pnpm run build:classroom',
      cleanUrls: true,
    };
  }
  // 完整站只允许转发到专用的 HTTPS 源站。
  if (!/^https:\/\/(?:[a-z\d-]+\.)+[a-z]{2,}\/?$/i.test(origin)) {
    throw new Error(
      '请设置 GANXUE_API_ORIGIN，填写后端的 HTTPS 域名，不含路径',
    );
  }
  const api = new URL(origin);
  if (
    [
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
      process.env.VERCEL_URL,
    ].includes(api.hostname)
  ) {
    throw new Error('后端地址不能指向 Vercel 前端自身');
  }
  return {
    buildCommand: 'corepack pnpm run build',
    rewrites: [
      { source: '/prod-api/:path*', destination: api.origin + '/:path*' },
      { source: '/(.*)', destination: '/index.html' },
    ],
  };
}

export const config = {
  framework: 'vite',
  installCommand: 'corepack pnpm install --frozen-lockfile',
  ...deployment(),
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
};
