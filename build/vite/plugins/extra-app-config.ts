import type { PluginOption, ResolvedConfig } from 'vite';

import { Buffer } from 'node:buffer';
import { createPublicKey } from 'node:crypto';

import { loadEnv } from '../utils/env.js';
import {
  colors,
  generatorContentHash,
  readPackageJSON,
} from '../utils/index.js';

interface PluginOptions {
  isBuild: boolean;
  root: string;
}

const GLOBAL_CONFIG_FILE_NAME = '_app-config';
const VBEN_ADMIN_PRO_APP_CONF = '_VBEN_ADMIN_PRO_APP_CONF_';

/**
 * 用于将配置文件抽离出来并注入到项目中
 * @returns
 */

async function viteExtraAppConfigPlugin({
  isBuild,
  root,
}: PluginOptions): Promise<PluginOption | undefined> {
  let publicPath: string;
  let source: string;
  let hash: string;

  if (!isBuild) {
    return;
  }

  const { version = '' } = await readPackageJSON(root);

  return {
    async configResolved(config) {
      publicPath = ensureTrailingSlash(config.base);
      source = await getConfigSource(config);
      hash = generatorContentHash(source, 8);
    },
    async generateBundle() {
      try {
        this.emitFile({
          fileName: `${GLOBAL_CONFIG_FILE_NAME}-${version}-${hash}.js`,
          source,
          type: 'asset',
        });

        console.log(colors.cyan(`✨configuration file is build successfully!`));
      } catch (error) {
        console.log(
          colors.red(
            `configuration file configuration file failed to package:\n${error}`,
          ),
        );
      }
    },
    name: 'vite:extra-app-config',
    async transformIndexHtml(html) {
      const appConfigSrc = `${publicPath}${GLOBAL_CONFIG_FILE_NAME}-${version}-${hash}.js`;

      return {
        html,
        tags: [{ attrs: { src: appConfigSrc }, tag: 'script' }],
      };
    },
  };
}

async function getConfigSource(vite: ResolvedConfig) {
  const config = await loadEnv();
  const vercel = process.env.VERCEL === '1';
  if (vercel) {
    // 当前 SSE 客户端会把登录令牌放入查询串，跨云反代只启用站内消息列表。
    config.VITE_GLOB_SSE_ENABLE = 'false';
  }
  if (vercel || vite.mode === 'production') {
    // 同时检查 Vite 的静态注入和本插件生成的运行时配置。
    if (
      vite.env.VITE_GLOB_RSA_PRIVATE_KEY ||
      config.VITE_GLOB_RSA_PRIVATE_KEY
    ) {
      throw new Error('生产前端不得配置 VITE_GLOB_RSA_PRIVATE_KEY');
    }
    const key = process.env.VITE_GLOB_RSA_PUBLIC_KEY?.trim();
    if (vercel && (!key || key === config.VITE_GLOB_RSA_PUBLIC_KEY)) {
      throw new Error('请为 Vercel 设置部署专用的 VITE_GLOB_RSA_PUBLIC_KEY');
    }
    if (key) {
      // 只接受后端对应的请求公钥，不将其他服务端环境变量写入浏览器。
      const publicKey = createPublicKey({
        format: 'der',
        key: Buffer.from(key, 'base64'),
        type: 'spki',
      });
      const encoded = publicKey.export({ format: 'der', type: 'spki' });
      if (
        publicKey.asymmetricKeyType !== 'rsa' ||
        encoded.toString('base64') !== key
      ) {
        throw new Error('VITE_GLOB_RSA_PUBLIC_KEY 须为 Base64 格式的 RSA 公钥');
      }
      config.VITE_GLOB_RSA_PUBLIC_KEY = key;
    }
  }
  const windowVariable = `window.${VBEN_ADMIN_PRO_APP_CONF}`;
  // 确保变量不会被修改
  let source = `${windowVariable}=${JSON.stringify(config)};`;
  source += `
    Object.freeze(${windowVariable});
    Object.defineProperty(window, "${VBEN_ADMIN_PRO_APP_CONF}", {
      configurable: false,
      writable: false,
    });
  `.replaceAll(/\s/g, '');
  return source;
}

function ensureTrailingSlash(path: string) {
  return path.endsWith('/') ? path : `${path}/`;
}

export { viteExtraAppConfigPlugin };
