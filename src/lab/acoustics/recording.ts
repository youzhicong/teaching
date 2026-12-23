import type { Track } from './audio';
import type { Acoustics } from './model';

import { attack, release, soundPlan } from './audio';
import { valid } from './model';

// 报告离线打开时仍能逐组试听，不依赖网页脚本或外部音频文件。
export function recording(s: Acoustics, track: Track) {
  if (!valid(s)) {
    return;
  }
  const notes = soundPlan(s, track);
  const last = notes.at(-1);
  if (!last) {
    return;
  }
  const rate = 12000;
  const size = 2 * Math.ceil((last.delay + last.duration + 0.05) * rate);
  const bytes = new Uint8Array(44 + size);
  const view = new DataView(bytes.buffer);
  const tag = (offset: number, name: string) => {
    for (let i = 0; i < name.length; i++) {
      bytes[offset + i] = name.charCodeAt(i);
    }
  };
  tag(0, 'RIFF');
  view.setUint32(4, size + 36, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, 2 * rate, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, size, true);
  for (const note of notes) {
    const first = Math.round(note.delay * rate);
    for (let i = 0; i < note.duration * rate; i++) {
      const t = i / rate;
      const envelope = Math.min(1, t / attack, (note.duration - t) / release);
      const v = Math.sin(2 * Math.PI * note.hz * t) * note.level * envelope;
      view.setInt16(44 + 2 * (first + i), Math.round(v * 32767), true);
    }
  }
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return 'data:audio/wav;base64,' + btoa(raw);
}
