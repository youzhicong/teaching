import type { Lesson } from '@/api/teaching/model';

import { flushPromises, mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkpointFor } from '../cinema/checkpoints';
import { filmFor, hasFilm, playlist, segmentAt } from '../cinema/film';
import films from '../cinema/films.json';
import FilmPlayer from '../cinema/player.vue';
import { practiceIndex, practiceLink, restorePicks } from '../cinema/progress';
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
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const film of list) {
    localStorage.removeItem('ganxue-cinema-1-' + film.scene);
  }
});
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
  it('播放和下载共用成片，配乐版不会显示旁白和重听入口', async () => {
    const w = mount(FilmPlayer, {
      props: { film: movie('tengwang'), films: list },
    });
    try {
      expect(list.filter((film) => film.narration)).toHaveLength(15);
      for (const film of list) {
        await w.setProps({ film });
        const source = `/cinema/${film.scene}.mp4?v=voice1`;
        expect(w.get('video').attributes('src')).toBe(source);
        expect(w.get('a.download').attributes('href')).toBe(source);
        expect(w.get('a.download').attributes('download')).toBe(
          `${film.title}.mp4`,
        );
        const hasVoice = film.scene !== 'autumn';
        const label = hasVoice ? '普通话旁白' : '配乐版';
        expect(w.get('.heading-row').text()).toContain(label);
        expect(w.get('video').attributes('aria-label')).toContain(label);
        expect(w.find('.notes button').exists()).toBe(hasVoice);
        expect(w.find('.transcript').exists()).toBe(hasVoice);
        if (film.narration) {
          expect(film.narration).toHaveLength(film.shots.length);
          expect(film.narration.every((line) => line.trim())).toBe(true);
          expect(w.get('.transcript').text()).toContain(film.narration[0]);
        }
      }
    } finally {
      w.unmount();
    }
  });
  it('静音与原生音量同步，音量为零时恢复原音量，换片保留设置', async () => {
    const w = mount(FilmPlayer, {
      props: { film: movie('tengwang'), films: list },
    });
    try {
      const video = w.get('video');
      const el = video.element as HTMLVideoElement;
      const sound = w.get('.sound');
      expect(sound.text()).toBe('静音');
      await sound.trigger('click');
      expect(el.muted).toBe(true);
      expect(w.get('.heading-row').text()).toContain('已静音');
      el.muted = false;
      el.volume = 0.35;
      await video.trigger('volumechange');
      expect(sound.text()).toBe('静音');
      el.volume = 0;
      await video.trigger('volumechange');
      expect(sound.text()).toBe('恢复声音');
      expect(el.muted).toBe(false);
      await sound.trigger('click');
      expect(el.volume).toBeCloseTo(0.35);
      expect(el.muted).toBe(false);
      expect(w.get('.heading-row').text()).not.toContain('已静音');
      el.muted = true;
      await video.trigger('volumechange');
      await w.setProps({ film: movie('spring') });
      const next = w.get('video');
      await next.trigger('loadedmetadata');
      expect(next.element.muted).toBe(true);
      expect(next.element.volume).toBeCloseTo(0.35);
      expect(sound.text()).toBe('恢复声音');
      await sound.trigger('click');
      expect(next.element.muted).toBe(false);
    } finally {
      w.unmount();
    }
  });
  it('重听本段打开声音并从段首播放，练习中的重看沿用同一视频', async () => {
    const w = mount(FilmPlayer, {
      props: { film: movie('tengwang'), films: list },
    });
    try {
      const video = w.get('video');
      const el = video.element as HTMLVideoElement;
      const play = vi.spyOn(el, 'play').mockResolvedValue();
      Object.defineProperties(el, {
        readyState: { value: 4 },
        paused: { value: true },
        currentTime: { value: 15, writable: true },
      });
      expect(w.get('.transcript').text()).toContain('顺着飞檐往上看');
      await video.trigger('timeupdate');
      expect(w.get('.transcript').text()).toContain('飞鸟掠过天边');
      await w.get('.sound').trigger('click');
      expect(w.get('.notes button').text()).toBe('重听本段');
      await w.get('.notes button').trigger('click');
      expect(el.muted).toBe(false);
      expect(el.currentTime).toBe(10);
      expect(play).toHaveBeenCalledOnce();
      await w.get('.practice-mode').trigger('click');
      el.currentTime = 17;
      await w.get('.actions button').trigger('click');
      expect(el.currentTime).toBe(10);
      expect(play).toHaveBeenCalledTimes(2);
      expect(video.attributes('src')).toBe('/cinema/tengwang.mp4?v=voice1');
      expect(w.get('a.download').attributes('href')).toBe(
        video.attributes('src'),
      );
    } finally {
      w.unmount();
    }
  });
  it('链接按篇定位到具体分镜，拒绝越界或混入答案的链接', () => {
    const film = movie('tengwang');
    expect(practiceIndex(practiceLink(film.scene, 1).slice(1), film)).toBe(1);
    for (const route of [
      'cinema/cliff/quiz/1',
      'cinema/tengwang/quiz/0',
      'cinema/tengwang/quiz/4',
      'cinema/tengwang/quiz/2/0',
      'cinema/tengwang/quiz/1?answer=2',
    ]) {
      expect(practiceIndex(route, film)).toBe(-1);
    }
    expect(restorePicks(film, '["1",0,3,2]')).toEqual([null, 0, null]);
    expect(restorePicks(film, '{')).toEqual([null, null, null]);
  });
  it('线上视频不能跳转时，只缓存当前片，按最后选段定位并在换片时释放', async () => {
    let finish: (response: Response) => void = () => {};
    const fetchVideo = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchVideo);
    const objectUrl = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:lesson');
    const revoke = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const w = mount(FilmPlayer, {
      props: {
        film: movie('tengwang'),
        films: list,
        route: 'cinema/tengwang/quiz/2',
      },
    });
    try {
      const v = w.get('video');
      const el = v.element as HTMLVideoElement;
      let time = 0;
      Object.defineProperties(el, {
        currentTime: {
          get: () => time,
          set: (n: number) => {
            time = n;
          },
        },
        readyState: { value: 4 },
        duration: { value: 30 },
        seekable: { value: { length: 1, end: () => 0 } },
      });
      await v.trigger('loadedmetadata');
      expect(fetchVideo).toHaveBeenCalledWith(
        '/cinema/tengwang.mp4?v=voice1',
        expect.anything(),
      );
      expect(w.get('.hint').text()).toContain('正在载入');
      await w.findAll('.steps button')[2]?.trigger('click');
      await v.trigger('timeupdate');
      expect(w.get('.prompt').text()).toBe(
        checkpointFor('tengwang', 2)?.prompt,
      );
      finish(new Response(new Blob(['示例'], { type: 'video/mp4' })));
      await flushPromises();
      expect(objectUrl).toHaveBeenCalledOnce();
      expect(v.attributes('src')).toBe('blob:lesson');
      await v.trigger('loadedmetadata');
      expect(time).toBe(20);
      expect(w.get('a.download').attributes('href')).toBe(
        '/cinema/tengwang.mp4?v=voice1',
      );
      await w.setProps({ film: movie('cliff'), route: 'cinema/cliff' });
      expect(revoke).toHaveBeenCalledWith('blob:lesson');
      expect(w.get('video').attributes('src')).toBe(
        '/cinema/cliff.mp4?v=voice1',
      );
      expect(fetchVideo).toHaveBeenCalledOnce();
    } finally {
      w.unmount();
    }
  });
  it('用分享链接进入第二段，自动停顿、错题复习、订正及重置本篇', async () => {
    const film = movie('tengwang');
    const route = 'cinema/tengwang/quiz/2';
    const props = { film, films: list, route };
    const question = checkpointFor(film.scene, 1);
    if (!question) {
      throw new Error('缺少《滕王阁序》第二段习题');
    }
    const w = mount(FilmPlayer, { props });
    try {
      const video = w.get('video');
      const el = video.element as HTMLVideoElement;
      Object.defineProperty(el, 'readyState', { value: 4 });
      const pause = vi.spyOn(el, 'pause').mockImplementation(() => {});
      let time = 0;
      Object.defineProperty(el, 'currentTime', {
        get: () => time,
        set: (n: number) => {
          time = n;
        },
      });
      await video.trigger('loadedmetadata');
      expect(time).toBe(10);
      expect(w.get('.prompt').text()).toBe(question.prompt);
      await video.trigger('play');
      time = 20.03;
      await video.trigger('timeupdate');
      expect(pause).toHaveBeenCalledOnce();
      expect(time).toBeCloseTo(19.88);
      await w.findAll('.choice')[(question.correct + 1) % 3]?.trigger('click');
      expect(w.get('.feedback').text()).toContain(question.explanation);
      expect(w.get('.feedback').text()).toContain('正确答案');
      await w.findAll('.filters button').at(-1)?.trigger('click');
      expect(w.findAll('.film-list a')).toHaveLength(1);
      expect(w.get('.film-list a').attributes('href')).toBe('#' + route);
      await w.findAll('.steps button')[0]?.trigger('click');
      expect(time).toBe(0);
      await w.get('.film-list a').trigger('click');
      expect(time).toBe(10);
      expect(w.find('.feedback').exists()).toBe(false);
    } finally {
      w.unmount();
    }
    const restored = mount(FilmPlayer, { props });
    try {
      expect(restored.get('.steps [aria-current]').text()).toContain('待订正');
      await restored.findAll('.choice')[question.correct]?.trigger('click');
      expect(restored.get('.feedback').text()).toContain('答对了');
      expect(restored.get('.filters').text()).toContain('待订正 · 0 题');
      expect(restored.get('.practice-mode').text()).toContain('1/3');
      await restored.get('.tools button:last-child').trigger('click');
      expect(restored.get('.practice-mode').text()).toContain('1/3');
      await restored.get('.actions button.missed').trigger('click');
      expect(restored.get('.practice-mode').text()).toContain('0/3');
      expect(restored.find('.feedback').exists()).toBe(false);
      await restored.setProps({
        film: movie('cliff'),
        route: 'cinema/cliff/quiz/3',
      });
      expect(restored.get('.prompt').text()).toBe(
        checkpointFor('cliff', 2)?.prompt,
      );
    } finally {
      restored.unmount();
    }
  });
  it('禁用本机存储或视频加载失败时，仍可选段、练习与检索原句', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem() {
        throw new Error('禁止存储');
      },
    });
    const w = mount(FilmPlayer, {
      props: { film: movie('cliff'), films: list },
    });
    try {
      await w.get('video').trigger('error');
      await w.get('.practice-mode').trigger('click');
      await w.findAll('.steps button')[2]?.trigger('click');
      await w.get('.choice').trigger('click');
      expect(w.get('.tools').text()).toContain('仅本页记录');
      expect(w.get('.feedback').text()).toContain(
        checkpointFor('cliff', 2)?.explanation,
      );
      await w.get('input[type="search"]').setValue('孤鹜齐飞');
      expect(w.findAll('.film-list a')).toHaveLength(1);
      expect(w.get('.film-list a').text()).toContain('滕王阁序');
      await w
        .findAll('.filters button')
        .find((b) => b.text() === '初中')
        ?.trigger('click');
      expect(w.findAll('.film-list a')).toHaveLength(0);
      await w.get('.no-films button').trigger('click');
      expect(w.findAll('.film-list a')).toHaveLength(16);
    } finally {
      w.unmount();
    }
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
      expect(v.attributes('src')).toBe('/cinema/tengwang.mp4?v=voice1');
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
      expect(w.get('video').attributes('src')).toBe(
        '/cinema/spring.mp4?v=voice1',
      );
      expect(w.get('.chapter[aria-current]').text()).toContain('草地');
      await w.get('video').trigger('error');
      expect(w.get('[role=alert]').text()).toContain('重新加载');
    } finally {
      w.unmount();
    }
  });
});
