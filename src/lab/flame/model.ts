export const samples = ['na', 'k', 'mix', 'cu'] as const;
export type Sample = (typeof samples)[number];
export const answers = {
  na: '钠盐',
  k: '钾盐',
  mix: '钠钾混样',
  cu: '铜盐',
  unsure: '证据不足',
};
export type Answer = keyof typeof answers;

export interface Setup {
  sample: Sample;
  blind: number;
  dirty: boolean;
  blank: boolean;
  loaded: boolean;
  inserted: boolean;
  glass: number;
  directSeen: boolean;
  filterSeen: boolean;
}
export interface Entry extends Setup {
  group: string;
  answer: Answer;
  reason: string;
}

// 明样预置已通过空白检验的对照。盲样和更换铂丝后，交给学生自行检验。
export function initial(sample: Sample, blind = 0): Setup {
  return {
    sample,
    blind,
    dirty: false,
    blank: !blind,
    loaded: !blind,
    inserted: !blind,
    glass: 0,
    directSeen: false,
    filterSeen: false,
  };
}
// 两瓶直视时都呈黄色，随机交换编号，只有补做滤光观察才能区分。
export function challenge(first: number): [Setup, Setup] {
  const flip = Math.random() < 0.5;
  return [
    initial(flip ? 'na' : 'mix', first),
    initial(flip ? 'mix' : 'na', first + 1),
  ];
}
export function setup(s: Setup): Setup {
  const {
    sample,
    blind,
    dirty,
    blank,
    loaded,
    inserted,
    glass,
    directSeen,
    filterSeen,
  } = s;
  return {
    sample,
    blind,
    dirty,
    blank,
    loaded,
    inserted,
    glass,
    directSeen,
    filterSeen,
  };
}
export function isSetup(row: unknown): row is Setup {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const s = row as Setup;
  return (
    samples.includes(s.sample) &&
    Number.isSafeInteger(s.blind) &&
    s.blind >= 0 &&
    Number.isInteger(s.glass) &&
    s.glass >= 0 &&
    s.glass <= 100 &&
    [s.dirty, s.blank, s.loaded, s.inserted, s.directSeen, s.filterSeen].every(
      (v) => typeof v === 'boolean',
    ) &&
    (s.loaded || (!s.directSeen && !s.filterSeen))
  );
}
export function title(s: Setup) {
  return s.blind
    ? '盲样 ' + String(s.blind).padStart(2, '0')
    : answers[s.sample];
}

// 焰色是定性示意。强钠光可掩盖钾的浅紫色，钴玻璃用于减弱黄光、辅助观察钾。
// 铜盐只使用直视线索。受污染的铂丝一律要求重做，不从混合颜色反推成分。
const directNames = {
  blue: '无特征色',
  yellow: '亮黄色',
  violet: '浅紫色',
  green: '蓝绿色',
};
const filteredNames = {
  dim: '未见紫色',
  violet: '可见紫色',
  other: '不作判读',
};
type Direct = keyof typeof directNames;
type Filter = keyof typeof filteredNames;
export function view(s: Setup): { direct: Direct; filtered: Filter } {
  const loaded = s.inserted && s.loaded;
  const sodium =
    s.inserted && (s.dirty || (loaded && ['mix', 'na'].includes(s.sample)));
  const potassium = loaded && ['k', 'mix'].includes(s.sample);
  if (loaded && s.sample === 'cu') {
    return { direct: sodium ? 'yellow' : 'green', filtered: 'other' };
  }
  if (sodium) {
    return { direct: 'yellow', filtered: potassium ? 'violet' : 'dim' };
  }
  if (potassium) {
    return { direct: 'violet', filtered: 'violet' };
  }
  return { direct: 'blue', filtered: 'dim' };
}
export function blankText(s: Setup) {
  if (!s.blank) {
    return '未检验';
  }
  return s.dirty ? '亮黄色，异常' : '无特征色';
}
export function observations(s: Setup) {
  const colors = view({ ...s, inserted: true });
  return {
    blank: blankText(s),
    direct: s.directSeen ? directNames[colors.direct] : '未记录',
    filter: s.filterSeen ? filteredNames[colors.filtered] : '未记录',
  };
}
export function evidence(s: Setup) {
  const o = observations(s);
  return '空白 ' + o.blank + ' · 直视 ' + o.direct + ' · 滤光 ' + o.filter;
}

