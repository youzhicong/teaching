import { bandOf } from './model';

// 课堂比色卡按整数分档，只示意颜色区间。
export const palette = [
  'rgb(132,24,51)',
  'rgb(185,33,45)',
  'rgb(227,62,41)',
  'rgb(245,116,28)',
  'rgb(250,171,28)',
  'rgb(241,213,35)',
  'rgb(167,196,36)',
  'rgb(47,167,80)',
  'rgb(16,166,149)',
  'rgb(22,153,201)',
  'rgb(33,100,201)',
  'rgb(59,70,174)',
  'rgb(103,57,166)',
  'rgb(129,41,144)',
  'rgb(87,25,110)',
];
export const colorNames = [
  '深红',
  '红',
  '橙红',
  '橙',
  '金黄',
  '黄',
  '黄绿',
  '绿',
  '青绿',
  '青蓝',
  '蓝',
  '靛蓝',
  '蓝紫',
  '紫',
  '深紫',
];
export function paperColor(ph: number) {
  return palette[bandOf(ph)] ?? 'transparent';
}
export function litmus(ph: number) {
  if (ph <= 4.5) {
    return { name: '红色', color: 'rgb(200,39,72)' };
  }
  if (ph < 6.5) {
    return { name: '红紫', color: 'rgb(176,58,128)' };
  }
  if (ph >= 8.3) {
    return { name: '蓝色', color: 'rgb(36,89,185)' };
  }
  return { name: '紫色', color: 'rgb(138,72,173)' };
}
export function phenol(ph: number) {
  if (ph <= 8.2) {
    return { name: '无色', color: 'rgb(224,239,241)' };
  }
  return ph < 10
    ? { name: '浅粉', color: 'rgb(245,147,190)' }
    : { name: '粉红', color: 'rgb(229,51,138)' };
}
