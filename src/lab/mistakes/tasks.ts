import type { Axis } from '../course/topic';
import type { Attempt, Mistake, Settings } from './case';

export interface Setting {
  axis: Axis;
  choices?: string[];
}
export interface Task {
  kind:
    | 'bench'
    | 'circuit'
    | 'filter'
    | 'lens'
    | 'meniscus'
    | 'meter'
    | 'quantity'
    | 'titration';
  name: string;
  prompt: string;
  fields: Setting[];
}
// 数值直接采用课例的单位和步长。选项用下标记录，刷新或复现时不依赖控件顺序以外的状态。
function choose(name: string, choices: string[], start: number): Setting {
  return { axis: [name, '', 0, choices.length - 1, start], choices };
}
function adjust(...axis: Axis): Setting {
  return { axis };
}
function pair(name: string, on: string, off: string, prompt: string): Task {
  return { kind: 'bench', name, prompt, fields: [choose(name, [on, off], 1)] };
}
export function taskFor(ex: Mistake): Task {
  if (ex.change) {
    const { topic, axis, target } = ex.change;
    const [name, unit, min, max, , step] = topic[axis];
    return {
      kind: 'quantity',
      name,
      prompt:
        '只调整' +
        name +
        '，怎样复现基准条件？比较两组的' +
        topic.output +
        '。',
      fields: [adjust(name, unit, min, max, target, step)],
    };
  }
  const type = ex.illustration;
  switch (type) {
    case 'atom':
      return pair(
        '电子方向',
        '从原子移出',
        '向原子移入',
        '这个原子正在被氧化，电子的箭头应该指向哪里？',
      );
    case 'bond':
      if (ex.scene === 'aromatic') {
        return pair(
          '苯环模型',
          '六条等价键',
          '长短键交替',
          '怎样标示苯环中六条碳碳键的关系？',
        );
      }
      if (ex.scene === 'isomers') {
        return pair(
          '骨架朝向',
          '原朝向',
          '旋转半圈',
          '把两条碳链对齐，再从同一端编号。它们的连接顺序不同吗？',
        );
      }
      return pair(
        '成键方式',
        '双键',
        '单键',
        '保持原子数不变，检查中心两个原子的成键数。',
      );
    case 'break':
    case 'circuit':
    case 'reverse': {
      const voltage = type === 'break' || ex.scene === 'voltmeter';
      const normal = voltage ? 1 : 0;
      const reverse = type === 'reverse';
      return {
        kind: 'meter',
        name: reverse
          ? '仪表极性'
          : '仪表接法 · ' + (voltage ? '电压表' : '电流表'),
        prompt:
          '在虚拟电路里用' +
          (voltage ? '电压表测灯两端电压' : '电流表测通过灯的电流') +
          '，让灯发光且指针正常偏转。',
        fields: [
          choose('仪表位置', ['串联', '并联'], reverse ? normal : 1 - normal),
          choose('电流流入端', ['正端', '负端'], Number(reverse)),
          choose('开关指令', ['断开', '闭合'], 1),
        ],
      };
    }
    case 'bubble':
    case 'titrate':
    case 'under': {
      const bubble = type === 'bubble';
      const dose = type === 'under' ? 19.5 : 20.5;
      return {
        kind: 'titration',
        name: { bubble: '尖端气泡', under: '提前停滴', titrate: '滴定过量' }[
          type
        ],
        prompt: '怎样让溶液达到等量点，并让读数差等于实际滴入量？',
        fields: [
          adjust('读数差', 'mL', 19.5, 21, bubble ? 20.3 : dose, 0.05),
          choose('初始尖端', ['连续液柱', '有气泡'], Number(bubble)),
        ],
      };
    }
    case 'charge':
      return pair(
        '右球电性',
        '负电',
        '中性',
        '先复现异种电荷相吸，再换成中性球。只看相吸能判断电性吗？',
      );
    case 'cloud':
      return pair(
        '初始试液',
        '澄清',
        '浑浊',
        '怎样排除试液初始状态对观察的干扰？',
      );
    case 'color':
      return pair(
        '取样滴管',
        '独立取样',
        '残留碱液',
        '另取同一酸性样品复测，怎样排除取样干扰？',
      );
    case 'crystal':
      return pair(
        '观察阶段',
        '蒸发前',
        '蒸发后',
        '找回蒸发前的样品作对照。晶体出现能否证明生成了新物质？',
      );
    case 'dirty':
      return pair(
        '接收杯',
        '清洁空杯',
        '残留盐水',
        '怎样排除接收杯对样品的干扰？',
      );
    case 'filter':
    case 'overflow':
      return {
        kind: 'filter',
        name: type === 'filter' ? '检查滤纸' : '控制液面',
        prompt: '怎样让新接收杯中的滤液澄清？检查滤纸和液面，换杯验证。',
        fields: [
          choose('滤纸', ['完整', '有破口'], Number(type === 'filter')),
          adjust('漏斗液位', '格', 1, 10, type === 'overflow' ? 9 : 5),
        ],
      };
    case 'flame':
      if (ex.scene === 'flame') {
        return pair(
          '光谱样品',
          '只含钾盐',
          '混入钠盐',
          '怎样在虚拟样品中辨认钾的特征颜色？',
        );
      }
      if (ex.scene === 'combustion') {
        return pair(
          '模型供氧',
          '充足',
          '不足',
          '比较两组模型，哪种条件能维持图中火焰？',
        );
      }
      return pair(
        '模型条件',
        '有可燃物',
        '只有氧气',
        '虚拟对照中，氧气能否独自维持火焰？',
      );
    case 'focus':
    case 'lens': {
      const near = type === 'focus';
      return {
        kind: 'lens',
        name: near ? '调整物距' : '调整光屏',
        prompt: '拖动物体和光屏，在屏上找到清晰的像。能找到另一组位置吗？',
        fields: [
          adjust('物距', 'cm', 6, 35, near ? 8 : 30, 0.5),
          adjust('屏距', 'cm', 8, 40, near ? 15 : 27, 0.5),
        ],
      };
    }
    case 'gas':
      if (ex.scene === 'conservation') {
        return pair(
          '称量范围',
          '包含收集气体',
          '只计剩余物',
          '怎样划定相同的称量范围，检验总质量？',
        );
      }
      return pair(
        '虚拟接头',
        '密合',
        '留有缝隙',
        '检查虚拟装置，怎样让产气全部进入收集管？',
      );
    case 'graduation':
    case 'low':
      return {
        kind: 'meniscus',
        name: type === 'low' ? '视线偏低' : '视线偏高',
        prompt: '拖动眼睛，找到合适的观察高度，再把示数填到下方。',
        fields: [
          adjust('视线高度', '格', -10, 10, type === 'low' ? -10 : 10),
          adjust('我的读数', 'mL', 24, 36, type === 'low' ? 28 : 32, 0.1),
        ],
      };
    case 'heat':
      return pair(
        '感温部位',
        '液体中部',
        '接触杯底',
        '要测液体本身的温度，应把感温部位放在哪里？',
      );
    case 'lever':
      return pair(
        '左挂点',
        '6 cm',
        '8 cm',
        '右侧不动，只移动左侧的两个钩码，怎样恢复平衡？',
      );
    case 'metal':
      return pair(
        '表面处理',
        '无涂层',
        '有涂层',
        '铁片没有析出铜，怎样排除涂层隔离造成的影响？',
      );
    case 'methane':
      return pair(
        '氢原子排列',
        '空间四面体',
        '平面十字',
        '四根键怎样排列才能让六个键角都相等？',
      );
    case 'mist':
      return pair(
        '对照杯',
        '室温杯',
        '低温杯',
        '取一只外壁干燥的室温杯作对照，解释冷杯上的水珠从何而来。',
      );
    case 'open':
    case 'parallel':
      return {
        kind: 'circuit',
        name: type === 'open' ? '串联排查' : '并联排查',
        prompt: '找出断点，让两盏灯都亮起来。断开另一处时会怎样？',
        fields: [
          choose('总开关', ['断开', '闭合'], 1),
          choose('接点甲', ['松脱', '接通'], 0),
          choose('接点乙', ['松脱', '接通'], 1),
        ],
      };
    case 'particle':
      if (ex.scene === 'crystal') {
        return pair(
          '顶点计数',
          '每个计 1/8',
          '每个计 1',
          '八个晶胞共享一个顶点，一个晶胞分得多少？',
        );
      }
      if (ex.scene === 'pure') {
        return pair(
          '粒子样品',
          '同种分子',
          '两种分子',
          '选择能代表纯净物的分子模型。',
        );
      }
      return pair(
        '汽化后分子数',
        '8 个',
        '16 个',
        '封闭容器里的物质汽化后，模型应保留几个分子？',
      );
    case 'prism':
      return pair(
        '模拟视角',
        '侧视光路',
        '沿光路示意',
        '在哪个模拟视角能看到散射光路？请勿直视真实光束。',
      );
    case 'rust':
      return pair(
        '对照环境',
        '保持干燥',
        '意外进水',
        '如何设置干燥对照，判断水分对生锈的影响？',
      );
    case 'separate':
      return pair(
        '分离目标',
        '不溶固体',
        '溶解的盐',
        '普通滤纸能截留哪一种杂质？',
      );
    case 'spectrum':
      return pair(
        '蓝光光源',
        '开启',
        '关闭',
        '红、绿光保持不变，怎样让光斑中心呈白色？',
      );
    case 'spill':
      return pair(
        '转移量',
        '全部转入',
        '原杯有残留',
        '定容前怎样让接收杯内的溶质量符合预期？',
      );
    case 'swing':
      return pair(
        '计数标志',
        '回到同侧',
        '到达对侧',
        '从一侧端点出发，何时才完成一次全振动？',
      );
    case 'timing':
      return pair(
        '计时起点',
        '同步开始',
        '晚 1 秒',
        '结束时刻相同，怎样让计时覆盖十个完整周期？',
      );
    case 'unmixed':
      return pair(
        '取样时机',
        '充分混匀后',
        '刚加入时',
        '要比较溶液各处浓度，应该在哪个阶段取样？',
      );
    case 'water':
      return pair(
        '分子夹角',
        '104.5°',
        '180°',
        '怎样调整两个氢原子的位置，复现水分子模型？',
      );
    default:
      throw new Error('缺少排错任务 ' + ex.scene);
  }
}
export function startAttempt(task: Task): Attempt {
  const values: Settings = [0, 0, 0];
  task.fields.forEach(({ axis }, i) => {
    values[i] = axis[4];
  });
  return { values, checked: false, checks: 0 };
}
