// 截图工具有时只提供 MIME 类型，补上文件名让原上传接口能识别扩展名。
function normalizeImage(file: File) {
  if (file.name && file.name.includes('.')) {
    return file;
  }
  const subtype = file.type.split('/')[1]?.split('+')[0] || 'png';
  const extension = subtype === 'jpeg' ? 'jpg' : subtype;
  return new File([file], `${file.name || 'clipboard-image'}.${extension}`, {
    type: file.type,
    lastModified: file.lastModified,
  });
}

// 文字输入框和编辑器保留各自的粘贴逻辑。
export function isEditingText(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      !!target.closest('input:not([type=file]), textarea, [role=textbox]'))
  );
}

export function getClipboardImageFiles(event: ClipboardEvent): File[] {
  const data = event.clipboardData;
  if (!data) {
    return [];
  }
  // 同一张截图可能同时出现在 files 和 items，优先用 files，避免传两次。
  const files = [...(data.files ?? [])].filter((file) =>
    file.type.startsWith('image/'),
  );
  if (!files.length) {
    for (const item of data.items ?? []) {
      if (item.kind !== 'file' || !item.type.startsWith('image/')) {
        continue;
      }
      const file = item.getAsFile();
      if (file) {
        files.push(file);
      }
    }
  }
  return files.map(normalizeImage);
}
