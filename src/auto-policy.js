import { extendedTarget } from "./screen.js";
export const expandedChannel = "safenow-expanded-v1";
export const extraLimit = 500;
export const consensusChannel = "safenow-consensus-v1";
export const consensusLimit = 900;
export const sizeLimit = (m) => m.channel === consensusChannel ? 230000 : m.channel === expandedChannel ? 95000 : 16000;
import { protectedPopular } from "./popular-guard.js";
import { bankRegion } from "./bank-policy.js";
import notices from "../maintenance/bank-notices.json" with { type: "json" };
// Shared by the publisher and the extension. The automation key is not
// authorized to add arbitrary domains, change regions or pin a huge version.
export const autoKey = "delivery-auto-1";
export const day = 86400000;
export const scopeLimit = 20;
export function deliveryRegion(host) {
  if (typeof host !== "string") return null;
  const matched = /^(?:(redelivery|shipmentid|reschedule|trackingid)-(usps|canadapost|fedex|dhl)|(usps|canadapost|fedex|dhl)-(redelivery|shipmentid|reschedule|trackingid))\.(com|net|org|info|top|xyz|vip)$/.exec(host);
  if (!matched) return null;
  const brand = matched[2] || matched[3];
  return brand === "usps" ? "US" : brand === "canadapost" ? "CA" : "global";
}
export const financeChannel = "safenow-finance-v1";
export const bankLimit = 80;
export function withinScope(m) {
  if (m.channel === consensusChannel) {
    if (m.schema !== 4 || !Array.isArray(m.consensus) ||
        m.consensus.length > consensusLimit || m.entries.length > 1500) return false;
    const dual = new Set(m.consensus);
    if (dual.size !== m.consensus.length || m.consensus.some((h,i)=>typeof h !== "string" ||
        h.length > 74 || (i && h <= m.consensus[i-1]) || protectedPopular(h))) return false;
    const base = [];
    let seen = 0;
    for (const e of m.entries) {
      if (!dual.has(e.host)) base.push(e);
      else if (e.region !== "global" || deliveryRegion(e.host) || bankRegion(e.host) ||
          extendedTarget(e.host)) return false;
      else seen++;
    }
    return seen === dual.size && withinScope({...m,schema:3,channel:expandedChannel,entries:base});
  }
  if (m.channel === expandedChannel) {
    if (m.schema !== 3 || m.entries.length > scopeLimit + bankLimit + extraLimit) return false;
    const base = [];
    let extra = 0;
    for (const e of m.entries) {
      const hit = extendedTarget(e.host);
      if (!hit) base.push(e);
      else if (hit.region !== e.region || ++extra > extraLimit) return false;
    }
    return withinScope({...m,schema:2,channel:financeChannel,entries:base});
  }
  if (m.channel === financeChannel) {
    if (m.schema !== 2 || m.keyId !== autoKey || m.source !== "safenow-finance" ||
        m.version !== m.issued || m.expires - m.issued > 3 * day ||
        !/^f-[a-f0-9]{40}$/.test(m.sourceVersion) ||
        JSON.stringify(m.notices) !== JSON.stringify(notices) ||
        m.entries.length > scopeLimit + bankLimit) return false;
    let banks = 0, delivery = 0;
    for (const e of m.entries) {
      if (deliveryRegion(e.host) && deliveryRegion(e.host) === e.region) delivery++;
      else if (bankRegion(e.host) && bankRegion(e.host) === e.region) banks++;
      else return false;
    }
    return banks <= bankLimit && delivery <= scopeLimit;
  }
  if (m.schema !== 1 || m.channel !== "safenow-na-v2") return false;
  return m.source === "dragline" && /^d-[0-9a-f]{40}$/.test(m.sourceVersion) &&
    m.version === m.issued && m.expires - m.issued <= 3 * day &&
    m.entries.length <= scopeLimit &&
    m.entries.every((e) => deliveryRegion(e.host) !== null &&
      deliveryRegion(e.host) === e.region);
}
