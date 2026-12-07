// The minimum-jerk profile (Flash and Hogan): the smoothest way from rest to rest, which they
// found in reaching movements. The motion plates assume it for a punch; that is a model. Position, speed and acceleration of the
// normalised profile, for u in [0, 1]; outside it the hand rests at an end. Nothing here draws.

/** Fraction of the way covered at fraction u of the time: 10u³ − 15u⁴ + 6u⁵. */
export function minJerk(u: number): number {
  const t = Math.min(1, Math.max(0, u));
  return t * t * t * (10 - 15 * t + 6 * t * t);
}

/** d/du of minJerk: 30u²(1 − u)², peaking at 1.875 at the middle. */
export function minJerkSpeed(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return 30 * u * u * (1 - u) * (1 - u);
}

/** d²/du² of minJerk: 60u(1 − u)(1 − 2u). */
export function minJerkAccel(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return 60 * u * (1 - u) * (1 - 2 * u);
}
