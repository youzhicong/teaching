import { createApp, h, ref } from 'vue';

import Student from './student.vue';

// 连续打开两条邀请链接时浏览器可能只更新片段，需要销毁旧课堂及其轮询。
const invitation = ref(location.hash);
window.addEventListener('hashchange', () => {
  invitation.value = location.hash;
});
createApp({
  render: () => h(Student, { key: invitation.value }),
}).mount('#app');
