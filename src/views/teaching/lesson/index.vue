<script setup lang="ts">
import type { Lesson, LessonForm } from '@/api/teaching/model';
import type { FormInstance } from 'antdv-next';
import type { VxeGridInstance } from 'vxe-table';

import { ref, useTemplateRef } from 'vue';

import { lessonList, lessonUpdate } from '@/api/teaching';
import { Page, useVbenModal } from '@/components';
import { FormInput, FormTextArea } from '@/components/global/form';
import { withDefaultVxeGridOptions } from '@/components/vxe-table';
import { Form, FormItem, Switch, Tag } from 'antdv-next';
import { pick } from 'lodash-es';
import { VxeGrid } from 'vxe-table';

const table = useTemplateRef<VxeGridInstance<Lesson>>('table');
const form = ref<FormInstance>();
const draft = ref<LessonForm>();
const options = withDefaultVxeGridOptions<Lesson>({
  id: 'teaching-lesson-index',
  height: 'auto',
  rowConfig: { keyField: 'lessonId' },
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: ({ page }) =>
        lessonList({ pageNum: page.currentPage, pageSize: page.pageSize }),
    },
  },
  toolbarConfig: { slots: { buttons: 'toolbar-left', tools: 'toolbar-right' } },
  columns: [
    { field: 'subject', title: '学科', width: 90 },
    { field: 'stage', title: '学段', width: 90 },
    { field: 'title', title: '实验课例', minWidth: 210 },
    { field: 'book', title: '教材参考', minWidth: 240 },
    {
      field: 'published',
      title: '发布状态',
      width: 120,
      slots: { default: 'status' },
    },
    { title: '操作', width: 150, slots: { default: 'action' } },
  ],
});

const [Editor, modal] = useVbenModal({
  async onConfirm() {
    if (!draft.value) {
      return;
    }
    await form.value?.validate();
    modal.lock(true);
    try {
      await lessonUpdate(draft.value);
      await modal.close();
      await table.value?.commitProxy('query');
    } finally {
      modal.lock(false);
    }
  },
});
function edit(row: Lesson) {
  draft.value = pick(row, [
    'lessonId',
    'book',
    'title',
    'summary',
    'published',
  ]);
  modal.open();
}
</script>
<template>
  <Page auto-content-height>
    <div class="bg-card h-full rounded-lg p-3">
      <VxeGrid ref="table" v-bind="options">
        <template #toolbar-left><strong>实验课例</strong></template>
        <template #toolbar-right
          ><a href="/" target="_blank" rel="noopener"
            >打开实验大厅 ↗</a
          ></template
        >
        <template #status="{ row }">
          <Tag :color="row.published ? 'green' : 'default'">{{
            row.published ? '已发布' : '已下架'
          }}</Tag>
        </template>
        <template #action="{ row }">
          <a-button
            v-access:code="['teaching:lesson:edit']"
            type="link"
            @click="edit(row)"
            >编辑</a-button
          >
          <a
            v-if="row.published"
            :href="`/#${row.scene}`"
            target="_blank"
            rel="noopener"
            >演示</a
          >
        </template>
      </VxeGrid>
    </div>
    <Editor title="编辑实验课例">
      <Form v-if="draft" ref="form" :model="draft" layout="vertical">
        <FormItem
          label="课例标题"
          name="title"
          :rules="[{ required: true, whitespace: true }]"
          ><FormInput v-model:value="draft.title" :maxlength="50"
        /></FormItem>
        <FormItem
          label="教材参考"
          name="book"
          :rules="[{ required: true, whitespace: true }]"
          ><FormInput v-model:value="draft.book" :maxlength="64"
        /></FormItem>
        <FormItem
          label="导学语"
          name="summary"
          :rules="[{ required: true, whitespace: true }]"
          ><FormTextArea
            v-model:value="draft.summary"
            :rows="3"
            :maxlength="180"
        /></FormItem>
        <FormItem label="在实验大厅发布"
          ><Switch v-model:checked="draft.published"
        /></FormItem>
      </Form>
    </Editor>
  </Page>
</template>
