import type { Mission } from './missions';

import { supplies } from './kits';
import { electricity, missions, preset } from './missions';
import { restoreProgress } from './task';

export interface Rotation {
  stops: Mission[];
  groups: number;
  minutes: number;
}
export interface RotationRoute {
  plan: Rotation;
  editing: boolean;
  team?: number;
  round?: number;
}

export const maxStops = 6;
export const maxTeams = 24;
export const maxMinutes = 45;
export function defaultRotation(): Rotation {
  return { stops: [...electricity], groups: 6, minutes: 8 };
}
export function rotationHash(plan: Rotation, team?: number, round?: number) {
  const path = [
    '#diy/rotation',
    plan.groups,
    plan.minutes,
    plan.stops.map((m) => m.slug).join(','),
  ];
  if (team) {
    path.push(team);
    if (round) {
      path.push(round);
    }
  }
  return path.join('/');
}

// 只接受预设任务的短名称。链接不含作答、教师库存和计时状态。
export function readRotation(route: string): RotationRoute | undefined {
  if (route === 'diy/rotation') {
    return { plan: defaultRotation(), editing: true };
  }
  if (!route.startsWith('diy/rotation/') || route.length > 180) {
    return;
  }
  const [, , groups, minutes, order = '', who, step] = route.split('/');
  const stops: Mission[] = [];
  for (const slug of order.split(',')) {
    const m = missions.find((item) => item.slug === slug);
    if (!m || stops.includes(m)) {
      return;
    }
    stops.push(m);
  }
  const plan = { stops, groups: Number(groups), minutes: Number(minutes) };
  const valid = (value: number, max: number) =>
    Number.isInteger(value) && value >= 1 && value <= max;
  if (
    stops.length < 2 ||
    stops.length > maxStops ||
    !valid(plan.groups, maxTeams) ||
    !valid(plan.minutes, maxMinutes)
  ) {
    return;
  }
  const editing = who === 'edit';
  const team = who && !editing ? Number(who) : undefined;
  const round = step ? Number(step) : undefined;
  if (
    (team !== undefined && !valid(team, plan.groups)) ||
    (round !== undefined && !valid(round, stops.length))
  ) {
    return;
  }
  const expected = rotationHash(plan, team, round) + (editing ? '/edit' : '');
  if (expected === '#' + route) {
    return { plan, editing, team, round };
  }
}

// 组号、轮次均从 1 开始。每轮向后移动一站，最后一站接回第一站。
export function stopIndex(plan: Rotation, team: number, round: number) {
  return (team + round - 2) % plan.stops.length;
}
export function itinerary(plan: Rotation, team: number) {
  const scope = rotationHash(plan, team);
  return plan.stops.map((_, i) => {
    const round = i + 1;
    const index = stopIndex(plan, team, round);
    const mission = plan.stops[index];
    if (!mission) {
      throw new Error('轮换站点不存在');
    }
    const task = preset(mission);
    const saved = restoreProgress(task, scope);
    const count = saved?.results.filter(Boolean).length ?? 0;
    return {
      round,
      index,
      mission,
      task,
      scope,
      hash: rotationHash(plan, team, round),
      count,
      progress: saved,
    };
  });
}
export function assignments(plan: Rotation, round: number) {
  const teams = Array.from({ length: plan.groups }, (_, i) => i + 1);
  return plan.stops.map((mission, index) => ({
    mission,
    index,
    teams: teams.filter((n) => stopIndex(plan, n, round) === index),
  }));
}

// 各站固定摆放，分别按最忙一轮的组数备齐。不同站点之间不临时搬运器材。
export function stationStock(plan: Rotation) {
  const sets = Math.ceil(plan.groups / plan.stops.length);
  const counts = new Map<string, number[]>();
  for (const [i, mission] of plan.stops.entries()) {
    for (const { name, count } of supplies(mission.scene)) {
      const row = counts.get(name) ?? plan.stops.map(() => 0);
      row[i] = (row[i] ?? 0) + count * sets;
      counts.set(name, row);
    }
  }
  return [...counts].map(([name, perStop]) => ({
    name,
    perStop,
    total: perStop.reduce((a, b) => a + b, 0),
  }));
}
export function shortage(total: number, stock?: string) {
  const text = stock?.trim();
  if (!text || !/^\d{1,4}$/.test(text)) {
    return;
  }
  return Math.max(0, total - Number(text));
}
