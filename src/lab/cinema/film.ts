import type { Lesson } from '@/api/teaching/model';

import { compareLessons } from '../course/order';
import films from './films.json';
import narration from './narration.json';

type Scene = keyof typeof films;

export function hasFilm(scene: string): scene is Scene {
  return Object.hasOwn(films, scene);
}

export function playlist(lessons: Lesson[]) {
  return lessons
    .filter((l) => l.subject === '语文' && hasFilm(l.scene))
    .sort(compareLessons)
    .map(({ scene, stage }) => ({
      scene,
      stage,
      ...films[scene as Scene],
      narration: Object.hasOwn(narration, scene)
        ? narration[scene as keyof typeof narration]
        : undefined,
      adapted: ['hongmen', 'lotus', 'spring'].includes(scene),
    }));
}
export type Film = ReturnType<typeof playlist>[number];

export const segmentLength = 10;
export function segmentAt(seconds: number) {
  if (!Number.isFinite(seconds)) {
    return 0;
  }
  return Math.min(2, Math.max(0, Math.floor(seconds / segmentLength)));
}
export function filmFor(route: string, list: Film[]) {
  const [section, scene] = route.split('/');
  if (section !== 'cinema') {
    return;
  }
  if (!scene) {
    return list.find((item) => item.scene === 'tengwang') ?? list[0];
  }
  return list.find((item) => item.scene === scene);
}
