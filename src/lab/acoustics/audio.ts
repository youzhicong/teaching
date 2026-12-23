import type { Acoustics } from './model';

import { onScopeDispose, ref } from 'vue';

import { estimate, measured, ready, speed } from './model';

export const attack = 0.007;
export const release = 0.012;
export type Track = 'actual' | 'estimate' | 'student';
export function canHearAnswer(s: Acoustics) {
  const v = s.answer?.second;
  if (v === undefined || !Number.isFinite(v)) {
    return false;
  }
  return s.task ? v >= 80 && v <= 1800 : v >= 8.5 && v <= 680;
}
export function soundPlan(s: Acoustics, track: Track) {
  if (track !== 'actual' && !ready(s)) {
    return [];
  }
  let value = measured(s);
  if (track === 'estimate') {
    value = estimate(s);
  }
  if (track === 'student') {
    if (!s.answer || !canHearAnswer(s)) {
      return [];
    }
    value = s.answer.second;
  }
  if (!s.task) {
    const gap = (2 * value) / speed;
    return [
      { delay: 0, duration: 0.043, hz: 730, level: 0.095 },
      { delay: gap, duration: 0.043, hz: 730, level: 0.054 },
    ];
  }
  const hz = value;
  return [{ delay: 0, duration: 0.85, hz, level: s.amplitude * 0.001 }];
}
// 只在教师点击后创建音频上下文。两组共用一个播放器，避免叠音。
export function useListening() {
  const channel = ref('');
  const unavailable = ref(false);
  let context: AudioContext | undefined;
  const active = new Set<OscillatorNode>();
  let version = 0;
  function stop() {
    version++;
    channel.value = '';
    for (const osc of active) {
      osc.onended = null;
      osc.stop();
      osc.disconnect();
    }
    active.clear();
  }
  async function listen(s: Acoustics, track: Track, id: string) {
    const same = channel.value === id;
    stop();
    const plan = soundPlan(s, track);
    if (same || !plan.length) {
      return;
    }
    const token = version;
    channel.value = id;
    unavailable.value = false;
    try {
      if (!context || context.state === 'closed') {
        context = new AudioContext();
      }
      const ctx = context;
      await ctx.resume();
      if (token !== version) {
        return;
      }
      const zero = ctx.currentTime + 0.025;
      for (const note of plan) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = note.hz;
        const t = zero + note.delay;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(note.level, t + attack);
        gain.gain.setValueAtTime(note.level, t + note.duration - release);
        gain.gain.linearRampToValueAtTime(0, t + note.duration);
        osc.connect(gain).connect(ctx.destination);
        osc.onended = () => {
          active.delete(osc);
          osc.disconnect();
          gain.disconnect();
          if (!active.size && token === version) {
            channel.value = '';
          }
        };
        osc.start(t);
        osc.stop(t + note.duration);
        active.add(osc);
      }
    } catch {
      if (token === version) {
        unavailable.value = true;
        stop();
      }
    }
  }
  function dispose() {
    stop();
    if (context) {
      void context.close().catch(() => {});
      context = undefined;
    }
  }
  function background() {
    if (document.hidden) {
      stop();
    }
  }
  document.addEventListener('visibilitychange', background);

  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', background);
    dispose();
  });
  return { channel, unavailable, listen, stop };
}
