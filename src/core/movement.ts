export function canJump(now: number, lastGround: number, lastPress: number) {
  return now - lastGround <= 105 && now - lastPress <= 135;
}
export function approach(current: number, target: number, step: number) {
  return (
    current +
    Math.sign(target - current) * Math.min(step, Math.abs(target - current))
  );
}
