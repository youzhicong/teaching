import { createApp } from 'vue';

import { unmountGlobalLoading } from '@/utils/helpers/unmount-global-loading';

import Laboratory from './laboratory.vue';

createApp(Laboratory).mount('#app');
unmountGlobalLoading();
