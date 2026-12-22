import type { Trial } from './lesson-log';

import { computed, ref, watch } from 'vue';

import { entryData } from './lesson-log';

export function useLessonLog(scene: string) {
  const key = 'ganxue-podium-' + scene;
  const imageKey = key + '-frames';
  const trials = ref<Trial[]>([]);
  const images = ref<string[]>([]);
  const summary = computed(() => trials.value.map(entryData));
  const warning = ref('');

  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    if (Array.isArray(saved)) {
      trials.value = saved;
    }
    const frames = JSON.parse(sessionStorage.getItem(imageKey) ?? '[]');
    if (Array.isArray(frames)) {
      images.value = frames;
    }
  } catch {
    warning.value = '无法读取暂存，请在离开前导出本课报告。';
  }

  // 截图单独暂存，点评时不反复写入图片。空间不足时优先保留读数和师生回答。
  function storeTrials() {
    try {
      sessionStorage.setItem(key, JSON.stringify(trials.value));
    } catch {
      try {
        sessionStorage.removeItem(imageKey);
        sessionStorage.setItem(key, JSON.stringify(trials.value));
        warning.value = '截图只保留到本次刷新前，请及时导出本课报告。';
      } catch {
        warning.value = '当前无法暂存，请在离开前导出本课报告。';
      }
    }
  }
  watch(trials, storeTrials, { deep: true });
  watch(
    images,
    () => {
      try {
        if (images.value.length) {
          sessionStorage.setItem(imageKey, JSON.stringify(images.value));
        } else {
          sessionStorage.removeItem(imageKey);
          warning.value = '';
        }
      } catch {
        warning.value = '图片暂存空间不足，请在离开前导出本课报告。';
      }
    },
    { deep: true },
  );

  return { images, trials, summary, warning };
}
