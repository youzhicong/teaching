export interface Group {
  slot: number;
  group: string;
}
interface Ballot extends Group {
  pick: number;
  reason: string;
}
export interface Round {
  phase: 'again' | 'discussion' | 'first' | 'revealed';
  first: Ballot[];
  again: Ballot[];
}
export interface PracticeState {
  index: number;
  rounds: Round[];
  book: string;
}
export function newRound(): Round {
  return { phase: 'first', first: [], again: [] };
}
function validPick(n: number) {
  return Number.isInteger(n) && n >= 0 && n < 3;
}
function validBallots(rows: Ballot[]) {
  return (
    Array.isArray(rows) &&
    rows.length <= 13 &&
    rows.every(
      (r, i) =>
        r &&
        Number.isInteger(r.slot) &&
        r.slot >= 0 &&
        r.slot < 13 &&
        typeof r.group === 'string' &&
        typeof r.reason === 'string' &&
        validPick(r.pick) &&
        rows.findIndex((v) => v.slot === r.slot) === i,
    )
  );
}
function validRound(r: Round) {
  return (
    r &&
    validBallots(r.first) &&
    validBallots(r.again) &&
    ['again', 'discussion', 'first', 'revealed'].includes(r.phase) &&
    (['first', 'revealed'].includes(r.phase) || r.first.length > 0) &&
    (!r.again.length || ['again', 'revealed'].includes(r.phase)) &&
    r.again.every((a) => r.first.some((b) => a.slot === b.slot))
  );
}
export function restore(raw: null | string, size: number): PracticeState {
  if (raw) {
    try {
      const state: PracticeState = JSON.parse(raw);
      if (
        state &&
        Number.isInteger(state.index) &&
        state.index >= 0 &&
        state.index < size &&
        typeof state.book === 'string' &&
        Array.isArray(state.rounds) &&
        state.rounds.length === size &&
        state.rounds.every(validRound)
      ) {
        return state;
      }
    } catch {
      // 忽略未完整写入的记录。
    }
  }
  return { index: 0, book: '', rounds: Array.from({ length: size }, newRound) };
}
export function cast(r: Round, who: Group, pick: number, reason: string) {
  if (!validPick(pick) || !['again', 'first'].includes(r.phase)) {
    return false;
  }
  const prior = r.first.find((v) => v.slot === who.slot);
  if (r.phase === 'again' && !prior) {
    return false;
  }
  const rows = r.phase === 'again' ? r.again : r.first;
  const vote = {
    slot: who.slot,
    group: prior?.group ?? who.group,
    pick,
    reason: reason.trim().slice(0, 120),
  };
  const i = rows.findIndex((v) => v.slot === who.slot);
  if (i === -1) {
    rows.push(vote);
  } else {
    rows.splice(i, 1, vote);
  }
  return true;
}
// 两轮只比较同一批组，不把缺席当作答错。
export function pairedVotes(r: Round) {
  return r.first.flatMap((first) => {
    const again = r.again.find((v) => v.slot === first.slot);
    return again ? [{ first, again, changed: first.pick !== again.pick }] : [];
  });
}
export function summary(r: Round, correct: number) {
  const pairs = pairedVotes(r);
  if (!pairs.length) {
    if (!r.first.length) {
      return '尚无小组提交';
    }
    return (
      '首答 ' +
      r.first.length +
      ' 组，答对 ' +
      r.first.filter((v) => v.pick === correct).length +
      ' 组'
    );
  }
  const before = pairs.filter((v) => v.first.pick === correct).length;
  const after = pairs.filter((v) => v.again.pick === correct).length;
  return (
    '两轮都答了的 ' +
    pairs.length +
    ' 组中，' +
    pairs.filter((v) => v.changed).length +
    ' 组改选，答对 ' +
    before +
    ' → ' +
    after +
    ' 组'
  );
}
