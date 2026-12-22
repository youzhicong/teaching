import type { Inquiry } from '../../workshop/inquiry';
import type { Topic } from '../topic';
import type { FixedAxis, Source, Submission } from './data';

import { brush, ink, muted, teal } from '../../mistakes/paint';
import { shown } from '../topic';
import { axes, difference, lockedLabel, reading, sourceNames } from './data';

export interface Panel {
  lock: FixedAxis;
  source: Source;
  entry?: Submission;
}
export function paintPanel(
  c: CanvasRenderingContext2D,
  t: Topic,
  q: Inquiry,
  p: Panel,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  c.save();
  c.translate(x, y);
  const { rect, text, line } = brush(c);
  const font = Math.min(w / 16, h / 10.3);
  const margin = w * 0.06;
  const { lock, source, entry } = p;
  const { changing } = axes(t, lock);
  const value = lock === 'second' ? q.value : q.second;
  const gold = 'rgb(172 70 20)';
  const limit = w - margin * 2;
  rect(margin, h * 0.065, limit, h * 0.15, 'rgb(222 242 235)', 8);
  text(
    '固定  ' + lockedLabel(t, lock, q[lock]),
    w / 2,
    h * 0.14,
    teal,
    font * 0.85,
    limit - 12,
  );
  text(
    changing[0],
    margin,
    h * 0.325,
    muted,
    font * 0.85,
    limit * 0.52,
    'left',
  );
  text(
    shown(value, changing[1]),
    w - margin,
    h * 0.325,
    ink,
    font,
    limit * 0.47,
    'right',
  );
  line(margin, h * 0.42, w - margin, h * 0.42, 'rgb(200 222 215)', 1.6);
  text(
    t.output + (t.unit ? ' / ' + t.unit : ''),
    margin,
    h * 0.517,
    muted,
    font * 0.85,
    limit,
    'left',
  );
  if (!entry) {
    text('？', w / 2, h * 0.69, teal, font * 2.2);
    text(
      '等待本组填写' + sourceNames[source] + '值',
      w / 2,
      h * 0.885,
      muted,
      font * 0.87,
      limit,
    );
  } else {
    text(
      '本组' + sourceNames[source],
      w * 0.265,
      h * 0.64,
      gold,
      font * 0.78,
      w * 0.425,
    );
    text('模型值', w * 0.735, h * 0.64, teal, font * 0.78, w * 0.425);
    text(
      reading(entry.input, ''),
      w * 0.265,
      h * 0.76,
      gold,
      font * 1.12,
      w * 0.425,
    );
    text(
      reading(entry.model, ''),
      w * 0.735,
      h * 0.76,
      teal,
      font * 1.12,
      w * 0.425,
    );
    text(
      '输入 − 模型  ' + difference(entry.input, entry.model, t.unit),
      w / 2,
      h * 0.903,
      ink,
      font * 0.78,
      limit,
    );
  }
  c.restore();
}
