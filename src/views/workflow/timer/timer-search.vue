<script setup lang="ts">
import type { FormInstance } from 'antdv-next';
import type { Dayjs } from 'dayjs';

import { ref } from 'vue';

import { FormInput, FormSelect } from '@/components/global/form';
import { SearchButtonGroup } from '@/components/table';
import { tableSeachClass } from '@/components/vxe-table';
import { formatDateTime } from '@/utils';
import { Card, DateRangePicker, Form, FormItem } from 'antdv-next';

import { eventStatusOptions, eventTypeOptions } from './constant';

const emit = defineEmits<{
  reset: [];
  submit: [record: Record<string, any>];
}>();

interface SearchParams {
  flowCode?: string;
  businessId?: string;
  nodeCode?: string;
  eventName?: string;
  eventTypes?: string[];
  statuses?: string[];
  nextTriggerAt?: [Dayjs, Dayjs];
}

const model = ref<SearchParams>({
  flowCode: undefined,
  businessId: undefined,
  nodeCode: undefined,
  eventName: undefined,
  eventTypes: undefined,
  statuses: undefined,
  nextTriggerAt: undefined,
});

const formInstance = ref<FormInstance>();
const searchCollapsed = ref(false);

function buildSearchParams(values: SearchParams) {
  const params: Record<string, any> = { ...values };
  const { eventTypes } = values;
  if (eventTypes) {
    // 后端默认 timerOnly=true 只查定时类事件，选中消息/错误类事件时必须显式放开，否则查不到数据
    if (eventTypes.some((type) => !type.startsWith('TIMER_'))) {
      params.timerOnly = false;
    }
    params.eventTypes = eventTypes.join(',');
  }
  if (params.statuses) {
    params.statuses = params.statuses.join(',');
  }
  if (params.nextTriggerAt) {
    params.nextTriggerAtFrom = formatDateTime(params.nextTriggerAt[0]);
    params.nextTriggerAtTo = formatDateTime(params.nextTriggerAt[1]);
    Reflect.deleteProperty(params, 'nextTriggerAt');
  }
  return params;
}

async function getValues() {
  return buildSearchParams(model.value);
}

async function handleSubmit() {
  await formInstance.value?.validate();
  emit('submit', await getValues());
}

async function handleReset() {
  formInstance.value?.resetFields();
  emit('reset');
}

defineExpose({
  getValues,
  resetFields: () => formInstance.value?.resetFields(),
});
</script>

<template>
  <Card size="small">
    <Form
      ref="formInstance"
      :model="model"
      :label-col="{ style: { width: '100px' } }"
      @keydown.enter.prevent="handleSubmit"
    >
      <div :class="tableSeachClass">
        <template v-if="!searchCollapsed">
          <FormItem label="流程编码" name="flowCode">
            <FormInput v-model:value="model.flowCode" allow-clear />
          </FormItem>
          <FormItem label="业务主键" name="businessId">
            <FormInput v-model:value="model.businessId" allow-clear />
          </FormItem>
          <FormItem label="节点编码" name="nodeCode">
            <FormInput v-model:value="model.nodeCode" allow-clear />
          </FormItem>
          <FormItem label="事件名称" name="eventName">
            <FormInput v-model:value="model.eventName" allow-clear />
          </FormItem>
          <FormItem label="事件类型" name="eventTypes">
            <FormSelect
              allow-clear
              mode="multiple"
              :options="eventTypeOptions"
              v-model:value="model.eventTypes"
            />
          </FormItem>
          <FormItem label="等待状态" name="statuses">
            <FormSelect
              allow-clear
              mode="multiple"
              :options="eventStatusOptions"
              v-model:value="model.statuses"
            />
          </FormItem>
          <FormItem label="下次触发时间" name="nextTriggerAt">
            <DateRangePicker
              allow-clear
              show-time
              v-model:value="model.nextTriggerAt"
            />
          </FormItem>
        </template>
        <div class="[grid-column-end:-1] flex items-baseline justify-end gap-4">
          <SearchButtonGroup
            collapsible
            v-model:collapsed="searchCollapsed"
            @reset="handleReset"
            @submit="handleSubmit"
          />
        </div>
      </div>
    </Form>
  </Card>
</template>
