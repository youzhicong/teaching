import { createApp } from 'vue';

import { publishedLessons } from '@/api/teaching/public';
import { unmountGlobalLoading } from '@/utils/helpers/unmount-global-loading';

import Offline from './offline.vue';

async function start() {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) {
    return;
  }
  try {
    const list = await publishedLessons();
    const live = list
      .filter((l) => l.stage === '高中')
      .map((l) => ({ ...l, preview: '/models/' + l.scene + '.webp' }));
    if (!live.length) {
      root.textContent = '当前没有已发布的高中课例，请在教师端核对发布状态。';
      return;
    }
    createApp(Offline, { live }).mount(root);
  } catch {
    root.textContent =
      '无法读取高中课例，请刷新重试。断网时可直接打开高中课堂包中的「高中互动课堂.html」。';
  }
}
unmountGlobalLoading();
void start();
