import { topics } from '../course/catalog';

// 和原课例使用同一条强酸强碱滴定曲线，只向计算传入真正进入锥形瓶的碱液体积。
export function solutionAt(actual: number, acid: number) {
  const topic = topics.titration;
  if (!topic) {
    throw new Error('缺少强酸强碱滴定模型');
  }
  const ph = topic.read(actual, acid);
  const tint = Math.min(1, Math.max(0, (ph - 8.2) / 1.8));
  return { actual, ph, tint };
}
