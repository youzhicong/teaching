import type { PageResult } from '@/api/common';

import type {
  EventWait,
  EventWaitQuery,
  EventWaitSummary,
  TimerTriggerParam,
} from './model';

import { alovaInstance } from '@/utils/http';

enum Api {
  root = '/workflow/eventWait',
}

/**
 * 分页查询定时任务（事件等待记录）
 */
export function eventWaitList(params?: EventWaitQuery) {
  return alovaInstance.get<PageResult<EventWait>>(`${Api.root}/list`, {
    params,
  });
}

/**
 * 按当前筛选条件统计各状态数量
 */
export function eventWaitSummary(params?: EventWaitQuery) {
  return alovaInstance.get<EventWaitSummary>(`${Api.root}/summary`, {
    params,
  });
}

/**
 * 查询定时任务详情
 */
export function eventWaitInfo(id: number) {
  return alovaInstance.get<EventWait>(`${Api.root}/${id}`);
}

/**
 * 手动补发一次定时启动任务
 */
export function eventWaitTrigger(data: TimerTriggerParam) {
  return alovaInstance.post<number>(`${Api.root}/trigger`, data);
}

/**
 * 复活已死的事件等待记录
 */
export function eventWaitRevive(id: number) {
  return alovaInstance.postWithMsg<void>(`${Api.root}/${id}/revive`);
}