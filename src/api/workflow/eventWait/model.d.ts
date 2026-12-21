import type { PageQuery } from '@/api/common';

/**
 * 定时任务（事件等待记录）
 */
export interface EventWait {
  id: number;
  definitionId?: number;
  flowName?: string;
  instanceId?: number;
  businessId?: string;
  nodeCode?: string;
  eventType: string;
  eventTypeName: string;
  eventName?: string;
  attachedTaskId?: number;
  triggerType?: string;
  triggerInterval?: string;
  nextTriggerAt?: string;
  timezone?: string;
  repeatCount?: number;
  maxRepeatCount?: number;
  status: string;
  statusName: string;
  retryCount?: number;
  maxRetryCount?: number;
  retryAt?: string;
  payload?: string;
  lastError?: string;
  createTime?: string;
  updateTime?: string;
  timerEnabled?: boolean;
}

export interface EventWaitQuery extends PageQuery {
  /**
   * 等待状态，逗号分隔
   */
  statuses?: string;
  /**
   * 事件类型，逗号分隔
   */
  eventTypes?: string;
  /**
   * 是否只查定时类事件
   */
  timerOnly?: boolean;
  flowCode?: string;
  businessId?: string;
  nodeCode?: string;
  eventName?: string;
  nextTriggerAtFrom?: string;
  nextTriggerAtTo?: string;
}

export interface EventWaitSummary {
  waiting: number;
  retry: number;
  running: number;
  dead: number;
  cancelled: number;
}

export interface TimerTriggerParam {
  waitId: number;
  businessId?: string;
  variables?: Record<string, any>;
}