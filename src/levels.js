// Derive the effective level from Chrome, including out-of-band revocations.
export function level(on, extra) {
  return !on ? "levelBasic" : extra ? "levelAdvanced" : "levelRecommended";
}
export function warnings(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
export function waitUntil(action, advanced, start) {
  return action === "PAUSE" && advanced ? start + 5000 : 0;
}
