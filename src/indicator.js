import { regional, scope } from "./region.js";
// This indicates SafeNOW's state, never the safety of page content.
export function eligible(url, decision, data, prefs, paused) {
  if (decision?.action !== "SILENT") return false;
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const areas = regional(data, prefs);
  return data.brands.some(b =>
    ["gov","bank","account"].includes(b.group) &&
    !paused.includes(b.group) && !prefs.disabledBrandIds.includes(b.id) &&
    (scope(b)==="global" || areas.includes(scope(b))) &&
    b.hostRules.some(rule=>rule.host === u.hostname));
}

// Use static, locally packaged images, not animated GIFs or network resources.
export const pulseFrames = ["pulse1","pulse2","pulse3","pulse4","pulse5","normal"];
export const pulseStepMs = 220;
export const pulseCooldownMs = 8000;
/** @param {string} frame */
export function iconPaths(frame) {
  return frame === "normal" ? {16:"16.png",32:"32.png"} :
    {16:"indicator/"+frame+"-16.png",32:"indicator/"+frame+"-32.png"};
}
/** @param {number} now @param {number | undefined} last */
export function canPulse(now,last) { return last === undefined || now-last >= pulseCooldownMs; }