export type Action = 'blank' | 'clean' | 'dirty' | 'load' | 'note' | 'toggle';
export function canNote(s: Setup) {
  return s.loaded && s.inserted && [0, 100].includes(s.glass);
}
export function act(s: Setup, action: Action): Setup {
  const next = setup(s);
  switch (action) {
    case 'blank':
      return {
        ...next,
        blank: true,
        loaded: false,
        inserted: true,
        glass: 0,
        directSeen: false,
        filterSeen: false,
      };
    case 'clean':
    case 'dirty':
      return {
        ...initial(s.sample, s.blind),
        dirty: action === 'dirty',
        blank: false,
        loaded: false,
        inserted: false,
      };
    case 'load':
      return {
        ...next,
        loaded: true,
        inserted: true,
        glass: 0,
        directSeen: false,
        filterSeen: false,
      };
    case 'note':
      if (canNote(s)) {
        if (s.glass === 0) {
          next.directSeen = true;
        } else {
          next.filterSeen = true;
        }
      }
      return next;
    case 'toggle':
      return { ...next, inserted: !s.inserted };
  }
}

// 只用学生记下的证据评分，隐藏样品标签和当前观察窗都不能替代记录。
export function infer(s: Setup): { answer: Answer; feedback: string } {
  if (!s.blank) {
    return {
      answer: 'unsure',
      feedback: '还没检验空白。铂丝也可能带来颜色，先用未蘸样的铂丝检查。',
    };
  }
  if (s.dirty) {
    return {
      answer: 'unsure',
      feedback:
        '空白也有黄焰，铂丝上残留的钠会干扰判断。换洁净丝验空白，再蘸同一份样品。',
    };
  }
  if (!s.directSeen) {
    if (s.filterSeen && view({ ...s, inserted: true }).filtered === 'violet') {
      return {
        answer: 'unsure',
        feedback:
          '滤光后能见紫色，但钾盐和钠钾混样都可能如此。移开玻璃，补记直视颜色。',
      };
    }
    return {
      answer: 'unsure',
      feedback: '缺少直视记录。蘸样入焰，完全移开钴玻璃，记下直视现象。',
    };
  }
  const v = view({ ...s, inserted: true });
  if (v.direct === 'green') {
    return {
      answer: 'cu',
      feedback: '四种候选中，直视蓝绿色对应铜盐。钴玻璃不用于确认铜。',
    };
  }
  if (v.direct === 'violet') {
    return {
      answer: 'k',
      feedback: '在这四种指定样品中，直视呈浅紫色的是钾盐。可加钴玻璃对照。',
    };
  }
  if (!s.filterSeen) {
    return {
      answer: 'unsure',
      feedback:
        '黄焰说明有钠的线索，强黄光可能掩盖钾。用钴玻璃复测并记录，不能直接排除钾。',
    };
  }
  if (v.filtered === 'violet') {
    return {
      answer: 'mix',
      feedback:
        '直视亮黄色，滤光后出现紫色。钴玻璃减弱钠的黄光，显出钾的特征色，两条证据指向钠钾混样。',
    };
  }
  return {
    answer: 'na',
    feedback:
      '直视亮黄色，滤光后未见紫色。在这四种模拟样品中符合钠盐，实际检测还受灵敏度影响。',
  };
}
export function evaluate(row: Entry) {
  const result = infer(row);
  return { ...result, correct: row.answer === result.answer };
}
