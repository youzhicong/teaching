<script setup lang="ts">
import type {
  EventWait,
  EventWaitSummary,
} from '@/api/workflow/eventWait/model';
import type { VxeGridInstance } from 'vxe-table';

import { computed, ref, useTemplateRef } from 'vue';

import {
  eventWaitList,
  eventWaitRevive,
  eventWaitSummary,
} from '@/api/workflow/eventWait';
import { Page, useVbenModal } from '@/components';
import {
  resolveQueryFormValues,
  useTableQuery,
  withDefaultVxeGridOptions,
} from '@/components/vxe-table';
import { $t } from '@/locales';
import { Alert, Popconfirm, Space, Spin } from 'antdv-next';
import { VxeGrid } from 'vxe-table';

import { summaryOptions } from './constant';
import { columns } from './data';
import EventWaitDetailModal from './event-wait-detail-modal.vue';
import EventWaitTriggerModal from './event-wait-trigger-modal.vue';
import TimerSearchForm from './timer-search.vue';

const searchFormRef = ref<InstanceType<typeof TimerSearchForm>>();
const tableLoading = ref(false);
// 定时引擎开关：未知时为 null，只有明确为 false 才提示，避免空列表时误报
const timerEnabled = ref<boolean | null>(null);
const summary = ref<Partial<EventWaitSummary>>({});
const summaryFailed = ref(false);
// 上次统计对应的筛选条件与页码，仅翻页时统计不变，跳过重复请求
let lastSummaryKey = '';
let lastSummaryPage = 0;

const summaryItems = computed(() => {
  return summaryOptions.map((item) => ({
    ...item,
    value: summaryFailed.value ? '—' : (summary.value[item.key] ?? 0),
  }));
});

async function loadSummary(values: Record<string, any>, pageNum: number) {
  const key = JSON.stringify(values);
  // 筛选条件没变、只是翻页时，统计结果不会变化，跳过
  if (key === lastSummaryKey && pageNum !== lastSummaryPage) {
    lastSummaryPage = pageNum;
    return;
  }
  lastSummaryKey = key;
  lastSummaryPage = pageNum;
  try {
    summary.value = await eventWaitSummary(values);
    summaryFailed.value = false;
  } catch (error) {
    // 统计失败不影响列表，卡片显示为 “—”
    summaryFailed.value = true;
    console.error(error);
  }
}

const gridOptions = withDefaultVxeGridOptions<EventWait>({
  columns,
  height: 'auto',
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    showLoading: false,
    ajax: {
      query: async ({ page }, formValues) => {
        const values = await resolveQueryFormValues(searchFormRef, formValues);
        tableLoading.value = true;
        try {
          void loadSummary(values, page.currentPage);
          const result = await eventWaitList({
            pageNum: page.currentPage,
            pageSize: page.pageSize,
            ...values,
          });
          // 列表每行都带开关；空列表时保持上一次已知状态
          const nextTimerEnabled = result.rows[0]?.timerEnabled;
          if (typeof nextTimerEnabled === 'boolean') {
            timerEnabled.value = nextTimerEnabled;
          }
          return result;
        } finally {
          tableLoading.value = false;
        }
      },
    },
  },
  rowConfig: {
    keyField: 'id',
  },
  id: 'workflow-timer-index',
  showOverflow: false,
  toolbarConfig: {
    slots: {
      buttons: 'toolbar-left',
      tools: 'toolbar-right',
    },
  },
});

const tableRef = useTemplateRef<VxeGridInstance<EventWait>>('tableRef');
const { query, reload } = useTableQuery(searchFormRef, tableRef);

const [DetailModal, detailModalApi] = useVbenModal({
  connectedComponent: EventWaitDetailModal,
});

function handleDetail(row: EventWait) {
  detailModalApi.setData({ id: row.id });
  detailModalApi.open();
}

const [TriggerModal, triggerModalApi] = useVbenModal({
  connectedComponent: EventWaitTriggerModal,
});

function handleTrigger(row: EventWait) {
  triggerModalApi.setData({ record: row });
  triggerModalApi.open();
}

async function handleRevive(row: EventWait) {
  await eventWaitRevive(row.id);
  // 复活会改变状态分布，强制重新统计
  lastSummaryKey = '';
  await query();
}

function handleSearchSubmit(data: Record<string, any>) {
  reload(data);
}

function handleSearchReset() {
  reload();
}

defineExpose({ reload });
</script>

<template>
  <Page :auto-content-height="true">
    <Spin
      :styles="{ root: { height: '100%' }, container: { height: '100%' } }"
      :spinning="tableLoading"
      size="large"
      :delay="300"
    >
      <div class="flex h-full flex-col gap-4">
        <TimerSearchForm
          ref="searchFormRef"
          @reset="handleSearchReset"
          @submit="handleSearchSubmit"
        />
        <Alert
          v-if="timerEnabled === false"
          type="warning"
          show-icon
          message="定时引擎未开启"
          description="当前 warm-flow.timer-enabled 未开启，等待记录不会被自动触发，请先开启定时引擎。"
        />
        <div class="grid grid-cols-2 gap-2 md:grid-cols-5">
          <div
            v-for="item in summaryItems"
            :key="item.key"
            class="bg-card flex items-center justify-between rounded-lg px-4 py-3"
          >
            <span class="text-[14px] opacity-70">{{ item.label }}</span>
            <span class="text-xl font-semibold">{{ item.value }}</span>
          </div>
        </div>
        <div class="bg-card flex-1 overflow-hidden rounded-lg">
          <VxeGrid ref="tableRef" class="p-2 pt-0" v-bind="gridOptions">
            <template #toolbar-left>
              <div class="text-[16px] font-medium">定时任务</div>
            </template>
            <template #toolbar-right>
              <Space>
                <a-button @click="query()">
                  {{ $t('pages.common.refresh') }}
                </a-button>
              </Space>
            </template>
            <template #action="{ row }">
              <Space>
                <a-button
                  size="small"
                  type="link"
                  v-access:code="['workflow:eventWait:query']"
                  @click.stop="handleDetail(row)"
                >
                  {{ $t('pages.common.info') }}
                </a-button>
                <a-button
                  v-if="row.eventType === 'TIMER_START'"
                  size="small"
                  type="link"
                  v-access:code="['workflow:eventWait:trigger']"
                  @click.stop="handleTrigger(row)"
                >
                  手动补发
                </a-button>
                <Popconfirm
                  v-if="row.status === 'DEAD'"
                  placement="left"
                  title="确认复活该等待记录？"
                  @confirm="handleRevive(row)"
                >
                  <a-button
                    size="small"
                    type="link"
                    v-access:code="['workflow:eventWait:trigger']"
                    @click.stop=""
                  >
                    复活
                  </a-button>
                </Popconfirm>
              </Space>
            </template>
            <template #loading>
              <Spin :spinning="true" size="large" />
            </template>
          </VxeGrid>
        </div>
        <DetailModal />
        <TriggerModal @reload="() => query()" />
      </div>
    </Spin>
  </Page>
</template>
