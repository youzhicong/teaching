<script setup lang="ts">
import type { EventWait } from '@/api/workflow/eventWait/model';
import type { FormInstance } from 'antdv-next';

import { ref } from 'vue';

import { eventWaitTrigger } from '@/api/workflow/eventWait';
import { useVbenModal } from '@/components';
import {
  FormInput,
  FormTextArea,
} from '@/components/global/form';
import { Form, FormItem } from 'antdv-next';

interface FormData {
  businessId: string;
  variables: string;
}

function getDefaultValues(): FormData {
  return {
    businessId: '',
    variables: '',
  };
}

const record = ref<EventWait>();
const formData = ref<FormData>(getDefaultValues());
const formInstance = ref<FormInstance>();

const [BasicModal, modalApi] = useVbenModal({
  title: '手动补发',
  fullscreenButton: false,
  onConfirm: handleSubmit,
  onClosed: handleClosed,
  onOpenChange(isOpen) {
    if (!isOpen) {
      return null;
    }
    record.value = (modalApi.getData() as { record: EventWait }).record;
    return null;
  },
});

function handleClosed() {
  formData.value = getDefaultValues();
  formInstance.value?.resetFields();
}

function parseVariables() {
  if (!formData.value.variables.trim()) {
    return undefined;
  }
  return JSON.parse(formData.value.variables) as Record<string, any>;
}

async function handleSubmit() {
  await formInstance.value?.validate();
  let variables: Record<string, any> | undefined;
  try {
    variables = parseVariables();
  } catch {
    window.message.error('流程变量必须是合法的 JSON');
    return;
  }
  try {
    modalApi.lock(true);
    const instanceId = await eventWaitTrigger({
      waitId: record.value!.id,
      businessId: formData.value.businessId.trim() || undefined,
      variables,
    });
    window.message.success(`补发成功，实例ID：${instanceId}`);
    await modalApi.close();
  } catch (error) {
    console.error(error);
  } finally {
    modalApi.lock(false);
  }
}
</script>

<template>
  <BasicModal>
    <div class="bg-muted mb-4 rounded-lg p-3 text-[13px]">
      <div>流程名称：{{ record?.flowName ?? '-' }}</div>
      <div>事件节点：{{ record?.nodeCode ?? '-' }}</div>
    </div>
    <Form
      ref="formInstance"
      :model="formData"
      :label-col="{ style: { width: '100px' } }"
    >
      <FormItem label="业务主键" name="businessId">
        <FormInput
          allow-clear
          class="w-full"
          placeholder="留空时由后端生成"
          v-model:value="formData.businessId"
        />
      </FormItem>
      <FormItem label="流程变量" name="variables">
        <FormTextArea
          class="w-full"
          :rows="8"
          placeholder="可选，填写 JSON 对象，例如 {&quot;key&quot;: &quot;value&quot;}"
          v-model:value="formData.variables"
        />
      </FormItem>
    </Form>
  </BasicModal>
</template>