import * as T from 'three';

import { topics } from '../course/catalog';

const special = [
  'pendulum',
  'cone',
  'slice',
  'dna',
  'methane',
  'cliff',
  'council',
  'print',
];

export function seniorModel(scene: string) {
  return topics[scene]?.stage === '高中' || special.includes(scene);
}

// 六面柔光箱只生成一次。随视角变化的环境反射保留透明容器内的液面与刻度。
export function lightBox() {
  const faces = Array.from({ length: 6 }, (_, index) => {
    const face = document.createElement('canvas');
    face.width = face.height = 128;
    const c = face.getContext('2d');
    if (c) {
      const sky = c.createLinearGradient(0, 0, 0, 128);
      sky.addColorStop(0, 'rgb(172 194 212)');
      sky.addColorStop(0.48, 'rgb(81 100 115)');
      sky.addColorStop(0.53, 'rgb(41 54 69)');
      sky.addColorStop(1, 'rgb(111 122 125)');
      c.fillStyle = sky;
      if (index === 2) {
        c.fillStyle = 'rgb(203 218 235)';
      }
      if (index === 3) {
        c.fillStyle = 'rgb(112 125 127)';
      }
      c.fillRect(0, 0, 128, 128);
      if (![2, 3].includes(index)) {
        c.shadowBlur = 11;
        c.shadowColor = 'white';
        c.fillStyle = 'white';
        c.fillRect(13, 12, 12, 83);
        c.fillRect(30, 12, 6, 83);
        c.fillRect(77, 18, 42, 13);
      }
    }
    return face;
  });
  const texture = new T.CubeTexture(faces);
  texture.colorSpace = T.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function finishModel(group: T.Group, env: T.CubeTexture) {
  const tone = { h: 0, s: 0, l: 0 };
  group.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) {
      return;
    }
    const m = mesh.material;
    if (!(m instanceof T.MeshPhongMaterial) || m.map) {
      return;
    }
    // 文字、辅助线和半透明薄片不向读数面投影。
    const thin =
      mesh.geometry instanceof T.CylinderGeometry &&
      mesh.geometry.parameters.radiusTop < 0.05;
    mesh.castShadow = !thin && !m.transparent;
    mesh.receiveShadow = !thin && !m.transparent;
    if (thin || mesh.geometry instanceof T.PlaneGeometry) {
      return;
    }
    m.color.getHSL(tone);
    const metal = tone.s < 0.38 && tone.l > 0.14 && tone.l < 0.75;
    const glass = m.transparent && m.opacity < 0.55;
    if (metal || glass || mesh.geometry instanceof T.SphereGeometry) {
      m.envMap = env;
      m.combine = T.MixOperation;
      m.reflectivity = metal ? 0.28 : 0.085;
      m.shininess = metal ? 68 : 85;
      if (glass) {
        m.reflectivity = 0.36;
        m.shininess = 108;
        m.specular.setRGB(0.48, 0.49, 0.52);
      }
    } else {
      m.shininess = 22;
    }
  });
}
