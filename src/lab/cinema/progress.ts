import type { Film } from './film';

import { ref } from 'vue';

import { checkpointFor } from './checkpoints';

type Picks = (null | number)[];
export interface FilmProgress {
  attempted: number;
  correct: number;
  missed: number[];
  states: string[];
}

function storageKey(scene: string) {
  return 'ganxue-cinema-1-' + scene;
}

export function restorePicks(film: Film, raw: null | string): Picks {
  let saved: unknown;
  try {
    saved = JSON.parse(raw ?? '[]');
  } catch {
    saved = [];
  }
  return film.shots.map((_, i) => {
    const pick: unknown = Array.isArray(saved) ? saved[i] : null;
    if (typeof pick === 'number' && [0, 1, 2].includes(pick)) {
      return pick;
    }
    return null;
  });
}

export function practiceLink(scene: string, index: number) {
  return `#cinema/${scene}/quiz/${index + 1}`;
}

export function practiceIndex(route: string, film: Film) {
  return film.shots.findIndex(
    (_, i) => practiceLink(film.scene, i) === '#' + route,
  );
}

// 每篇单独存放，避免高中入口写入记录时覆盖初中进度。
export function useFilmProgress(films: Film[]) {
  const temporary = ref(false);
  const answers = ref<Record<string, Picks>>({});
  for (const film of films) {
    let saved = null;
    try {
      saved = localStorage.getItem(storageKey(film.scene));
    } catch {
      temporary.value = true;
    }
    answers.value[film.scene] = restorePicks(film, saved);
  }

  function summary(film: Film): FilmProgress {
    const missed: number[] = [];
    let correct = 0;
    const states = film.shots.map((_, i) => {
      const choice = answers.value[film.scene]?.[i];
      if (choice == null) {
        return '未答';
      }
      if (choice === checkpointFor(film.scene, i)?.correct) {
        correct++;
        return '答对';
      }
      missed.push(i);
      return '待订正';
    });
    return { states, missed, correct, attempted: correct + missed.length };
  }

  function save(film: Film, index: number, pick: number) {
    const question = checkpointFor(film.scene, index);
    const picks = answers.value[film.scene];
    if (!picks || !question || !question.choices[pick]) {
      return;
    }
    picks[index] = pick;
    try {
      localStorage.setItem(storageKey(film.scene), JSON.stringify(picks));
    } catch {
      temporary.value = true;
    }
  }

  function clear(film: Film) {
    answers.value[film.scene] = restorePicks(film, null);
    try {
      localStorage.removeItem(storageKey(film.scene));
    } catch {
      temporary.value = true;
    }
  }
  return { clear, save, summary, temporary };
}
