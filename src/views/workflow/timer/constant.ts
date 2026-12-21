/**
 * 定时任务事件类型
 */
export const eventTypeOptions = [
  { label: '定时启动', value: 'TIMER_START' },
  { label: '定时捕获', value: 'TIMER_CATCH' },
  { label: '定时边界', value: 'TIMER_BOUNDARY' },
  { label: '消息启动', value: 'MESSAGE_START' },
  { label: '消息捕获', value: 'MESSAGE_CATCH' },
  { label: '消息抛出', value: 'MESSAGE_THROW' },
  { label: '消息边界', value: 'MESSAGE_BOUNDARY' },
  { label: '终止结束', value: 'TERMINATE_END' },
  { label: '消息结束', value: 'MESSAGE_END' },
  { label: '错误捕获', value: 'ERROR_CATCH' },
  { label: '错误边界', value: 'ERROR_BOUNDARY' },
];

/**
 * 等待状态
 */
export const eventStatusOptions = [
  { label: '待触发', value: 'WAITING', color: 'blue' },
  { label: '重试中', value: 'RETRY', color: 'orange' },
  { label: '执行中', value: 'RUNNING', color: 'processing' },
  { label: '已取消', value: 'CANCELLED', color: 'default' },
  { label: '已死', value: 'DEAD', color: 'red' },
  { label: '成功', value: 'SUCCESS', color: 'green' },
];

/**
 * 顶部统计卡片
 */
export const summaryOptions = [
  { key: 'waiting', label: '待触发' },
  { key: 'retry', label: '重试中' },
  { key: 'running', label: '执行中' },
  { key: 'dead', label: '已死' },
  { key: 'cancelled', label: '已取消' },
] as const;

/**
 * 触发策略
 */
export const triggerTypeOptions = [
  { label: '按间隔', value: 'AFTER' },
  { label: '固定时间', value: 'FIXED' },
  { label: '指定时间点', value: 'POINT_IN_TIME' },
];
