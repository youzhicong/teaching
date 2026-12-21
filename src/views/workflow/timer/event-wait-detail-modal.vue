<script setup lang="ts">
import type { EventWait } from '@/api/workflow/eventWait/model';
import type { DescriptionsProps } from 'antdv-next';

import { computed, ref } from 'vue';

import { eventWaitInfo } from '@/api/workflow/eventWait';
import { useVbenModal } from '@/components';
import { Descriptions, Spin } from 'antdv-next';

import { triggerTypeOptions } from './constant';

const detail = ref<EventWait>();
const loading = ref(false);

const [BasicModal, modalApi] = useVbenModal({
  title: '定时任务详情',
  footer: false,
  fullscreenButton: false,
  async onOpenChange(isOpen) {
    if (!isOpen) {
      detail.value = undefined;
      return null;
    }
    const { id } = modalApi.getData() as { id: number };
    loading.value = true;
    try {
      detail.value = await eventWaitInfo(id);
    } finally {
      loading.value = false;
    }
  },
});

function display(value?: null | number | string) {
  return value === undefined || value === null || value === '' ? '-' : value;
}

/**
 * 触发策略转展示文案，未知值原样返回
 */
function formatTriggerType(value?: string) {
  if (!value) {
    return '-';
  }
  return (
    triggerTypeOptions.find((item) => item.value === value)?.label ?? value
  );
}

const items = computed<DescriptionsProps['items']>(() => {
  const data = detail.value;
  if (!data) {
    return [];
  }
  return [
    { label: '流程名称', content: display(data.flowName) },
    { label: '事件类型', content: display(data.eventTypeName) },
    { label: '等待状态', content: display(data.statusName) },
    { label: '流程定义ID', content: display(data.definitionId) },
    { label: '流程实例ID', content: display(data.instanceId) },
    { label: '业务主键', content: display(data.businessId) },
    { label: '节点编码', content: display(data.nodeCode) },
    { label: '事件名称', content: display(data.eventName) },
    { label: '触发策略', content: formatTriggerType(data.triggerType) },
    { label: '触发间隔', content: display(data.triggerInterval) },
    { label: '下次触发时间', content: display(data.nextTriggerAt) },
    { label: '时区', content: display(data.timezone) },
    {
      label: '触发次数',
      content: `${data.repeatCount ?? 0} / ${data.maxRepeatCount ?? '-'}`,
    },
    {
      label: '重试次数',
      content: `${data.retryCount ?? 0} / ${data.maxRetryCount ?? '-'}`,
    },
    { label: '下次重试时间', content: display(data.retryAt) },
    { label: '创建时间', content: display(data.createTime) },
    { label: '更新时间', content: display(data.updateTime) },
  ];
});
</script>

<template>
  <BasicModal width="880">
    <Spin :spinning="loading">
      <Descriptions
        :column="{ lg: 2, md: 2, sm: 1, xl: 2, xs: 1 }"
        :items="items"
        bordered
        size="small"
      />
      <template v-if="detail?.lastError">
        <div class="mt-4 text-[14px] font-medium">最近错误</div>
        <pre
          class="bg-muted mt-2 rounded-lg p-3 text-[13px] break-all whitespace-pre-wrap"
          >{{ detail.lastError }}</pre>
      </template>
      <template v-if="detail?.payload">
        <div class="mt-4 text-[14px] font-medium">载荷</div>
        <pre
          class="bg-muted mt-2 rounded-lg p-3 text-[13px] break-all whitespace-pre-wrap"
          >{{ detail.payload }}</pre>
      </template>
    </Spin>
  </BasicModal>
</template>
