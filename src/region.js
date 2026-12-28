import factory from "./defaults.json" with { type: "json" };
export const groups = factory.groups;
export const scope = (b) =>
  b?.group === "account" ? "global" : b?.region || "CA";
export const setId = (d, r) =>
  scope(d.brands.find((b) => b.id === r.sourceId)) + "_" + r.group;
export function available(d) {
  return factory.regions.filter((region) => {
    const brands = d.brands.filter((b) => b.region === region);
    const has = (group, ids = null) =>
      brands.some(
        (b) =>
          b.group === group &&
          (!ids || ids.includes(b.id)) &&
          d.structuralRules.some((r) => r.sourceId === b.id),
      );
    return (
      has("bank") &&
      has("gov") &&
      has("life", ["dhl", "canpar", "us-usps"]) &&
      has("life", [
        "fido",
        "virginplus",
        "publicmobile",
        "us-verizon",
        "us-t-mobile",
      ])
    );
  });
}
export function regional(d, p) {
  const ready = available(d);
  return p.regions.filter((id) => ready.includes(id));
}
export function plan(d, p, paused) {
  const active = regional(d, p);
  const ids = [...new Set(d.structuralRules.map((r) => setId(d, r)))].filter(
    (id) => {
      const [area, group] = id.split("_");
      return (
        (area === "global" || active.includes(area)) && !paused.includes(group)
      );
    },
  );
  return p.advanced ? [...ids, ...ids.map((id) => "adv_" + id)] : ids;
}
export function countDay(record, active, now = new Date()) {
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  if (!active || date <= record?.lastCountedDay) return record;
  return { days: (record?.days || 0) + 1, lastCountedDay: date };
}
