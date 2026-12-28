import type { Animate, Point } from './geometry';
import type { Inquiry } from './workshop/inquiry';

import * as T from 'three';

import { topics } from './course/catalog';
import { courseModel } from './course/model';
import { ball, box, ring, rod, solid } from './geometry';
import { period } from './lessons';
import { corners, cut, directions, edges } from './workshop/section';

function slice(g: T.Group, position = 0) {
  const section = cut(directions.diagonal, position, 2);
  for (const [i, j] of edges) {
    const a = corners[i];
    const b = corners[j];
    if (a && b) {
      rod(g, a.toArray(), b.toArray(), 0.022, '#2796aa');
    }
  }
  for (const vertex of corners) {
    ball(g, vertex.toArray(), 0.054, '#ffc764');
  }
  const positions = [];
  for (const [i, p] of section.points.entries()) {
    const next = section.points[(i + 1) % section.points.length];
    if (next) {
      positions.push(
        ...section.center.toArray(),
        ...p.toArray(),
        ...next.toArray(),
      );
      rod(g, p.toArray(), next.toArray(), 0.021, '#ffcf4b');
      ball(g, p.toArray(), 0.061, '#fff1bb');
    }
  }
  const face = new T.BufferGeometry();
  face.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  face.computeVertexNormals();
  const plane = solid(g, face, [0, 0, 0], '#ff9418', 0.89);
  plane.material.emissive.set(0xb44a00);
  g.rotation.set(0.41, -0.28, 0);
  g.scale.setScalar(1.57);
}

