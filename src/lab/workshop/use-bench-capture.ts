import type { Region } from './bench-snapshot';

import { onBeforeUnmount, onDeactivated, ref } from 'vue';

import { cutPicture, findBench, freezeBench } from './bench-snapshot';

interface Preview {
  src: string;
  initial: Region;
  group: string;
}

export function useBenchCapture(
  redraw: () => void,
  add: (file: File, group: string) => void,
) {
  const busy = ref(false);
  const preview = ref<Preview>();
  const feedback = ref('');
  let version = 0;
  let timer = 0;
  function explain(text: string) {
    clearTimeout(timer);
    feedback.value = text;
    timer = window.setTimeout(() => {
      feedback.value = '';
    }, 4200);
  }
  function cancel() {
    version++;
    clearTimeout(timer);
    feedback.value = '';
    busy.value = false;
    if (preview.value) {
      URL.revokeObjectURL(preview.value.src);
      preview.value = undefined;
    }
  }
  onBeforeUnmount(cancel);
  onDeactivated(cancel);
  async function take(root: HTMLElement | undefined, group: string) {
    if (!root || busy.value || preview.value) {
      return;
    }
    const target = findBench(root);
    if (!target) {
      explain(
        '请先回到实验操作区，或用 Win + Shift + S 截图后按 Ctrl + V 粘贴。',
      );
      return;
    }
    const id = ++version;
    busy.value = true;
    feedback.value = '';
    try {
      redraw();
      const blob = await freezeBench(target.element);
      if (version === id) {
        preview.value = {
          src: URL.createObjectURL(blob),
          initial: target.initial,
          group,
        };
      }
    } catch {
      if (version === id) {
        explain('未能读取实验画面，请用 Win + Shift + S 截图后粘贴。');
      }
    } finally {
      if (version === id) {
        busy.value = false;
      }
    }
  }
  async function confirm(region: Region) {
    const image = preview.value;
    const id = version;
    if (!image || busy.value) {
      return;
    }
    busy.value = true;
    try {
      const file = await cutPicture(image.src, region);
      if (version === id) {
        cancel();
        add(file, image.group);
      }
    } catch {
      if (version === id) {
        cancel();
        explain('未能保存选区，请重新框选或直接粘贴截图。');
      }
    }
  }
  return { busy, preview, feedback, take, confirm, cancel };
}
