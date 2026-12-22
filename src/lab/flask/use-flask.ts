import type { Ref } from 'vue';

import type { Action, Answer, Flask } from './model';

import { shallowRef, watch } from 'vue';

import { operate, prepare, tasks } from './model';

export function useFlask(scene: string, question: Ref<string>) {
  const basic = scene === 'labtools';
  const enabled = basic || scene === 'molar';
  const first = basic ? 2 : 0;
  const flask = shallowRef<Flask>();
  const round = shallowRef(0);
  const start = shallowRef<Flask>();
  const key = 'ganxue-flask-' + scene;
  let previous = question.value;
  function restore(saved?: Flask) {
    if (saved) {
      if (!flask.value) {
        previous = question.value;
      }
      if (flask.value?.task !== saved.task) {
        start.value = undefined;
      }
      flask.value = saved;
      round.value++;
    } else if (flask.value) {
      flask.value = undefined;
      start.value = undefined;
      question.value = previous;
    }
  }
  function choose(i: number) {
    if (enabled && i >= first && tasks[i]) {
      restore(prepare(i, basic));
      question.value = tasks[i][1];
    }
  }
  function remember() {
    if (flask.value) {
      start.value = start.value
        ? undefined
        : { ...flask.value, answer: undefined };
    }
  }
  function reset() {
    if (flask.value) {
      round.value++;
      flask.value = start.value
        ? { ...start.value }
        : prepare(flask.value.task, basic);
    }
  }
  function act(a: Action) {
    if (flask.value) {
      flask.value = operate(flask.value, a);
    }
  }
  function check(answer: Answer) {
    const f = flask.value;
    if (
      !f?.volume ||
      !Object.values(answer).every((v) => Number.isFinite(v) && v >= 0)
    ) {
      return;
    }
    if ('side' in answer) {
      if (
        !basic ||
        ![0, 1, 2].includes(answer.side) ||
        !Number.isInteger(answer.drops)
      ) {
        return;
      }
    } else if (basic) {
      return;
    }
    flask.value = { ...f, answer };
  }
  if (enabled) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        saved?.flask?.basic === basic &&
        tasks[saved.flask.task] &&
        typeof saved.previous === 'string'
      ) {
        previous = saved.previous;
        flask.value = saved.flask;
        start.value = saved.start;
      }
    } catch {
      // 学校电脑可能停用浏览器存储。
    }
    watch([flask, start], ([current, base]) => {
      try {
        if (current) {
          sessionStorage.setItem(
            key,
            JSON.stringify({ previous, flask: current, start: base }),
          );
        } else {
          sessionStorage.removeItem(key);
        }
      } catch {
        // 不影响操作和课堂报告导出。
      }
    });
  }
  return {
    enabled,
    first,
    flask,
    round,
    start,
    restore,
    choose,
    remember,
    reset,
    act,
    check,
  };
}