// 用视空间法线绘制球面反光和边缘光，旋转时高光始终朝向光源。
function atom(group: T.Group, pos: Point, r: number, color: string) {
  const material = new T.ShaderMaterial({
    uniforms: { base: { value: new T.Color(color) } },
    vertexShader: `varying vec3 n;
      void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n;
    uniform vec3 base;
    void main(){
      vec3 v=normalize(n);
      float d=dot(v,normalize(vec3(-.44,.74,.53)));
      float rim=pow(1.-max(v.z,0.),2.35);
      float key=max(dot(v,normalize(vec3(-.36,.58,.72))),0.);
      float cool=max(dot(v,normalize(vec3(.83,-.32,.30))),0.);
      vec3 light=base*(.19+.84*smoothstep(-.65,.91,d));
      light+=vec3(.11,.23,.55)*pow(cool,6.);
      light+=vec3(.32,.55,.93)*rim;
      light+=vec3(1.,.97,.96)*(.29*pow(key,16.)+.86*pow(key,95.));
      light+=vec3(.54,.72,1.)*.88*pow(max(0.,dot(v,normalize(vec3(.26,.94,.24)))),40.);
      light+=base*vec3(.62,.85,1.3)*smoothstep(.76,1.,-v.y);
      gl_FragColor=vec4(light,1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(r, 80, 56), material);
  mesh.position.set(...pos);
  group.add(mesh);
}

function molecule(g: T.Group, v: number, water: boolean, mask = 15) {
  const center: Point = [0, water ? 0.54 : 0, 0];
  atom(g, center, water ? 1.35 : 0.9, water ? '#ff263b' : '#344560');
  const angle = (104.5 * Math.PI) / 360;
  const length = 2.33 + v * 0.01;
  const dx = Math.sin(angle) * length;
  const y = center[1] - Math.cos(angle) * length;
  const points: Point[] = water
    ? [
        [-dx, y, 0],
        [dx, y, 0],
      ]
    : [
        [1.28, 1.28, 1.28],
        [-1.28, -1.28, 1.28],
        [-1.28, 1.28, -1.28],
        [1.28, -1.28, -1.28],
      ];
  for (const [i, p] of points.entries()) {
    if (!(mask & (1 << i))) {
      continue;
    }
    atom(g, p, water ? 0.87 : 0.57, '#f6faff');
    if (!water || v < 100) {
      rod(
        g,
        center,
        p,
        water ? 0.205 : 0.13,
        '#b6cbe5',
        water ? 1 - v / 100 : 1,
      );
    }
    if (!water && v > 0) {
      for (const [j, target] of points.entries()) {
        if (j <= i || !(mask & (1 << j))) {
          continue;
        }
        rod(g, p, target, 0.028, '#45c9f4', v / 100);
      }
    }
  }
  g.rotation.set(0.1, water ? -0.36 : 0.34, water ? 0.28 : -0.15);
}

function pendulum(
  g: T.Group,
  length: number,
  setup?: Inquiry,
  mass?: number,
): Animate {
  const navy = '#344664';
  box(g, [0, -2.32, 0], [5.5, 0.25, 1.9], navy);
  box(g, [0, -2.16, 0], [5.1, 0.08, 1.55], '#91acd3');
  for (const x of [-2.25, 2.25]) {
    rod(g, [x, -2.1, 0], [x, 2.18, 0], 0.085, navy);
    box(g, [x, 2.14, 0], [0.34, 0.38, 0.46], '#f9ac38');
    box(g, [x, -2.07, 0], [0.48, 0.17, 0.65], '#4462ba');
  }
  rod(g, [-2.48, 2.13, 0], [2.48, 2.13, 0], 0.095, navy);
  box(g, [0, 2.1, 0], [0.43, 0.43, 0.38], '#5284e9');
  const arm = new T.Group();
  arm.position.set(0, 2, 0);
  g.add(arm);
  const distance = length * 2.47;
  rod(arm, [0, 0, 0], [0, -distance, 0], 0.028, navy);
  const bobMass = setup?.second ?? mass;
  const bobRadius = bobMass ? 0.165 * Math.cbrt(bobMass / 100) : 0.405;
  const angle = setup ? T.MathUtils.degToRad(setup.angle) : 0.17;
  atom(arm, [0, -distance, 0], bobRadius, '#ff992c');
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.035;
    ball(
      g,
      [Math.sin(a) * distance, 2 - Math.cos(a) * distance, -0.03],
      0.026,
      '#668bd4',
    );
  }
  g.rotation.set(0.16, -0.24, 0);
  return (t) => {
    arm.rotation.z = angle * Math.cos((2 * Math.PI * t) / period(length));
  };
}
function lever(g: T.Group, v: number) {
  const beam = new T.Group();
  g.add(beam);
  box(g, [0, -1.73, 0], [2.4, 0.24, 1.55], '#1b3959');
  solid(
    g,
    new T.CylinderGeometry(0.12, 0.8, 2.34, 4),
    [0, -0.44, 0],
    '#4280e3',
  );
  beam.position.y = 0.75;
  beam.rotation.z = (4 - v) * 0.065;
  box(beam, [0, 0, 0], [7.7, 0.34, 0.48], '#f4ac42');
  for (let i = -6; i <= 6; i++) {
    box(beam, [i * 0.59, 0.05, 0.25], [0.045, 0.23, 0.025], '#714526');
  }
  rod(g, [0, 0.75, -0.35], [0, 0.75, 0.35], 0.13, '#22395b');
  for (const [x, count] of [
    [-2, 2],
    [v, 1],
  ] as const) {
    const weights = new T.Group();
    weights.position.x = x * 0.59;
    weights.rotation.z = -beam.rotation.z;
    beam.add(weights);
    rod(weights, [0, 0, 0], [0, -0.84, 0], 0.033, '#425268');
    for (let k = 0; k < count; k++) {
      solid(
        weights,
        new T.CylinderGeometry(0.34, 0.34, 0.45, 32),
        [0, -0.93 - 0.49 * k, 0],
        '#ec6542',
      );
    }
  }
  g.rotation.set(0.18, 0.19, 0);
}

function dna(g: T.Group, n: number, selected?: number) {
  const points: Point[] = [];
  for (let i = 0; i < n; i++) {
    // 沿 y 轴上升时从 x 正向转向 z 负向，构成右手螺旋。
    const a = (-i * Math.PI) / 5;
    const y = (i - (n - 1) / 2) * 0.4;
    if (i === selected) {
      ring(g, [0, y, 0], 1.52, 'rgb(228, 131, 20)', 0.042);
    }
    for (const side of [0, 1] as const) {
      const theta = a + side * Math.PI;
      const p: Point = [1.16 * Math.cos(theta), y, 1.16 * Math.sin(theta)];
      const colour = side ? '#7353ed' : '#0bb6c8';
      const previous = points[side];
      if (previous) {
        rod(g, previous, p, 0.116, colour);
      }
      ball(g, p, 0.17, colour);
      points[side] = p;
      const pair: [string, string] =
        i % 3 ? ['#fa9e36', '#fd537b'] : ['#58cda5', '#4084f4'];
      rod(g, [0, y, 0], p, 0.082, pair[side]);
    }
  }
  g.rotation.z = -0.74;
  g.scale.setScalar(Math.min(1.24, 6.45 / (n * 0.4)));
}

function measureWater(
  g: T.Group,
  height: number,
  radius: number,
  cups: number,
) {
  const glass = 'rgb(65, 153, 180)';
  const rim = 'rgb(39, 99, 128)';
  const water = 'rgb(8, 152, 203)';
  const spacing = radius + 0.72;
  const filled = (cups * height) / 3;
  // 同一标尺绘制两个容器，按已倒入的圆锥体积确定圆柱内水面高度。
  solid(
    g,
    new T.CylinderGeometry(radius, 0, height, 64),
    [-spacing, 0, 0],
    water,
    0.82,
  );
  ring(g, [-spacing, height / 2, 0], radius, rim, 0.036);
  solid(
    g,
    new T.CylinderGeometry(radius, radius, height, 64, 1, true),
    [spacing, 0, 0],
    glass,
    0.22,
  );
  if (filled > 0) {
    solid(
      g,
      new T.CylinderGeometry(radius * 0.985, radius * 0.985, filled, 64),
      [spacing, (filled - height) / 2, 0],
      water,
      0.9,
    );
  }
  for (let i = 0; i <= 3; i++) {
    ring(
      g,
      [spacing, height * (i / 3 - 0.5), 0],
      radius,
      rim,
      i % 3 ? 0.013 : 0.03,
    );
  }
  g.rotation.x = 0.32;
  g.scale.setScalar(Math.min(1.3, 4.75 / (radius + spacing), 5 / height));
}
function cone(g: T.Group, v: number, radius = 2) {
  const r = radius * 0.925;
  const h = v * 0.925;
  solid(g, new T.ConeGeometry(r, h, 72), [0, 0, 0], '#307afa', 0.74);
  solid(
    g,
    new T.CylinderGeometry(r, r, h, 72, 1, true),
    [0, 0, 0],
    '#75d8ff',
    0.19,
  );
  for (const y of [-h / 2, h / 2]) {
    ring(g, [0, y, 0], r, '#3678da', 0.034);
  }
  for (const x of [-r, r]) {
    rod(g, [x, -h / 2, 0], [x, h / 2, 0], 0.018, '#427ad7');
    rod(g, [x, -h / 2, 0], [0, h / 2, 0], 0.024, '#305db5');
  }
  rod(g, [0, -h / 2, 0], [r, -h / 2, 0], 0.044, '#ffad21');
  rod(g, [0, -h / 2, 0], [0, h / 2, 0], 0.041, '#ffad21');
  atom(g, [0, h / 2, 0], 0.115, '#ffb633');
  g.rotation.x = 0.42;
}

function squares(g: T.Group, a: number, b = 4) {
  const c = Math.hypot(a, b);
  const tri = new T.Shape();
  tri.moveTo(0, 0);
  tri.lineTo(a, 0);
  tri.lineTo(0, b);
  tri.closePath();
  solid(
    g,
    new T.ExtrudeGeometry(tri, { depth: 0.24, bevelEnabled: false }),
    [0, 0, 0],
    'white',
  );
  box(g, [a / 2, -a / 2, 0], [a, a, 0.37], '#4484f6');
  box(g, [-b / 2, b / 2, 0], [b, b, 0.37], '#ffb82b');
  box(g, [(a + b) / 2, (b + a) / 2, 0], [c, c, 0.37], '#27be93').rotation.z =
    -Math.atan2(b, a);
  const shape = new T.Box3().setFromObject(g);
  const center = shape.getCenter(new T.Vector3());
  for (const child of g.children) {
    child.position.sub(center);
  }
  g.scale.setScalar(5.9 / Math.max(2 * a + b, 2 * b + a));
  g.rotation.set(0.35, -0.35, 0.13);
}
function cell(g: T.Group, v: number) {
  const gap = v / 100;
  for (const side of [-1, 1]) {
    box(g, [2.58 * side, 0, 0], [0.18, 3.48, 2.7], '#27986a', 0.7);
    box(g, [0, 1.65 * side, 0], [5.02, 0.18, 2.7], '#44a862', 0.8);
  }
  box(g, [0, 0, -1.32], [5.22, 3.32, 0.12], '#72c885');
  box(g, [0, 0, gap], [4.92, 3.04, 2.55], '#b1ee71', 0.32);
  ball(g, [-0.35, 0.1, 0.45 + gap * 1.95], 1.15, '#50cfef').scale.set(
    1.22,
    0.93,
    0.72,
  );
  ball(g, [1.5, -0.48, 0.81 + gap * 2.5], 0.63, '#9357cf');
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ball(
      g,
      [Math.cos(a) * 2.05, Math.sin(a) * 1.22, 1 + gap * 1.62],
      0.26,
      '#14935b',
    ).scale.x = 1.5;
  }
  g.rotation.set(0.38, 0.51, -0.13);
  g.position.x = -gap * 0.6;
}

export function science(
  id: string,
  g: T.Group,
  v: number,
  setup?: Inquiry,
  second?: number,
) {
  const topic = topics[id];
  if (topic) {
    return courseModel(topic, g, v, setup?.second ?? second);
  }
  switch (id) {
    case 'cell':
      return cell(g, v);
    case 'cone':
      if (setup) {
        return measureWater(g, v, setup.second, setup.pick);
      }
      return cone(g, v, second);
    case 'dna':
      return dna(g, v, setup?.pick);
    case 'lever':
      return lever(g, v);
    case 'methane':
    case 'water':
      return molecule(g, v, id === 'water', setup?.second);
    case 'pendulum':
      return pendulum(g, v, setup, second);
    case 'slice':
      return slice(g, second === undefined ? 0 : v);
    case 'square':
      return squares(g, v, setup?.second);
  }
}
