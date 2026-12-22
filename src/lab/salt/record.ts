import type { Batch, Reading } from './model';

import { actionText, grams, readBatch, salt } from './model';

export const saltColumns = [
  '用水 / 操作',
  '滤渣中的盐',
  '当前样品',
  '核对结果',
];
export function status(t: Reading) {
  if (t.stage === 'mix') {
    if (!t.water) {
      return '待加水';
    }
    if (t.dissolved < Math.min(t.capacity, salt)) {
      return '还在溶解';
    }
    return t.solid ? '饱和 · 杯底有盐' : '食盐已溶完';
  }
  if (t.stage === 'filter') {
    return t.torn ? '滤液浑浊' : '滤液澄清';
  }
  if (t.done) {
    return t.dirt ? '干样混有泥沙' : '干样已分离';
  }
  return t.solid ? '固液共存' : '仍有水分';
}
export function analysis(t: Reading) {
  if (t.stage === 'mix') {
    if (!t.water) {
      return '输入水量再加水。试试两组分别用 15 g 和 25 g 水，哪组的滤渣里还会有盐？';
    }
    if (t.dissolved < Math.min(t.capacity, salt)) {
      return '拖动玻璃棒或静置至平衡。现在就过滤，未溶的盐可能和泥沙一起留在滤纸上。';
    }
    return t.solid
      ? '溶液已经饱和。要让更多盐溶解，可以再加水，继续搅拌无法提高溶解上限。'
      : '盐都在溶液中，泥沙仍在杯底。若跳过过滤，泥沙会去哪里？';
  }
  if (t.stage === 'filter') {
    if (t.torn) {
      return '模拟破口使约一半未溶固体漏过。可以更换滤纸再过滤，也可以保留错误继续观察。';
    }
    if (t.lost) {
      return '滤渣里还有食盐。用少量水洗涤并合并滤液可以收回一些盐，也会增加待蒸发的水量。';
    }
    return '滤液澄清，溶解的盐仍在水中。移入蒸发皿，观察水量减少时晶体的变化。';
  }
  if (!t.done) {
    if (t.dirt) {
      return '泥沙进入了蒸发皿。除去水分后，留下的固体能全算作食盐吗？';
    }
    return t.solid
      ? '皿中有晶体，也有盐水。天平还计入了水的质量。'
      : '水中仍能容纳这些盐。继续蒸发，看看什么时候开始有固体留下。';
  }
  const notes = [];
  if (t.dirt) {
    notes.push('干样含 ' + grams(t.dirt) + ' 泥沙，称量值偏大。');
  }
  if (t.lost) {
    notes.push(grams(t.lost) + ' 盐留在了滤渣里。');
  }
  return (
    notes.join('') ||
    '本模型中只有泥沙这一种杂质，忽略转移损耗。真实粗盐中的可溶性杂质也可能留下来。'
  );
}
export function checkAnswer(batch: Batch) {
  const t = readBatch(batch);
  if (batch.answer === undefined || !t.done) {
    return '';
  }
  const delta = Math.round(batch.answer * 100) - t.load;
  let note = '正确';
  if (delta) {
    note = (delta > 0 ? '偏高 ' : '偏低 ') + grams(Math.abs(delta));
  }
  const lines = ['作答 ' + batch.answer.toFixed(2) + ' g · ' + note];
  const rates = [
    ['回收率', batch.recovery, t.recovery],
    ['纯度', batch.purity, t.purity],
  ] as const;
  for (const [label, value, expected] of rates) {
    if (value !== undefined) {
      const submitted = value.toFixed(1) + '%';
      lines.push(
        label + submitted + (submitted === expected ? ' 正确' : ' 需复核'),
      );
    }
  }
  return lines.join('，');
}
export function rateHint(batch: Batch, t: Reading) {
  const recovery = batch.recovery?.toFixed(1);
  const purity = batch.purity?.toFixed(1);
  if (
    t.recovery !== t.purity &&
    recovery + '%' === t.purity &&
    purity + '%' === t.recovery
  ) {
    return '两个分母用反了。回收率用原有的 9 g 食盐作分母，纯度用干样总质量作分母。';
  }
  if (recovery && recovery + '%' !== t.recovery) {
    return '回收率要用收回的盐除以原有的 9 g 食盐。';
  }
  if (purity && purity + '%' !== t.purity) {
    return '纯度要用收回的盐除以干样总质量，分母要算上混入的泥沙。';
  }
  return '';
}
export function saltData(batch: Batch) {
  const t = readBatch(batch);
  let method = '溶解中';
  if (t.trapped) {
    method = t.torn ? '破损滤纸' : '完整过滤';
  } else if (t.stage === 'dish') {
    method = '跳过过滤';
  }
  return [
    (t.water + t.vapor) / 100 + ' g · ' + method,
    grams(t.lost),
    status(t) + ' · ' + grams(t.wet),
    t.done
      ? '回收率 ' + t.recovery + ' · 纯度 ' + t.purity
      : '已溶 ' + grams(t.dissolved) + ' · 盐水 ' + t.concentration,
  ];
}
export function saltDetails(batch: Batch) {
  const t = readBatch(batch);
  return [
    batch.steps.slice(0, batch.cursor).map(actionText).join(' → '),
    '盐 ' +
      grams(t.load) +
      ' · 泥沙 ' +
      grams(t.dirt) +
      ' · 水 ' +
      grams(t.water),
    checkAnswer(batch),
    rateHint(batch, t),
    analysis(t),
  ]
    .filter(Boolean)
    .join('。');
}
