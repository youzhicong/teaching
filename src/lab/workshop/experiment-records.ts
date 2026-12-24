import { ref, shallowRef } from 'vue';

// 同一台电脑轮流实操。记录只留在本标签页，默认并排展示最近两次。
export function useExperimentRecords<T>(
  key: string,
  restore: (text: null | string) => T[],
) {
  const temporary = ref(false);
  const entries = shallowRef<T[]>([]);
  const selected = ref<number[]>([]);
  function recent() {
    const n = entries.value.length;
    selected.value = Array.from(
      { length: Math.min(2, n) },
      (_, i) => Math.max(0, n - 2) + i,
    );
  }
  try {
    entries.value = restore(sessionStorage.getItem(key));
    recent();
  } catch {
    temporary.value = true;
  }
  function replace(rows: T[]) {
    entries.value = rows;
    recent();
    try {
      sessionStorage.setItem(key, JSON.stringify(rows));
      temporary.value = false;
    } catch {
      temporary.value = true;
    }
  }
  function append(row: T) {
    replace([...entries.value, row]);
  }
  function choose(i: number) {
    selected.value = selected.value.includes(i)
      ? selected.value.filter((n) => n !== i)
      : [...selected.value.slice(-1), i];
  }
  function empty() {
    replace([]);
  }
  return { entries, selected, temporary, append, choose, empty };
}
