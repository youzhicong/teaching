<script setup lang="ts">
import type { FormInstance } from 'antdv-next';

import { ref } from 'vue';

import { urgeTask } from '@/api/workflow/task';
import { useVbenModal } from '@/components';
import { FormTextArea } from '@/components/global/form';
import { $t } from '@/locales';
import { CheckboxGroup, Form, FormItem } from 'antdv-next';

const emit = defineEmits<{ reload: [] }>();

interface FormData {
  taskIdList: string[];
  message: string;
  messageType: string[];
}

function getDefaultValues(): FormData {
  return {
    taskIdList: [],
    message: '',
    messageType: ['1'],
  };
}

const formData = ref<FormData>(getDefaultValues());
const formInstance = ref<FormInstance>();

const messageTypeOptions = [
  // 站内信固定发送，不允许取消
  { disabled: true, label: '站内信', value: '1' },
  { label: '邮件', value: '2' },
  // 后端短信通道尚未接入（sendMessageByType 里只记录日志），先禁用避免提示成功但实际未发送
  { disabled: true, label: '短信（暂未开通）', value: '3' },
];

const [BasicModal, modalApi] = useVbenModal({
  title: '催办',
  fullscreenButton: false,
  onConfirm: handleSubmit,
  onClosed: handleClosed,
  onOpenChange(isOpen) {
    if (!isOpen) {
      return null;
    }
    const { taskId } = modalApi.getData() as { taskId: string };
    formData.value.taskIdList = [taskId];
  },
});

function handleClosed() {
  formData.value = getDefaultValues();
  formInstance.value?.resetFields();
}

async function handleSubmit() {
  await formInstance.value?.validate();
  try {
    modalApi.lock(true);
    await urgeTask({ ...formData.value });
    emit('reload');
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
    <Form
      ref="formInstance"
      :model="formData"
      :label-col="{ style: { width: '100px' } }"
    >
      <FormItem
        label="催办内容"
        name="message"
        :rules="[{ required: true, message: $t('ui.formRules.required') }]"
      >
        <FormTextArea
          class="w-full"
          :rows="5"
          placeholder="请输入催办内容"
          v-model:value="formData.message"
        />
      </FormItem>
      <FormItem label="通知方式" name="messageType">
        <CheckboxGroup
          :options="messageTypeOptions"
          v-model:value="formData.messageType"
        />
      </FormItem>
    </Form>
  </BasicModal>
</template>
