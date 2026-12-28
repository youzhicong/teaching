import type { Lesson } from '@/api/teaching/model';

import { mount } from '@vue/test-utils';

import { describe, expect, it, vi } from 'vitest';

import { filmFor, hasFilm, playlist, segmentAt } from '../cinema/film';
import films from '../cinema/films.json';
import FilmPlayer from '../cinema/player.vue';
import { chinese } from '../course/chinese';
import { activities } from '../lessons';

const scenes = ['peach', 'cliff', ...chinese.map((row) => row.scene)];
const catalog: Lesson[] = scenes.map((scene, i) => ({
  stage:
    scene === 'cliff' ||
    chinese.some((t) => t.scene === scene && t.stage === '高中')
      ? '高中'
      : '初中',
  title: scene,
  subject: '语文',
  scene,
  lessonId: i + 1,
  published: true,
  book: '',
  summary: '',
}));
const list = playlist(catalog);
function movie(id: string) {
  const film = filmFor('cinema/' + id, list);
  if (!film) {
    throw new Error('缺少短片 ' + id);
  }
  return film;
}

describe('语文放映室', () => {
  it('逐篇对应语文课，保留原有提问和高中优先顺序', () => {
    expect(list).toHaveLength(16);
    expect(Object.keys(films).sort()).toEqual(scenes.toSorted());
    expect(list.slice(0, 8).every((f) => f.stage === '高中')).toBe(true);
    expect(list.slice(8).every((f) => f.stage === '初中')).toBe(true);
    for (const film of list) {
      expect(activities[film.scene]?.question).toBeTruthy();
      expect(film.shots).toHaveLength(3);
      for (const shot of film.shots) {
        expect(shot.name).toBeTruthy();
        expect(shot.line).toBeTruthy();
        expect(shot.comment).toBeTruthy();
      }
    }
  });
  it('直达链接仅能选择本页实际发布的语文课', () => {
    expect(filmFor('cinema', list)?.scene).toBe('tengwang');
    expect(filmFor('cinema/peach', list.slice(0, 8))).toBeUndefined();
    expect(filmFor('diy/cliff', list)).toBeUndefined();
    expect(filmFor('cinema/constructor', list)).toBeUndefined();
    expect(hasFilm('__proto__')).toBe(false);
    expect(playlist([])).toEqual([]);
  });
  it('片尾仍对应最后一段，分段临界点与字幕一致', () => {
    expect([-1, 0, 9.99, 10, 19.99, 20, 30, NaN].map(segmentAt)).toEqual([
      0, 0, 0, 1, 1, 2, 2, 0,
    ]);
  });
  it('只预载当前片，跳转、暂停、继续与换片时更新讲解', async () => {
    const w = mount(FilmPlayer, {
      props: { film: movie('tengwang'), films: list },
    });
    try {
      const v = w.get('video');
      const el = v.element as HTMLVideoElement;
      Object.defineProperty(el, 'readyState', { value: 4 });
      let time = 0;
      Object.defineProperty(el, 'currentTime', {
        get: () => time,
        set: (n: number) => {
          time = n;
        },
      });
      const pause = vi.spyOn(el, 'pause').mockImplementation(() => {});
      expect(w.findAll('video')).toHaveLength(1);
      expect(v.attributes('src')).toBe('/cinema/tengwang.mp4');
      expect(w.get('a.download').attributes('href')).toBe(v.attributes('src'));
      expect(w.get('.return').attributes('href')).toBe('#tengwang');
      await w.get('input[type=checkbox]').setValue(true);
      await v.trigger('play');
      time = 10.05;
      await v.trigger('timeupdate');
      expect(pause).toHaveBeenCalled();
      expect(time).toBeLessThan(10);
      expect(w.get('button.play').text()).toContain('继续下一段');
      await v.trigger('pause');
      await v.trigger('play');
      expect(time).toBe(10);
      expect(w.get('.notes').text()).toContain('孤鹜');
      await w.findAll('.chapter')[2]?.trigger('click');
      expect(time).toBe(20);
      expect(w.get('.notes').text()).toContain('水天');
      await w.setProps({ film: movie('spring') });
      expect(w.get('.notes').text()).toContain('情境转述');
      expect(w.get('video').attributes('src')).toBe('/cinema/spring.mp4');
      expect(w.get('.chapter[aria-current]').text()).toContain('草地');
      await w.get('video').trigger('error');
      expect(w.get('[role=alert]').text()).toContain('重新加载');
    } finally {
      w.unmount();
    }
  });
});
