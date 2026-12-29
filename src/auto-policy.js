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
export function withinScope(m) {
  return m.source === "dragline" && /^d-[0-9a-f]{40}$/.test(m.sourceVersion) &&
    m.version === m.issued && m.expires - m.issued <= 3 * day &&
    m.entries.length <= scopeLimit &&
    m.entries.every((e) => deliveryRegion(e.host) !== null &&
      deliveryRegion(e.host) === e.region);
}
