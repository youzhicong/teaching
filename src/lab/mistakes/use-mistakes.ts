import type { Ref } from 'vue';

import type { Attempt, Demonstration, Settings } from './case';

import { computed, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';

import { examples } from './catalog';
import { diagnose } from './diagnosis';
import { startAttempt, taskFor } from './tasks';

export function useMistakes(
  scene: string,
  question: Ref<string>,
  reset: () => void,
) {
  const options = examples[scene] ?? [];
  const index = ref(-1);
  const example = computed(() => options[index.value]);
  const tasks = options.map(taskFor);
  const task = computed(() => tasks[index.value]);
  const attempt = ref<Attempt>();
  const verdict = computed(() => {
    if (attempt.value && example.value && task.value) {
      return diagnose(example.value, task.value, attempt.value.values);
    }
    return undefined;
  });
  const progress = ref(0);
  const playing = ref(false);
  const fixed = ref(false);
  const complete = computed(() => fixed.value || progress.value === 100);
  let previous = question.value;
  const key = 'ganxue-demonstration-' + scene;
  if (options.length) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (
        saved &&
        options[saved.index]?.title === saved.title &&
        typeof saved.previous === 'string'
      ) {
        previous = saved.previous;
        index.value = saved.index;
        if (saved.practice && task.value) {
          attempt.value = startAttempt(task.value);
        }
      }
    } catch {
      // 无法读取暂存时仍可手动进入演示。
    }
    watch([index, () => !!attempt.value], ([i, practice]) => {
      try {
        if (!options[i]) {
          sessionStorage.removeItem(key);
        } else {
          sessionStorage.setItem(
            key,
            JSON.stringify({
              index: i,
              title: options[i].title,
              previous,
              practice,
            }),
          );
        }
      } catch {
        // 本页可继续使用，刷新时回到普通实验。
      }
    });
  }
  let frame = 0;
  const demonstration = computed<Demonstration | undefined>(() => {
    if (!example.value) {
      return;
    }
    let phase: Demonstration['phase'] = 'before';
    if (fixed.value) {
      phase = 'fixed';
    } else if (progress.value === 100) {
      phase = 'error';
    }
    return { scene, index: index.value, phase, attempt: attempt.value };
  });
  function pauseDemo() {
    cancelAnimationFrame(frame);
    playing.value = false;
  }
  function rewind() {
    pauseDemo();
    progress.value = 0;
    fixed.value = false;
    if (attempt.value && task.value) {
      attempt.value = startAttempt(task.value);
    }
  }
  function switchDemo(i: number, practice = false) {
    if (!example.value) {
      previous = question.value;
    }
    rewind();
    index.value = i;
    attempt.value =
      practice && task.value ? startAttempt(task.value) : undefined;
    if (attempt.value && task.value) {
      question.value = '排错 ' + (i + 1) + ' · ' + task.value.prompt;
    } else {
      question.value = example.value
        ? '如果' + example.value.title + '，会出现什么现象？怎样验证？'
        : previous;
    }
    reset();
  }
  function adjust(values: Settings) {
    if (attempt.value) {
      pauseDemo();
      progress.value = 0;
      attempt.value = { values, checks: attempt.value.checks, checked: false };
    }
  }
  function check() {
    const a = attempt.value;
    if (!a || a.checked || playing.value) {
      return;
    }
    const checked = { ...a, checks: a.checks + 1, checked: true };
    if (task.value?.kind !== 'filter') {
      attempt.value = checked;
      return;
    }
    const start = performance.now();
    playing.value = true;
    function pour(now: number) {
      progress.value = Math.max(
        0,
        Math.min(100, Math.floor((now - start) / 16)),
      );
      if (progress.value === 100) {
        pauseDemo();
        attempt.value = checked;
      } else {
        frame = requestAnimationFrame(pour);
      }
    }
    frame = requestAnimationFrame(pour);
  }
  function restoreDemo(d?: Demonstration) {
    if (!example.value && d) {
      previous = question.value;
    }
    rewind();
    index.value = d?.scene === scene ? d.index : -1;
    attempt.value =
      d?.attempt && task.value
        ? { ...d.attempt, values: [...d.attempt.values] }
        : undefined;
    fixed.value = d?.phase === 'fixed';
    progress.value = d?.phase === 'error' ? 100 : 0;
  }
  function seek(n: number) {
    pauseDemo();
    fixed.value = false;
    progress.value = n;
  }
  function playDemo() {
    if (playing.value) {
      pauseDemo();
      return;
    }
    if (complete.value) {
      rewind();
    }
    const start = performance.now() - progress.value * 22;
    playing.value = true;
    function tick(now: number) {
      progress.value = Math.max(
        0,
        Math.min(100, Math.floor((now - start) / 22)),
      );
      if (progress.value === 100) {
        pauseDemo();
      } else {
        frame = requestAnimationFrame(tick);
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function redo() {
    rewind();
    fixed.value = true;
  }
  onBeforeUnmount(pauseDemo);
  onDeactivated(pauseDemo);
  return {
    tasks,
    task,
    attempt,
    verdict,
    adjust,
    check,
    options,
    example,
    index,
    progress,
    playing,
    fixed,
    complete,
    demonstration,
    pauseDemo,
    switchDemo,
    restoreDemo,
    rewind,
    playDemo,
    seek,
    redo,
  };
}
