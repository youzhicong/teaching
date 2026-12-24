import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';

import { uploadApi } from '@/api';
import { getClipboardImageFiles } from '@/utils/file/clipboard-images';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { acceptsImage } from '../src/helper';
import ImageUpload from '../src/image-upload.vue';

vi.mock('@/api', () => ({
  uploadApi: vi.fn((file: File) =>
    Object.assign(
      // 和实际请求一致，先让上传组件将图片加入列表，再返回 OSS 结果。
      flushPromises().then(() => ({
        ossId: '42',
        fileName: file.name,
        url: '/test.png',
      })),
      { onUpload: vi.fn(), abort: vi.fn() },
    ),
  ),
}));
vi.mock('@/api/system/oss', () => ({ ossInfo: vi.fn(async () => []) }));
vi.mock('@/locales', () => ({
  $t: (key: string) => key,
  I18nT: { template: '<span />' },
}));

function screenshot(name = '课堂.png', type = 'image/png') {
  return new File(['截图'], name, { type });
}
function paste(...files: File[]) {
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', '学生回答');
  for (const file of files) {
    clipboardData.items.add(file);
  }
  return new ClipboardEvent('paste', {
    clipboardData,
    cancelable: true,
    bubbles: true,
  });
}

describe('剪贴板图片', () => {
  it('files 和 items 同时包含一张图片时只提取一次，保留原名并跳过非图片', () => {
    const image = screenshot();
    const event = paste(screenshot('作业.txt', 'text/plain'), image);
    const files = getClipboardImageFiles(event);
    expect(files).toHaveLength(1);
    expect(files[0]).toBe(image);
    expect(getClipboardImageFiles(paste())).toEqual([]);
    expect(getClipboardImageFiles(new ClipboardEvent('paste'))).toEqual([]);
  });
  it('浏览器仅提供 items 时保留图片顺序，并为匿名 PNG 和 JPEG 补齐扩展名', () => {
    const event = paste(screenshot(''), screenshot('', 'image/jpeg'));
    Object.defineProperty(event.clipboardData, 'files', { value: [] });
    const result = getClipboardImageFiles(event);
    expect(result.map((f) => [f.name, f.type])).toEqual([
      ['clipboard-image.png', 'image/png'],
      ['clipboard-image.jpg', 'image/jpeg'],
    ]);
  });
  it('支持独立的 MIME、图片通配符和扩展名列表', () => {
    const image = screenshot('实验.PNG');
    expect(acceptsImage(image, '.jpg, .png')).toBe(true);
    expect(acceptsImage(image, 'image/png')).toBe(true);
    expect(acceptsImage(image, 'image/*')).toBe(true);
    expect(acceptsImage(image, 'image/jpeg, .gif')).toBe(false);
  });
});

enableAutoUnmount(afterEach);
describe('上传框粘贴截图', () => {
  beforeEach(() => {
    vi.stubGlobal('message', {
      warning: vi.fn(),
      success: vi.fn(),
      error: vi.fn(),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  function field(
    props: Partial<InstanceType<typeof ImageUpload>['$props']> = {},
  ) {
    return mount(ImageUpload, {
      props: { helpMessage: false, ...props },
      attachTo: document.body,
      global: { stubs: { AButton: true } },
    });
  }
  it('聚焦的上传框沿用选图请求并回填 OSS ID，其他上传框不接收', async () => {
    const first = field();
    const second = field();
    second.vm.focus();
    expect(document.activeElement).toBe(second.element);
    const event = paste(screenshot());
    second.element.dispatchEvent(event);
    await flushPromises();
    expect(event.defaultPrevented).toBe(true);
    expect(uploadApi).toHaveBeenCalledTimes(1);
    expect(first.emitted('update:value')).toBeUndefined();
    await vi.waitFor(() =>
      expect(second.emitted('update:value')).toEqual([['42']]),
    );
    second.element.dispatchEvent(paste(screenshot()));
    await flushPromises();
    expect(uploadApi).toHaveBeenCalledTimes(1);
    expect(window.message.warning).toHaveBeenCalledWith(
      'component.upload.maxNumber',
    );
  });
  it('纯文本、编辑区和已被处理的粘贴不触发上传', async () => {
    const upload = field();
    const text = paste();
    upload.element.dispatchEvent(text);
    expect(text.defaultPrevented).toBe(false);
    const input = document.createElement('textarea');
    upload.element.append(input);
    const screenshotEvent = paste(screenshot());
    input.dispatchEvent(screenshotEvent);
    expect(screenshotEvent.defaultPrevented).toBe(false);
    const handled = paste(screenshot());
    handled.preventDefault();
    upload.element.dispatchEvent(handled);
    await flushPromises();
    expect(uploadApi).not.toHaveBeenCalled();
  });
  it('已有图片尚未回显时也要预留它的名额', async () => {
    const upload = field({ value: '10,11', maxCount: 3, multiple: true });
    upload.element.dispatchEvent(paste(screenshot(), screenshot('第二张.png')));
    await flushPromises();
    expect(uploadApi).not.toHaveBeenCalled();
    expect(window.message.warning).toHaveBeenCalledWith(
      'component.upload.maxNumber',
    );
  });
  it('浏览器无法构造 DataTransfer 时提示改用文件选择', async () => {
    const upload = field();
    const event = paste(screenshot());
    vi.stubGlobal('DataTransfer', undefined);
    upload.element.dispatchEvent(event);
    await flushPromises();
    expect(uploadApi).not.toHaveBeenCalled();
    expect(window.message.warning).toHaveBeenCalledWith(
      'component.upload.pasteFallback',
    );
  });
  it.each([{ disabled: true }, { directory: true }, { pastable: false }])(
    '关闭粘贴或不可用时不拦截图片 %o',
    async (props) => {
      const upload = field(props);
      const event = paste(screenshot());
      upload.element.dispatchEvent(event);
      await flushPromises();
      expect(event.defaultPrevented).toBe(false);
      expect(uploadApi).not.toHaveBeenCalled();
    },
  );
  it('不允许的格式、超出单选数量和超过剩余名额的图片不会发出请求', async () => {
    const upload = field({ maxCount: 2, accept: '.png' });
    upload.element.dispatchEvent(paste(screenshot('题目.jpg', 'image/jpeg')));
    expect(window.message.warning).toHaveBeenCalledWith(
      'component.upload.acceptUpload',
    );
    upload.element.dispatchEvent(paste(screenshot(), screenshot()));
    expect(window.message.warning).toHaveBeenCalledWith(
      'component.upload.maxNumber',
    );
    await upload.setProps({ multiple: true });
    upload.element.dispatchEvent(
      paste(screenshot(), screenshot(), screenshot()),
    );
    await flushPromises();
    expect(window.message.warning).toHaveBeenCalledTimes(3);
    expect(uploadApi).not.toHaveBeenCalled();
  });
  it('粘贴图片仍受原上传组件的体积限制', async () => {
    const upload = field({ maxSize: 1 });
    upload.element.dispatchEvent(
      paste(
        new File([new Uint8Array(1024 * 1024 + 1)], '过大.png', {
          type: 'image/png',
        }),
      ),
    );
    await flushPromises();
    expect(window.message.error).toHaveBeenCalledWith(
      'component.upload.maxSize',
    );
    expect(uploadApi).not.toHaveBeenCalled();
  });
});
