import type { UploadFile } from 'antdv-next';

/**
 * 默认支持上传的图片文件类型
 */
export const defaultImageAcceptExts = [
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
];

export function acceptsImage(file: File, accept: string) {
  if (!accept.trim()) {
    return true;
  }
  const name = file.name.toLowerCase();
  return accept
    .toLowerCase()
    .split(',')
    .some((value) => {
      const rule = value.trim();
      if (rule.startsWith('.')) {
        return name.endsWith(rule);
      }
      return ['*', '*/*', file.type, 'image/*'].includes(rule);
    });
}

/**
 * 默认支持上传的文件类型
 */
export const defaultFileAcceptExts = ['.xlsx', '.csv', '.docx', '.pdf'];

/**
 * 文件(非图片)的默认预览逻辑
 * 默认: window.open打开 交给浏览器接管
 * @param file file
 */
export function defaultFilePreview(file: UploadFile) {
  if (file?.url) {
    window.open(file.url);
  }
}
