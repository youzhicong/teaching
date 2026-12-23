// 内部用 0.01 cm 为单位计算，保留估读位。样条表面高出刻线平面 2 mm。
export const size = 1200;
export const lengths = [634, 480, 725, 543];
export const samples = ['甲', '乙', '丙', '丁'];
export const views = ['眼在左侧', '正视', '眼在右侧'];
export interface Setup {
  sample: number;
  start: number;
  worn: boolean;
  left: number;
  right: number;
}
export interface Answer {
  begin: string;
  end: string;
  length: string;
}
export interface RecordRow extends Answer, Setup {
  group: string;
  reason: string;
}
export const fields = ['begin', 'end', 'length'] as const;
export function fresh(): Setup {
  return { sample: 0, start: 100, worn: false, left: 0, right: 0 };
}
export function blank(): Answer {
  return { begin: '', end: '', length: '' };
}
export function cm(n: number) {
  return (n / 100).toFixed(2);
}
export function width(s: Setup) {
  return lengths[s.sample] ?? 0;
}
export function limit(s: Setup, n: number) {
  return Math.max(0, Math.min(size - width(s), Math.round(n)));
}
export function clearMark(s: Setup, x: number) {
  return x <= size && x >= (s.worn ? 100 : 0);
}
// 观察者在左侧时，视线从样条端点向右下延伸，尺面交点右移。
export function offset(eye: number) {
  return -eye * 12;
}
export function measure(s: Setup) {
  const start = s.start + offset(s.left);
  const end = s.start + width(s) + offset(s.right);
  const missing = !clearMark(s, start) || !clearMark(s, end);
  return {
    start,
    end,
    missing,
    distance: end - start,
    bias: offset(s.right) - offset(s.left),
  };
}
export function valid(value: string) {
  return /^\d{1,2}(?:\.\d{1,3})?$/.test(value.trim());
}
function value(text: string) {
  return Math.round(Number(text) * 100);
}
export function diagnose(s: Setup, a: Answer) {
  const r = measure(s);
  const fail = (title: string, hint: string) => ({ pass: false, title, hint });
  if (r.missing) {
    if (r.start >= 0 && r.end <= size) {
      return fail(
        '起点刻线已磨损',
        '把样条移到清晰的 1 cm 或 2 cm 处，再读两端并相减。不能用尺边代替零刻线。',
      );
    }
    return fail(
      '投影超出量程',
      '先从正上方观察，或把样条移到两端刻度都看得见的位置。',
    );
  }
  if (s.left || s.right) {
    const how = r.bias > 0 ? '偏大' : '偏小';
    const message = r.bias
      ? '视差使长度' + how + ' ' + cm(Math.abs(r.bias)) + ' cm。'
      : '两端偏移量相等，长度碰巧不变，但两次读数都有视差。';
    return fail('视线没有对正', message + '把两端视线都调到正视，再读一次。');
  }
  if (!fields.every((k) => valid(a[k]))) {
    return fail('还没读完', '请用厘米填入起点、终点和计算出的长度。');
  }
  const start = value(a.begin);
  const end = value(a.end);
  const length = value(a.length);
  if (end < start) {
    return fail(
      '起点与终点写反了',
      '观察左端和右端各对应哪条刻线，再用右端读数减左端读数。',
    );
  }
  if (
    length === end &&
    start > 0 &&
    Math.abs(start - s.start) <= 1 &&
    s.start > 0
  ) {
    return fail(
      '把终点当成了长度',
      '右端读数包含起点前的空段。若抄下终点，会多计 ' +
        cm(s.start) +
        ' cm，试着扣掉这段。',
    );
  }
  if (Math.abs(start - s.start) > 1 || Math.abs(end - r.end) > 1) {
    const side = Math.abs(start - s.start) > 1 ? '左' : '右';
    return fail(
      side + '端读数需要再看',
      '在' +
        side +
        '端放大窗里先找相邻的两条毫米刻线，再估读小格的十分之几。每小格为 0.1 cm。',
    );
  }
  if (!fields.every((k) => /^\d{1,2}\.\d{2}$/.test(a[k].trim()))) {
    return fail(
      '保留到估读位',
      '分度值是 1 mm。按本课要求用厘米写到小数点后两位，即使最后一位是 0 也要保留。',
    );
  }
  if (length !== end - start) {
    return fail(
      '两端读数与差值不符',
      '请用自己记录的终点 ' +
        a.end +
        ' 减起点 ' +
        a.begin +
        '，在同一单位下相减。',
    );
  }
  return {
    pass: true,
    title: '读数和计算一致',
    hint:
      a.end +
      ' − ' +
      a.begin +
      ' = ' +
      a.length +
      ' cm。模型长度 ' +
      cm(width(s)) +
      ' cm。换个起点再测，比较差值。',
  };
}
export function restore(text: null | string): RecordRow[] {
  try {
    const rows: RecordRow[] = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows.filter(
        (r) =>
          r &&
          Number.isInteger(r.sample) &&
          width(r) > 0 &&
          Number.isInteger(r.start) &&
          limit(r, r.start) === r.start &&
          [-1, 0, 1].includes(r.left) &&
          [-1, 0, 1].includes(r.right) &&
          typeof r.worn === 'boolean' &&
          typeof r.reason === 'string' &&
          typeof r.group === 'string' &&
          fields.every(
            (k) => typeof r[k] === 'string' && (valid(r[k]) || r[k] === ''),
          ) &&
          (measure(r).missing || fields.every((k) => valid(r[k]))),
      );
    }
  } catch {
    // 旧记录不可读时，仍可开始新实验。
  }
  return [];
}
