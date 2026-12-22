import type { Ref } from 'vue';

import type { Overflow, Values } from './model';

import { shallowRef, watch } from 'vue';

import { byPressure, lessons, prepare, tasks } from './model';

export function useOverflow(scene: string, question: Ref<string>) {
  const initial = lessons.indexOf(scene);
  const tank = shallowRef<Overflow>();
  const start = shallowRef<Overflow>();
  const key = 'ganxue-overflow-' + scene;
  let previous = question.value;
  function restoreTank(saved?: Overflow) {
    if (saved) {
      if (!tank.value) {
        previous = question.value;
      }
      if (tank.value?.task !== saved.task) {
        start.value = undefined;
      }
      tank.value = saved;
    } else if (tank.value) {
      tank.value = undefined;
      start.value = undefined;
      question.value = previous;
    }
  }
  function setTankTask(i: number) {
    if (tasks[i]) {
      restoreTank(prepare(i));
      question.value = tasks[i][1];
    }
  }
  function resetTank() {
    const t = tank.value;
    if (t) {
      tank.value = start.value ? { ...start.value } : prepare(t.task, t.fluid);
    }
  }
  function rememberTank() {
    if (tank.value) {
      start.value = start.value
        ? undefined
        : { ...tank.value, answer: undefined };
    }
  }
  function editTank(o: Overflow) {
    if (tank.value && tank.value !== o) {
      tank.value = { ...o, answer: undefined };
    }
  }
  function checkTank(answer: Values) {
    if (
      tank.value &&
      (tank.value.cup || byPressure(tank.value)) &&
      [answer.force, answer.comparison].every(
        (n) => Number.isFinite(n) && n >= 0,
      )
    ) {
      tank.value = { ...tank.value, answer };
    }
  }
  if (initial >= 0) {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        data?.tank &&
        tasks[data.tank.task] &&
        typeof data.previous === 'string'
      ) {
        previous = data.previous;
        tank.value = data.tank;
        start.value = data.start;
      }
    } catch {
      // 允许禁用会话存储的课堂电脑继续操作。
    }
    watch([tank, start], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ previous, tank: current, start: base }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 暂存失败时仍可导出本课记录。
      }
    });
  }
  return {
    initial,
    tank,
    start,
    restoreTank,
    setTankTask,
    resetTank,
    rememberTank,
    editTank,
    checkTank,
  };
}
