import history from '@iconify/icons-ri/ancient-pavilion-line';
import apps from '@iconify/icons-ri/apps-2-line';
import left from '@iconify/icons-ri/arrow-left-line';
import previous from '@iconify/icons-ri/arrow-left-s-line';
import right from '@iconify/icons-ri/arrow-right-line';
import next from '@iconify/icons-ri/arrow-right-s-line';
import chinese from '@iconify/icons-ri/book-open-line';
import cube from '@iconify/icons-ri/box-3-line';
import math from '@iconify/icons-ri/compasses-2-line';
import move from '@iconify/icons-ri/drag-move-2-line';
import chemistry from '@iconify/icons-ri/flask-line';
import fullscreen from '@iconify/icons-ri/fullscreen-line';
import saved from '@iconify/icons-ri/heart-3-fill';
import heart from '@iconify/icons-ri/heart-3-line';
import biology from '@iconify/icons-ri/leaf-line';
import pause from '@iconify/icons-ri/pause-fill';
import play from '@iconify/icons-ri/play-fill';
import physics from '@iconify/icons-ri/reactjs-line';
import reset from '@iconify/icons-ri/restart-line';
import politics from '@iconify/icons-ri/scales-3-line';
import search from '@iconify/icons-ri/search-line';
import admin from '@iconify/icons-ri/settings-3-line';
import sparkle from '@iconify/icons-ri/sparkling-fill';
import zoomIn from '@iconify/icons-ri/zoom-in-line';
import zoomOut from '@iconify/icons-ri/zoom-out-line';

// 兼容 Vite 预构建的 CommonJS 默认导出。前端仅加载本地图标。
function localIcons<K extends string>(items: Record<K, typeof apps>) {
  for (const key of Object.keys(items) as K[]) {
    const data = items[key] as typeof apps & { default?: typeof apps };
    items[key] = data.default ?? data;
  }
  return items;
}

export const icons = localIcons({
  apps,
  left,
  right,
  previous,
  next,
  cube,
  move,
  fullscreen,
  heart,
  saved,
  pause,
  play,
  reset,
  search,
  admin,
  sparkle,
  zoomIn,
  zoomOut,
});
export const subjects = localIcons({
  全部: apps,
  数学: math,
  物理: physics,
  化学: chemistry,
  语文: chinese,
  政治: politics,
  历史: history,
  生物: biology,
});
