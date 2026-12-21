import * as T from 'three';

export type Point = [number, number, number];
export type Animate = (seconds: number) => void;

export function solid(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  position: Point,
  color: string,
  opacity = 1,
) {
  const material = new T.MeshPhongMaterial({
    color,
    shininess: 44,
    specular: 0x343841,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}
export function box(
  parent: T.Object3D,
  pos: Point,
  size: Point,
  color: string,
  opacity = 1,
) {
  return solid(parent, new T.BoxGeometry(...size), pos, color, opacity);
}
export function ball(parent: T.Object3D, pos: Point, r: number, color: string) {
  return solid(parent, new T.SphereGeometry(r, 32, 22), pos, color);
}
export function rod(
  parent: T.Object3D,
  a: Point,
  b: Point,
  r: number,
  color: string,
  opacity = 1,
) {
  const start = new T.Vector3(...a);
  const end = new T.Vector3(...b);
  const middle = start.clone().lerp(end, 0.5);
  const mesh = solid(
    parent,
    new T.CylinderGeometry(r, r, start.distanceTo(end), 24),
    middle.toArray(),
    color,
    opacity,
  );
  mesh.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    end.sub(start).normalize(),
  );
  return mesh;
}
export function ring(
  parent: T.Object3D,
  pos: Point,
  r: number,
  color: string,
  thickness = 0.024,
) {
  const mesh = solid(
    parent,
    new T.TorusGeometry(r, thickness, 10, 84),
    pos,
    color,
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function release(group: T.Object3D) {
  group.traverse((object) => {
    if (object instanceof T.Mesh) {
      object.geometry.dispose();
      object.material.map?.dispose();
      object.material.dispose();
    }
  });
}

export function lettering(
  parent: T.Group,
  text: string,
  pos: Point,
  size: number,
  mirror = false,
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.font = 'bold 100px KaiTi,serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 70);
  const texture = new T.CanvasTexture(canvas);
  const mesh = solid(
    parent,
    new T.PlaneGeometry(size, size),
    pos,
    'white',
    0.99,
  );
  mesh.material.map = texture;
  mesh.rotation.x = -Math.PI / 2;
  if (mirror) {
    mesh.scale.x = -1;
  }
}
