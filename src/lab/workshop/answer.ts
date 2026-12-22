// 只接受明确的边数或刻度，避免从含多个数字的推理过程里误取答案。
export function readPrediction(value: string, geometry: boolean) {
  const text = value
    .normalize('NFKC')
    .replaceAll(/\s/g, '')
    .replace(/[。！!，,]$/, '');
  if (
    geometry &&
    ['平行四边形', '梯形', '正方形', '矩形', '菱形', '长方形'].includes(text)
  ) {
    return 4;
  }
  const pattern = geometry
    ? /^(?:正|等边)?([0-9一二两三四五六七八九])(?:条边?|边形|角形|边)?$/
    : /^第?([0-9一二两三四五六七八九])(?:格|个?刻度)?$/;
  const match = pattern.exec(text)?.[1];
  if (!match) {
    return;
  }
  if (geometry && text.endsWith('角形') && !['3', '三'].includes(match)) {
    return;
  }
  const chinese = '零一二三四五六七八九'.indexOf(match.replace('两', '二'));
  const n = chinese < 0 ? Number(match) : chinese;
  if (n >= (geometry ? 3 : 1) && n <= 6) {
    return n;
  }
}

// 自由发言只有在首句给出明确的单个答案时才能带入实验。
export function firstGuess(value: string, geometry: boolean) {
  const [first] = value.trim().split(/[，,。！!；;\n]/);
  const answer = first
    ?.replace(/^(?:我猜|我认为|我觉得|答案是)?(?:是|有)?/, '')
    .trim();
  return answer && readPrediction(answer, geometry) ? answer : '';
}
