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
