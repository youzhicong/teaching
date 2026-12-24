<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';

import { useVbenModal } from '@/components';
import { ImageUpload } from '@/components/upload';

const emit = defineEmits<{ reload: [] }>();

const fileList = ref<string>('');
const images = useTemplateRef('images');
const [BasicModal, modalApi] = useVbenModal({
  onOpened() {
    images.value?.focus();
  },
  onOpenChange: (isOpen) => {
    if (isOpen) {
      return null;
    }
    if (fileList.value.length > 0) {
      fileList.value = '';
      emit('reload');
      modalApi.close();
      return null;
    }
  },
});
</script>

<template>
  <BasicModal
    :close-on-click-modal="false"
    :footer="false"
    :fullscreen-button="false"
    title="图片上传"
  >
    <div class="flex flex-col gap-4">
      <ImageUpload ref="images" v-model:value="fileList" :max-count="3" />
    </div>
  </BasicModal>
</template>
