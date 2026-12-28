import type { Lesson } from './model';

import { createAlova } from 'alova';
import adapterFetch from 'alova/fetch';

enum Api {
  published = '/teaching/lesson/published',
  snapshot = '/lessons.json',
}

// 课堂不初始化管理端的登录状态及全局通知。
const readOnly = import.meta.env.MODE === 'classroom';
const classroom = createAlova({
  baseURL: readOnly ? '' : import.meta.env.VITE_GLOB_API_URL,
  cacheFor: null,
  requestAdapter: adapterFetch(),
  timeout: 10_000,
  responded: (response) => response.json(),
});

export async function publishedLessons() {
  const result = await classroom.Get<{ code: number; data: Lesson[] }>(
    readOnly ? Api.snapshot : Api.published,
  );
  if (result.code !== 200 || !Array.isArray(result.data)) {
    throw new Error('无法读取课例');
  }
  return result.data;
}
