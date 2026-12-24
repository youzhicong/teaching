<!--
不再支持url 统一使用ossId
去除使用`file-type`库进行文件类型检测 在Safari无法使用
-->
<script setup lang="ts">
import type { UploadFile, UploadProps } from 'antdv-next';

import type { BaseUploadProps, UploadEmits } from './props';

import { computed, useTemplateRef } from 'vue';

import { uploadApi } from '@/api';
import { $t, I18nT } from '@/locales';
import {
  getClipboardImageFiles,
  isEditingText,
} from '@/utils/file/clipboard-images';
import { PlusOutlined, UploadOutlined } from '@antdv-next/icons';
import { Image, Upload } from 'antdv-next';
import { isFunction } from 'lodash-es';

import { acceptsImage, defaultImageAcceptExts } from './helper';
import { useImagePreview, useUpload } from './hook';

interface ImageUploadProps extends BaseUploadProps {
  /** 仅在当前上传区域内接收剪贴板图片。 */
  pastable?: boolean;
  /**
   * 同antdv的listType
   * @default picture-card
   */
  listType?: UploadProps['listType'];
  /**
   * 使用list-type: picture-card时 是否显示动画
   * 会有一个`弹跳`的效果 默认关闭
   * @default false
   */
  withAnimation?: boolean;
}

const props = withDefaults(defineProps<ImageUploadProps>(), {
  api: () => uploadApi,
  removeOnError: true,
  showSuccessMsg: true,
  removeConfirm: false,
  accept: defaultImageAcceptExts.join(','),
  data: () => undefined,
  maxCount: 1,
  maxSize: 5,
  disabled: false,
  listType: 'picture-card',
  helpMessage: true,
  enableDragUpload: false,
  abortOnUnmounted: true,
  withAnimation: false,
  pastable: true,
});

const emit = defineEmits<UploadEmits>();

// 双向绑定 ossId
const ossIdList = defineModel<string>('value', {
  default: '',
});

const {
  acceptStr,
  handleChange,
  handleRemove,
  beforeUpload,
  innerFileList,
  customRequest,
} = useUpload(props, emit, ossIdList, 'image');

const {
  previewVisible,
  previewImage,
  handleOpenChange,
  handlePreview,
  handleAfterOpenChange,
} = useImagePreview();

const area = useTemplateRef('area');
const canPaste = computed(
  () =>
    props.pastable &&
    !props.disabled &&
    !props.directory &&
    !previewVisible.value,
);
const remaining = computed(() => {
  const saved = ossIdList.value?.split(',').filter(Boolean).length ?? 0;
  return props.maxCount - Math.max(saved, innerFileList.value.length);
});

function focus() {
  if (canPaste.value) {
    area.value?.focus({ preventScroll: true });
  }
}
defineExpose({ focus });

function handlePaste(event: ClipboardEvent) {
  if (
    !canPaste.value ||
    event.defaultPrevented ||
    isEditingText(event.target)
  ) {
    return;
  }
  const files = getClipboardImageFiles(event);
  if (!files.length) {
    return;
  }
  event.preventDefault();
  if (files.length > remaining.value) {
    window.message.warning($t('component.upload.maxNumber', [props.maxCount]));
    return;
  }
  if (!props.multiple && files.length > 1) {
    window.message.warning($t('component.upload.maxNumber', [1]));
    return;
  }
  if (files.some((file) => !acceptsImage(file, props.accept))) {
    window.message.warning(
      $t('component.upload.acceptUpload', [acceptStr.value]),
    );
    return;
  }
  const input =
    area.value?.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input || input.disabled) {
    return;
  }
  // 走原生选图的同一条上传链路，沿用大小校验、进度、预览和 OSS 回填。
  try {
    const transfer = new DataTransfer();
    for (const file of files) {
      transfer.items.add(file);
    }
    input.files = transfer.files;
  } catch {
    window.message.warning($t('component.upload.pasteFallback'));
    return;
  }
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function currentPreview(file: UploadFile) {
  // 有自定义预览逻辑走自定义
  if (isFunction(props.preview)) {
    return props.preview(file);
  }
  // 否则走默认预览
  return handlePreview(file);
}
</script>

