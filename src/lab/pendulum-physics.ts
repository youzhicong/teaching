export type Setup = { angle: number; length: number; mass: number };

export function simulate(setup: Setup, gravity: number, damping: number) {
  const frequencySquared = gravity / setup.length;
  let time = 0;
  let crossing = 0;
  const state = {
    angle: (setup.angle * Math.PI) / 180,
    period: 0,
    velocity: 0,
    advance(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds * 480));
      const dt = seconds / steps;
      const decay = Math.exp((-damping * dt) / 2);
      const kick = (frequencySquared * dt) / 2;
      for (let i = 0; i < steps; i++) {
        // 速度 Verlet 积分，两端各施加半步阻尼。
        const before = state.angle;
        const mid = state.velocity * decay - kick * Math.sin(before);
        state.angle += dt * mid;
        state.velocity = (mid - kick * Math.sin(state.angle)) * decay;
        // 只记录与第一次穿越方向相同的过零点。
        if (before * setup.angle > 0 && state.angle * setup.angle <= 0) {
          const at = time + (dt * before) / (before - state.angle);
          if (crossing > 0) {
            state.period = at - crossing;
          }
          crossing = at;
        }
        time += dt;
      }
    },
  };
  return state;
}
