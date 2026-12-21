import type { EventWait } from '@/api/workflow/eventWait/model';
import type { VxeGridProps } from 'vxe-table';

import { OptionsTag } from '@/components/table';

import { eventStatusOptions } from './constant';

export const columns: VxeGridProps['columns'] = [
  {
    field: 'flowName',
    title: '流程名称',
    minWidth: 160,
  },
  {
    field: 'eventTypeName',
    title: '事件类型',
    minWidth: 110,
  },
  {
    field: 'status',
    title: '等待状态',
    minWidth: 100,
    slots: {
      default: ({ row }: { row: EventWait }) => {
        return <OptionsTag options={eventStatusOptions} value={row.status} />;
      },
    },
  },
  {
    field: 'nextTriggerAt',
    title: '下次触发时间',
    minWidth: 170,
  },
  {
    field: 'repeatCount',
    title: '触发次数',
    minWidth: 100,
    formatter: ({ row }) => {
      const max = row.maxRepeatCount ?? '-';
      return `${row.repeatCount ?? 0} / ${max}`;
    },
  },
  {
    field: 'retryCount',
    title: '重试次数',
    minWidth: 100,
    formatter: ({ row }) => {
      const max = row.maxRetryCount ?? '-';
      return `${row.retryCount ?? 0} / ${max}`;
    },
  },
  {
    field: 'eventName',
    title: '事件名称',
    minWidth: 140,
  },
  {
    field: 'nodeCode',
    title: '节点编码',
    minWidth: 140,
  },
  {
    field: 'businessId',
    title: '业务主键',
    minWidth: 160,
  },
  {
    field: 'createTime',
    title: '创建时间',
    minWidth: 170,
  },
  {
    field: 'action',
    fixed: 'right',
    slots: { default: 'action' },
    title: '操作',
    resizable: false,
    width: 220,
  },
];