<template>
  <div
    ref="area"
    role="group"
    :aria-label="$t('component.upload.imgUpload')"
    :tabindex="canPaste ? 0 : undefined"
    class="focus-visible:outline-primary rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
    @paste="handlePaste"
  >
    <Upload
      v-bind="$attrs"
      :pastable="false"
      v-model:file-list="innerFileList"
      :class="{ 'upload-animation__disabled': !withAnimation }"
      :list-type="listType"
      :accept="accept"
      :disabled="disabled"
      :directory="directory"
      :max-count="maxCount"
      :progress="{ showInfo: true }"
      :multiple="multiple"
      :before-upload="beforeUpload"
      :custom-request="customRequest"
      @preview="currentPreview"
      @change="handleChange"
      @remove="handleRemove"
    >
      <div
        v-if="innerFileList?.length < maxCount && listType === 'picture-card'"
      >
        <PlusOutlined />
        <div class="mt-[8px]">{{ $t('component.upload.upload') }}</div>
      </div>
      <a-button
        v-if="innerFileList?.length < maxCount && listType !== 'picture-card'"
        :disabled="disabled"
      >
        <UploadOutlined />
        {{ $t('component.upload.upload') }}
      </a-button>
    </Upload>
    <div
      v-if="canPaste && helpMessage && remaining > 0"
      class="text-primary my-2 flex items-center gap-1.5 text-sm"
    >
      <I18nT keypath="component.upload.pasteImage" scope="global">
        <template #shortcut
          ><kbd
            class="bg-muted rounded border px-1.5 py-0.5 font-sans font-semibold"
            >Ctrl + V</kbd
          ></template
        >
      </I18nT>
    </div>
    <slot name="helpMessage" v-bind="{ maxCount, disabled, maxSize, accept }">
      <I18nT
        v-if="helpMessage"
        scope="global"
        keypath="component.upload.uploadHelpMessage"
        tag="div"
        class="text-[14px] leading-[1.5] text-black/45 dark:text-white/45"
        :class="{
          'upload-text__disabled': disabled,
          'mt-2': listType !== 'picture-card',
        }"
      >
        <template #size>
          <span
            class="text-primary mx-1 font-medium"
            :class="{ 'upload-text__disabled': disabled }"
          >
            {{ maxSize }}MB
          </span>
        </template>
        <template #ext>
          <span
            class="text-primary mx-1 font-medium"
            :class="{ 'upload-text__disabled': disabled }"
          >
            {{ acceptStr }}
          </span>
        </template>
      </I18nT>
    </slot>

    <Image
      v-if="previewImage"
      :styles="{ root: { display: 'none' } }"
      :src="previewImage"
      :preview="{
        open: previewVisible,
        onOpenChange: handleOpenChange,
        afterOpenChange: handleAfterOpenChange,
      }"
    />
  </div>
</template>

<style>
.ant-upload-select-picture-card {
  i {
    font-size: 32px;
    color: var(--ant-color-text-tertiary, rgb(153 153 153));
  }

  .ant-upload-text {
    margin-top: 8px;
    color: var(--ant-color-text-secondary, rgb(102 102 102));
  }
}

.ant-upload-list-picture-card {
  .ant-upload-list-item::before {
    border-radius: 4px;
  }
}

/* 禁用的样式和antd保持一致 */
.upload-text__disabled {
  color: rgb(50 54 57 / 25%);
  cursor: not-allowed;

  &:where(.dark, .dark *) {
    color: rgb(242 242 242 / 25%);
  }
}

/* list-type: picture-card动画效果关闭样式 */
.upload-animation__disabled {
  .ant-upload-animate-inline {
    animation-duration: 0s !important;
  }
}
</style>
