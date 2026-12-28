import { host, rule, suffix, entry } from "./src/core.js";
import { createHash } from "node:crypto";
export const hash = (x) => createHash("sha256").update(x).digest("hex");
function check(v) {
  if (!v) throw Error("Invalid release data");
}
function fields(obj, names) {
  check(Object.keys(obj).sort().join() === names.split(" ").sort().join());
}
function unique(items) {
  check(
    Array.isArray(items) &&
      items.length <= 1000 &&
      new Set(items.map((x) => x.id)).size === items.length,
  );
  for (const x of items) check(/^[a-z][a-z0-9-]{0,50}$/.test(x.id));
}
export function generate(data, day) {
  fields(data, "brands sensitive sources threats report version");
  const { sources, brands, sensitive, threats } = data;
  const valid = (h) =>
    host(h) === h && suffix(h).isIcann && !suffix(h).isPrivate;
  const date = (d) =>
    typeof d === "string" &&
    new Date(d).toISOString().slice(0, 10) === d &&
    d <= day;
  const safe = (url) =>
    /^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9./_-]*$/.test(url) &&
    new URL(url).href === url &&
    valid(new URL(url).hostname);
  for (const a of [sources, brands, sensitive, threats]) unique(a);
  const by = (id) => sources.find((x) => x.id === id);
  check(
    brands.length &&
      sensitive.length &&
      by("report").referenceUrl === data.report,
  );
  for (const s of sources) {
    fields(
      s,
      "id publisher referenceUrl licenseUrl rights checkedAt attribution",
    );
    check(
      s.publisher &&
        s.attribution &&
        safe(s.referenceUrl) &&
        date(s.checkedAt) &&
        ((s.rights === "verification-only" && s.licenseUrl === null) ||
          (s.rights === "redistribute" && safe(s.licenseUrl))),
    );
  }
  const owned = new Set(),
    paths = new Set();
  for (const b of [...brands, ...sensitive]) {
    check(
      date(b.reviewedAt) &&
        b.sourceRefs.length &&
        b.sourceRefs.every((id) => by(id)?.checkedAt <= b.reviewedAt),
    );
    if (b.hostRules) {
      fields(
        b,
        "id region names hostRules officialStarts sourceRefs reviewedAt",
      );
      check(
        b.region === "CA" &&
          b.names.length &&
          b.names.every((n) => /^[A-Za-z ]{2,50}$/.test(n)) &&
          b.officialStarts.length,
      );
      for (const x of b.hostRules) {
        fields(x, "host scope");
        check(
          valid(x.host) &&
            x.scope === "exact" &&
            (!owned.has(x.host) ||
              (["canada.ca", "www.canada.ca"].includes(x.host) &&
                ["cra", "ircc"].includes(b.id))),
        );
        owned.add(x.host);
      }
      for (const o of b.officialStarts) {
        fields(o, "id url");
        check(
          o.id === b.id &&
            safe(o.url) &&
            b.hostRules.some((x) => x.host === new URL(o.url).hostname) &&
            b.sourceRefs.some((id) => by(id).referenceUrl === o.url),
        );
      }
    } else {
      fields(
        b,
        "id category host pathRule resumeEntryId sourceRefs reviewedAt",
      );
      check(
        ["REMOTE_SUPPORT", "DEVICE_CODE"].includes(b.category) &&
          b.resumeEntryId === b.id &&
          valid(b.host) &&
          safe(entry(b)) &&
          b.pathRule.length > 1 &&
          b.sourceRefs.some((id) => by(id).referenceUrl === entry(b)) &&
          !paths.has(entry(b)),
      );
      owned.add(b.host);
      paths.add(entry(b));
    }
  }
  const seen = new Set();
  return threats.map((t) => {
    fields(
      t,
      "id matchType value action sourceId confidence reviewedAt expiresAt ruleId",
    );
    check(
      t.action === "BLOCK" &&
        t.matchType === "host" &&
        valid(t.value) &&
        !owned.has(t.value) &&
        !seen.has(t.value) &&
        by(t.sourceId)?.rights === "redistribute" &&
        t.confidence === "approved-permanent" &&
        date(t.reviewedAt) &&
        t.expiresAt === null &&
        Number.isInteger(t.ruleId) &&
        t.ruleId > 0 &&
        t.ruleId < 100000 &&
        !seen.has(t.ruleId),
    );
    seen.add(t.value);
    seen.add(t.ruleId);
    return rule(t.value, t.ruleId);
  });
}
