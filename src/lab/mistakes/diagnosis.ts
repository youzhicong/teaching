import type { Mistake, Settings } from './case';
import type { Task } from './tasks';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { readingAt } from './case';

export const focalLength = 10;
export function optics([u, screen]: Settings) {
  const image = u > focalLength ? (u * focalLength) / (u - focalLength) : null;
  const offset = image === null ? null : screen - image;
  // 光屏按半厘米移动，接受距理想像面最近的半格以内。
  const focused = offset !== null && Math.abs(offset) <= 0.250001;
  return { image, offset, focused };
}
export function solution([reading, bubble]: Settings) {
  // 气泡在最初几滴时消失。读数差中有 0.30 mL 用于填充管尖，在图中单独列出。
  const actual = Number((reading - 0.3 * bubble).toFixed(2));
  const titration = topics.titration;
  if (!titration) {
    throw new Error('缺少强酸强碱滴定模型');
  }
  const ph = titration.read(actual, 20);
  const tint = Math.min(1, Math.max(0, (ph - 8.2) / 1.8));
  return { actual, ph, tint };
}
export function meterType(ex: Mistake) {
  return ex.illustration === 'break' || ex.scene === 'voltmeter' ? 'V' : 'A';
}
export function circuit(ex: Mistake, [a, b, c]: Settings) {
  if (ex.illustration === 'parallel') {
    return { first: !!(a && b), second: !!(a && c) };
  }
  const both = !!(a && b && c);
  return { first: both, second: both };
}
export function settingsText(task: Task, values: Settings) {
  return task.fields
    .map(({ axis, choices }, i) => {
      const value = values[i] ?? 0;
      return axis[0] + ' ' + (choices?.[value] ?? shown(value, axis[1]));
    })
    .join(' · ');
}
export function diagnose(ex: Mistake, task: Task, values: Settings) {
  const [a, b, c] = values;
  function result(
    pass: boolean,
    reference: string,
    observation: string,
    reason: string,
    fix: string,
  ) {
    return { pass, reference, observation, reason, fix };
  }
  switch (task.kind) {
    case 'bench':
      return result(
        !a,
        ex.correct,
        a ? ex.observed : ex.correct,
        ex.why,
        ex.fix,
      );
    case 'circuit': {
      const { first, second } = circuit(ex, values);
      const pass = first && second;
      const missing = [!a && '总开关', !b && '接点甲', !c && '接点乙']
        .filter(Boolean)
        .join('、');
      let observation = '两灯都灭';
      if (pass) {
        observation = '两灯均亮';
      } else if (first || second) {
        observation = first ? '甲亮、乙灭' : '甲灭、乙亮';
      }
      const why =
        ex.illustration === 'parallel'
          ? '并联的两个支路可独立导通。'
          : '串联回路中任一断点都会使两灯熄灭。';
      return result(
        pass,
        '两灯均亮',
        observation,
        why,
        pass
          ? '分别改变两个接点，比较灯的状态。'
          : '在虚拟图中检查' + missing + '。',
      );
    }
    case 'filter': {
      const tear = !!a;
      const overflow = b > 7;
      let reason = '滤纸完整，液面低于纸边，泥沙被截留。';
      let fix = '保持液面低于纸边，另取清洁接收杯复测。';
      if (tear && overflow) {
        reason = '破口与纸边各有一条绕过滤纸的通路。';
        fix = '更换滤纸并降低液面，两处都需要检查。';
      } else if (tear) {
        reason = '泥沙穿过了滤纸上的破口。';
        fix = '更换完整滤纸，换杯重新过滤。';
      } else if (overflow) {
        reason = '浑浊液从纸边上方绕流，进入了接收杯。';
        fix = '降低漏斗液面，换杯重新过滤。';
      }
      return result(
        !tear && !overflow,
        '滤液澄清',
        tear || overflow ? '滤液浑浊' : '滤液澄清',
        reason,
        fix,
      );
    }
    case 'lens': {
      const { image, offset, focused } = optics(values);
      const reference = '光屏接到清晰倒像';
      if (image === null) {
        const atFocus = a === focalLength;
        return result(
          false,
          reference,
          atFocus ? '出射光平行' : '出射光发散',
          atFocus
            ? '物体在焦点上，出射光无法在有限距离会聚。'
            : '物体在焦点以内，光屏接不到虚像。',
          '先增大物距，再移动光屏。',
        );
      }
      const far = image > 40.25;
      let observation = '像面在屏后';
      if (focused) {
        observation = '屏上倒像清晰';
      } else if (far) {
        observation = '像面在导轨范围外';
      } else if (offset !== null && offset > 0) {
        observation = '像面在屏前';
      }
      let fix = '将光屏移到距透镜约 ' + image.toFixed(1) + ' cm 处。';
      if (far) {
        fix = '先增大物距，让像面落到导轨范围内。';
      }
      return result(
        focused,
        reference,
        observation,
        '焦距 10 cm，按薄透镜公式算得像距约 ' + image.toFixed(2) + ' cm。',
        fix,
      );
    }
    case 'meniscus': {
      const shownValue = 30 + a * 0.2;
      const observation = '视线交点 ' + shownValue.toFixed(1) + ' mL';
      const pass = !a && b === 30;
      const reason = a
        ? '视线有倾斜，读数' + (a > 0 ? '偏高。' : '偏低。')
        : '视线已水平，检查抄录值是否与最低点刻度一致。';
      return result(
        pass,
        '平视并记录 30.0 mL',
        observation,
        reason,
        '让眼睛与凹液面最低点等高，再抄录示数。',
      );
    }
    case 'meter': {
      const voltage = meterType(ex) === 'V';
      const goal = '灯亮，指针正常偏转';
      if (!c) {
        return result(
          false,
          goal,
          '回路断开',
          '虚拟开关处于断开状态。',
          '在模型中核对仪表位置和极性，再验证。',
        );
      }
      if (voltage && !a) {
        return result(
          false,
          goal,
          '灯几乎不亮',
          '电压表内阻大，串联使回路电流很小。',
          '在断电示意图中把电压表放在灯的两端。',
        );
      }
      if (!voltage && a) {
        return result(
          false,
          goal,
          '模拟保护断开',
          '电流表跨接电源，模型触发短路保护。真实设备未必有此保护。',
          '仅在虚拟图中把电流表移到串联位置。',
        );
      }
      if (b) {
        return result(
          false,
          goal,
          '灯亮，指针反偏',
          '电流从仪表负端流入。',
          '在断电示意图中复核电表端子。',
        );
      }
      return result(
        true,
        goal,
        goal,
        voltage ? '电压表并联在被测元件两端。' : '电流表串在被测回路里。',
        '复核电流方向与表的极性。',
      );
    }
    case 'quantity': {
      const change = ex.change;
      if (!change) {
        throw new Error('缺少排错课例的计算模型');
      }
      const axis = change.topic[change.axis];
      const pass = Math.abs(a - axis[4]) < 1e-7;
      const ref = shown(axis[4], axis[1]);
      let reason = change.topic.principle;
      if (!pass) {
        reason =
          '当前' +
          axis[0] +
          '比基准' +
          (a > axis[4] ? '大' : '小') +
          '，请同时核对条件和结果。';
      }
      return result(
        pass,
        ex.correct,
        readingAt(change, a).result,
        reason,
        '把' + axis[0] + '调回 ' + ref + '，其他条件保持不变。',
      );
    }
    case 'titration': {
      const { actual, ph } = solution(values);
      const observation =
        '入瓶 ' + actual.toFixed(2) + ' mL · pH ' + ph.toFixed(2);
      const reference = '读数差与入瓶量均为 20.00 mL';
      if (b) {
        return result(
          false,
          reference,
          observation,
          '气泡消失时，0.30 mL 碱液填入管尖，读数差偏大。',
          '请点「排气后复测」，用新样品核对体积。',
        );
      }
      if (actual > 20) {
        return result(
          false,
          reference,
          observation,
          '碱液已经过量，瓶内呈碱性。',
          '请用新样复测，比较最后一小步前后的 pH。',
        );
      }
      if (actual < 20) {
        return result(
          false,
          reference,
          observation,
          '酸仍有剩余。酚酞无色并不代表恰好中和。',
          '逐步增加滴入量，并对照 pH 变化。',
        );
      }
      return result(
        true,
        reference,
        observation,
        '本模型的强酸与强碱恰好中和，酚酞仍无色。',
        '对比再加 0.05 mL 的颜色，区分等量点与指示剂终点。',
      );
    }
  }
}
