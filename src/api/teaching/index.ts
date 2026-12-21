import type { PageQuery, PageResult } from '@/api/common';

import type { Lesson, LessonForm } from './model';

import { alovaInstance } from '@/utils/http';

enum Api {
  list = '/teaching/lesson/list',
  root = '/teaching/lesson',
}

export function lessonList(params: PageQuery) {
  return alovaInstance.get<PageResult<Lesson>>(Api.list, { params });
}

export function lessonUpdate(data: LessonForm) {
  return alovaInstance.putWithMsg<void>(Api.root, data);
}
