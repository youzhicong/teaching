export const samples = ['salt', 'sol', 'mud'] as const;
export type Sample = (typeof samples)[number];
export const names = { salt: '食盐水', sol: '胶体', mud: '悬浊液' };
export const answers = {
  salt: '溶液',
  sol: '胶体',
  mud: '悬浊液',
  more: '证据不足',
};
export interface Shot {
  level: number;
  lit: boolean;
  screen: boolean;
}
export interface State extends Shot {
  sample: Sample;
  blind: number;
  progress: number;
  before: null | Shot;
  after: null | Shot;
}
export interface Entry extends State {
  group: string;
  answer: keyof typeof answers;
  reason: string;
}
export function fresh(sample: Sample, blind = 0): State {
  return {
    sample,
    blind,
    level: 50,
    lit: true,
    screen: false,
    progress: 0,
    before: null,
    after: null,
  };
}
export function title(s: State) {
  return s.blind ? '盲样 ' + String(s.blind).padStart(2, '0') : names[s.sample];
}
export function shot(s: Shot): Shot {
  return { lit: s.lit, screen: s.screen, level: s.level };
}
export function state(s: State): State {
  return {
    ...shot(s),
    sample: s.sample,
    blind: s.blind,
    progress: s.progress,
    before: s.before && shot(s.before),
    after: s.after && shot(s.after),
  };
}
export function capture(s: State): State {
  const next = state(s);
  if (s.progress === 0) {
    next.before = shot(s);
  } else if (s.progress === 100) {
    next.after = shot(s);
  }
  return next;
}
export function phase(n: number) {
  if (n === 0) {
    return '刚混匀';
  }
  return n === 100 ? '静置后' : '静置中 ' + n + '%';
}
export function setting(s: Shot) {
  return [
    s.screen ? '光屏' : '侧视',
    s.lit ? '光源开' : '光源关',
    '高度 ' + s.level,
  ].join(' · ');
}

// 杯底为 0，水平液面为 75。显示用相对刻度，静置进度不对应实际秒数。
export function scene(s: State) {
  const fraction = s.progress / 100;
  const immersed = s.level < 75;
  const sediment = s.sample === 'mud' ? fraction : 0;
  const surface = 75 - 64 * sediment;
  const active = s.lit && immersed;
  const path = active && s.sample === 'sol';
  const diffuse = active && s.sample === 'mud' && s.level < surface;
  const edge = s.lit && s.level === 75;
  let spot = 0;
  if (s.lit) {
    spot = 1;
    if (path) {
      spot = 0.76;
    }
    if (diffuse) {
      spot = 0.25;
    }
    if (edge) {
      spot = 0.48;
    }
  }
  return { path, diffuse, edge, spot, sediment, surface };
}
export function observation(s: State, n: 0 | 100) {
  const snap = n === 0 ? s.before : s.after;
  if (!snap) {
    return '未记录';
  }
  if (!snap.lit) {
    return '光源未开';
  }
  if (snap.screen) {
    return '只见光斑';
  }
  if (snap.level > 75) {
    return '光束高于液面';
  }
  if (snap.level === 75) {
    return '液面反光';
  }
  const v = scene({ ...s, ...snap, progress: n });
  if (v.path) {
    return '清晰光路';
  }
  if (v.diffuse) {
    return '浑浊，有散射';
  }
  return v.sediment ? '上清，有沉积' : '光路不明显';
}
export function evidence(s: State) {
  return '刚混匀 · ' + observation(s, 0) + '　静置后 · ' + observation(s, 100);
}
export function infer(s: State) {
  function retry(n: 0 | 100, label: string, feedback: string, level = 50) {
    return {
      answer: 'more' as const,
      label,
      feedback,
      patch: { level, lit: true, screen: false, progress: n },
    };
  }
  for (const n of [0, 100] as const) {
    const snap = n === 0 ? s.before : s.after;
    const other = n === 0 ? s.after : s.before;
    const h = other && other.level < 75 ? other.level : 50;
    if (!snap) {
      continue;
    }
    if (!snap.lit) {
      return retry(
        n,
        '开启光源复测',
        phase(n) + '没有开光源。没有照明，不能由光路不可见判断样品。',
        h,
      );
    }
    if (snap.screen) {
      return retry(
        n,
        '切回侧视复测',
        '光屏上的亮点只能说明有光透过。把视角切回杯子侧面，观察液体内部。',
        h,
      );
    }
    if (snap.level >= 75) {
      return retry(
        n,
        '对准液层复测',
        snap.level === 75
          ? '光束擦过液面，反光会干扰判断。把光源移到液层中部。'
          : '光束从液面上方通过，没照到液体。把光源下移后重新记录。',
        h,
      );
    }
  }
  if (!s.before) {
    return retry(
      0,
      '回到混匀时',
      '还缺刚混匀时的侧面记录。先看混匀时的光路和浑浊程度。',
      s.after?.level,
    );
  }
  if (!s.after) {
    return retry(
      100,
      '静置后再测',
      '单次观察不能确定分散系。悬浊液也能散射光，静置后再查光路与杯底。',
      s.before.level,
    );
  }
  if (s.before.level !== s.after.level) {
    return retry(
      100,
      '统一高度复测',
      '两次取样的高度不同。保持高度不变，再比较同一处的光路。',
      s.before.level,
    );
  }
  const end = scene({ ...s, ...s.after, progress: 100 });
  const start = scene({ ...s, ...s.before, progress: 0 });
  let answer: Sample = 'salt';
  let feedback =
    '两次侧视都没有明显光路，也没有沉降，符合本课的食盐水。看不见光路不等于水中没有粒子。';
  if (end.sediment && start.diffuse) {
    answer = 'mud';
    feedback =
      '起初浑浊且能散射光，静置后上层变清、杯底有沉积。仅凭有散射就选胶体会误判。';
  } else if (start.path && end.path) {
    answer = 'sol';
    feedback =
      '两次侧面都能看见清晰光路，观察期间没有明显沉降，符合本课的胶体。';
  }
  return { answer, feedback, label: '再抽一份盲样', patch: null };
}
export function evaluate(row: Entry) {
  const result = infer(row);
  return { ...result, correct: row.answer === result.answer };
}
