import { defaultProtection } from "./src/default-protection.js";
import { setId } from "./src/region.js";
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
  fields(
    data,
    "brands sensitive sources threats report version government structuralRules release",
  );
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
        "id region names aliases group hostRules officialStarts sourceRefs reviewedAt",
      );
      check(
        ["CA", "US"].includes(b.region) &&
          b.names.length &&
          ["bank", "account", "life", "gov"].includes(b.group) &&
          b.aliases.length &&
          [...b.names, ...b.aliases].every((n) =>
            /^[\p{L}\d][\p{L}\d .'-]{1,49}$/u.test(n),
          ) &&
          b.officialStarts.length,
      );
      for (const x of b.hostRules) {
        fields(x, "host scope");
        check(
          valid(x.host) &&
            x.scope === "exact" &&
            (!owned.has(x.host) ||
              (["canada.ca", "www.canada.ca"].includes(x.host) &&
                data.government.members.includes(b.id))),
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
        "id category host pathRule origin language region neighbor resumeEntryId sourceRefs reviewedAt",
      );
      check(
        ["REMOTE_SUPPORT", "DEVICE_CODE"].includes(b.category) &&
          b.resumeEntryId === b.id &&
          valid(b.host) &&
          safe(b.origin) &&
          ["CA", "US"].includes(b.region) &&
          /^[a-z]{2,3}$/.test(b.language) &&
          b.neighbor === "/" &&
          safe(entry(b)) &&
          b.pathRule.length > 1 &&
          b.sourceRefs.some((id) => by(id).referenceUrl === entry(b)) &&
          !paths.has(entry(b)),
      );
      owned.add(b.host);
      paths.add(entry(b));
    }
  }
  fields(data.release, "packagedAt rulesPublishedAt");
  check(
    date(data.release.packagedAt) &&
      date(data.release.rulesPublishedAt) &&
      data.release.rulesPublishedAt <= data.release.packagedAt,
  );
  check(
    by("government").referenceUrl === data.government.start &&
      data.government.members.every((id) =>
        brands.some((b) => b.id === id && b.group === "gov"),
      ),
  );
  structural(data);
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
        t.ruleId < 80000 &&
        !seen.has(t.ruleId),
    );
    seen.add(t.value);
    seen.add(t.ruleId);
    return rule(t.value, t.ruleId);
  });
}

// Require both a standalone lure AND a second access-related registrant.
// No arbitrary path, suffix expression or vendor-supplied pattern.
export function structural(data) {
  const sets = Object.fromEntries(
      data.structuralRules.map((r) => [setId(data, r), []]),
    ),
    seen = new Set();
  for (const r of data.structuralRules) {
    fields(
      r,
      "ruleId group host scope reason sourceId regression reviewedAt owner",
    );
    const b = data.brands.find((x) => x.id === r.sourceId);
    check(
      r.sourceId === "government"
        ? r.group === "gov" && r.host === "www.canada.ca"
        : (r.group === "delivery"
            ? b?.group === "life" &&
              [
                "dhl",
                "canpar",
                "fido",
                "virginplus",
                "publicmobile",
                "us-usps",
                "us-verizon",
                "us-t-mobile",
              ].includes(b.id)
            : b?.group === r.group) &&
            b.hostRules.some((x) => x.host === r.host),
    );
    check(
      ["bank", "gov", "delivery", "account"].includes(r.group) &&
        r.scope === "main_frame" &&
        r.reason === "full-host-lure-and-access-domain" &&
        r.owner &&
        r.regression &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.reviewedAt) &&
        new Date(r.reviewedAt).toISOString().startsWith(r.reviewedAt) &&
        r.reviewedAt >=
          (b?.reviewedAt ||
            data.sources.find((x) => x.id === r.sourceId).checkedAt) &&
        r.reviewedAt <= data.release.rulesPublishedAt &&
        host(r.host) === r.host &&
        Number.isInteger(r.ruleId) &&
        r.ruleId >= 80000 &&
        r.ruleId < 100000 &&
        !seen.has(r.ruleId) &&
        !seen.has(r.host),
    );
    seen.add(r.ruleId);
    seen.add(r.host);
    const regexFilter =
      String.raw`^https?://` +
      r.host.replaceAll(".", "\\.") +
      String.raw`\.(login|verify)\.(secure|login)-[a-z0-9]+\.(com|net|org)\.?(:[0-9]+)?/`;
    check(regexFilter.length < 400);
    const excludedRequestDomains = [
      ...new Set(
        data.brands.flatMap((b) =>
          b.hostRules.map((x) => suffix(x.host).domain),
        ),
      ),
    ];
    sets[setId(data, r)].push({
      id: r.ruleId,
      priority: 1,
      action: { type: "block" },
      condition: {
        regexFilter,
        excludedRequestDomains,
        resourceTypes: ["main_frame"],
      },
    });
  }
  check(
    data.structuralRules.length <= 100 &&
      Object.values(sets).every((s) => s.length),
  );
  return sets;
}

// Advanced adds a separate case per scope and category. The exact host must be
// followed by a sign-in label and a numbered verification registrant.
export function packagedSets(data) {
  const sets = structural(data);
  let i = 0;
  for (const [id, rows] of Object.entries(sets)) {
    const first = structuredClone(rows[0]);
    first.id = 90001 + i++;
    const host = data.structuralRules.find((r) => r.ruleId === rows[0].id).host;
    first.condition.regexFilter =
      "^https?://" +
      host.replaceAll(".", "\\.") +
      String.raw`\.signin\.verify-(account|identity)-[0-9]{3,8}\.(com|net|org)\.?(:[0-9]+)?/`;
    sets["adv_" + id] = [first];
  }
  for (const {set,rule} of defaultProtection(data)) {
    check(Object.hasOwn(sets,set));
    sets[set].push(rule);
  }
  return sets;
}
