import { deliveryRegion, expandedChannel } from "./auto-policy.js";
import { extendedTarget } from "./screen.js";
import { autoKey, withinScope, financeChannel, consensusChannel, sizeLimit } from "./auto-policy.js";
import { bankRegion } from "./bank-policy.js";
import { host, rule, suffix } from "./core.js";
const offset = 1100000000;
export const capacity = 1500;
const check = (ok, code = "invalidList") => {
  if (!ok) throw Error(code);
};
const decode = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const exact = (o, fields) =>
  check(Object.keys(o).sort().join() === fields.split(" ").sort().join());
const id = (s) => typeof s === "string" && /^[a-z0-9-]{1,50}$/.test(s);
export function safeTarget(h, data) {
  check(typeof h === "string" && h === host(h));
  const d = suffix(h);
  check(d.isIcann && !d.isPrivate && d.domain === h);
  const reserved = [
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "github.io",
    "github.com",
    "gitlab.com",
    "dropbox.com",
    "onedrive.live.com",
    "sharepoint.com",
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "google.com",
    "googleusercontent.com",
    "cloudflare.com",
    "fastly.net",
    "pages.dev",
    "notion.site",
    "vercel.app",
    "wordpress.com",
    "blogspot.com",
    "wixsite.com",
    "web.app",
    "linktr.ee",
  ];
  check(
    !reserved.includes(h) &&
      !data.brands.some((b) =>
        b.hostRules.some((r) => suffix(r.host).domain === h),
      ) &&
      !data.sensitive.some((e) => suffix(e.host).domain === h) &&
      !data.sources.some(
        (s) => suffix(new URL(s.referenceUrl).hostname).domain === h,
      ),
  );
}
export async function verifyList(
  bundle,
  trust,
  data,
  now = Date.now(),
  floor = null,
) {
  exact(bundle, "bytes signature keyId");
  const { bytes, signature, keyId } = bundle;
  check(
    id(keyId) &&
      Object.hasOwn(trust.keys, keyId) &&
      typeof bytes === "string" &&
      bytes.length <= 350000 &&
      typeof signature === "string" &&
      signature.length === 88,
  );
  const raw = decode(bytes),
    sig = decode(signature);
  check(raw.length <= 256000 && sig.length === 64);
  const key = await crypto.subtle.importKey(
    "spki",
    decode(trust.keys[keyId]),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  check(
    await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sig,
      raw,
    ),
  );
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(raw),
    m = JSON.parse(text);
  const consensus = m.channel === consensusChannel;
  const expanded = consensus || m.channel === expandedChannel;
  const combined = expanded || m.channel === financeChannel;
  exact(
    m,
    "schema channel version keyId issued expires count source sourceVersion entries revoke" + (combined ? " notices" : "") + (consensus ? " consensus" : ""),
  );
  check(
    text === JSON.stringify(m) &&
      (combined ? m.schema === (consensus ? 4 : expanded ? 3 : 2) && keyId === autoKey :
        m.schema === 1 && m.channel === "safenow-na-v2" && m.source !== "safenow-finance") &&
      keyId === m.keyId &&
      Number.isSafeInteger(m.version) &&
      m.version > 0 &&
      trust.sources.includes(m.source) &&
      id(m.sourceVersion),
  );
  check(
    !floor ||
      m.version > floor.version ||
      (m.version === floor.version && floor.digest === digest),
  );
  check(
    Number.isSafeInteger(m.issued) &&
      Number.isSafeInteger(m.expires) &&
      m.issued <= now &&
      m.expires > m.issued && m.expires - m.issued <= 7 * 86400000,
  );
  check(now < m.expires, "expiredList");
  check(
    Array.isArray(m.entries) &&
      m.entries.length === m.count &&
      m.revoke === (m.count === 0),
  );
  if (keyId === autoKey) check(raw.length <= sizeLimit(m) && withinScope(m));
  check(m.count <= (consensus ? capacity : 850), "failedList");
  let prev = "";
  const rules = m.entries.map((e, i) => {
    exact(e, "host expires region");
    check(["global", "CA", "US"].includes(e.region));
    check(
      Number.isSafeInteger(e.expires) &&
        e.expires === m.expires &&
        e.host > prev,
    );
    check(now < e.expires, "expiredList");
    safeTarget(e.host, data);
    prev = e.host;
    return rule(e.host, offset + i);
  });
  return {
    rules,
    groups: m.entries.map((e) => bankRegion(e.host) ? "bank" :
      deliveryRegion(e.host) ? "delivery" : consensus && m.consensus.includes(e.host) ? "account" : expanded ? extendedTarget(e.host)?.group : null),
    regions: m.entries.map((e) => e.region),
    digest,
    version: m.version,
    issued: m.issued,
    expires: m.expires,
    consensus,
    hosts: m.entries.map(e=>e.host),
    bundle,
  };
}
export function groupedRules(hosts) {
  const groups = [];
  for (let i=0;i<hosts.length;i+=2) {
    const chunk=hosts.slice(i,i+2);
    const r=rule(chunk[0],offset+groups.length);
    r.condition.regexFilter = "^https?://([^/@?#]*@)?(" +
      chunk.map(h=>h.replaceAll(".","\\.")).join("|") + ")\\.?(:[0-9]+)?(/|$)";
    groups.push(r);
  }
  return groups;
}
const owned = (r) => r.id >= offset && r.id < offset + capacity;
const same = (a, b) =>
  a.id === b.id &&
  a.action.type === "block" &&
  a.condition.regexFilter === b.condition.regexFilter &&
  String(a.condition.resourceTypes) === "main_frame" &&
  Object.keys(a.condition).every((k) =>
    ["regexFilter", "resourceTypes"].includes(k),
  );
async function apply(dnr, wanted) {
  const all = await dnr.getDynamicRules(),
    before = all.filter(owned);
  const removeRuleIds = before
    .filter((a) => !wanted.some((b) => same(a, b)))
    .map((x) => x.id);
  const addRules = wanted.filter((b) => !before.some((a) => same(a, b)));
  if (!removeRuleIds.length && !addRules.length) return;
  const others = all.filter((r) => !owned(r));
  check(
    wanted.length + Math.max(others.length, 100) <=
      dnr.MAX_NUMBER_OF_DYNAMIC_RULES &&
      wanted.length +
        Math.max(others.filter((r) => r.condition.regexFilter).length, 100) <=
        dnr.MAX_NUMBER_OF_REGEX_RULES,
    "failedList",
  );
  await dnr.updateDynamicRules({ removeRuleIds, addRules });
  const live = (await dnr.getDynamicRules()).filter(owned);
  check(
    wanted.length === live.length &&
      wanted.every((b) => live.some((a) => same(a, b))),
    "failedList",
  );
}
export async function reconcileList(
  store,
  dnr,
  trust,
  data,
  enabled,
  now = Date.now(),
  regions = ["CA", "US"],
  incoming = null,
  bankPaused = false,
  paused = [],
) {
  try {
    const {
      listActive: active,
      listPending: pending,
      listFloor: floor,
      listChecked: checked,
    } = await store.get([
      "listActive",
      "listPending",
      "listFloor",
      "listChecked",
    ]);
    let chosen = null,
      status = "unavailable";
    for (const bundle of [incoming, trust.bundle, pending, active]) {
      if (!bundle) continue;
      try {
        const item = await verifyList(bundle, trust, data, now, floor);
        if (
          !enabled &&
          (bundle === trust.bundle || bundle === incoming) &&
          item.rules.length &&
          floor?.digest !== item.digest
        )
          continue;
        if (!chosen || item.version > chosen.version) {
          chosen = item;
          status = bundle === trust.bundle || bundle === incoming ||
            (!trust.bundle && !incoming && !pending) ? "active" : "fallback";
        }
      } catch (e) {
        if (!chosen)
          status = ["expiredList", "failedList"].includes(e.message)
            ? e.message
            : "invalidList";
      }
    }
    if (chosen) {
      const { version, digest, bundle } = chosen;
      const changed = floor?.digest !== digest || !active || !!pending;
      if (changed) await store.set({ listPending: bundle });
      // Check the entire signed batch before filtering. Stable IDs survive region changes.
      const selected = chosen.rules.filter(
        (_, i) =>
          !(bankPaused && chosen.groups[i] === "bank") &&
          !paused.includes(chosen.groups[i]) &&
          (chosen.regions[i] === "global" || regions.includes(chosen.regions[i])),
      );
      const wanted = chosen.consensus ? groupedRules(chosen.hosts.filter((_,i)=>
        !(bankPaused && chosen.groups[i] === "bank") &&
        !paused.includes(chosen.groups[i]) &&
        (chosen.regions[i] === "global" || regions.includes(chosen.regions[i])))) : selected;
      await apply(dnr, wanted);
      if (changed) {
        await store.set({
          listActive: bundle,
          listChecked: now,
          listFloor: { version, digest },
        });
        await store.remove("listPending");
      }
      return {
        status: chosen.rules.length ? status : "unavailable",
        count: selected.length,
        installed: wanted.length,
        expires: chosen.expires,
        digest,
        issued: chosen.issued,
        checked: changed ? now : checked,
      };
    }
    await apply(dnr, []);
    if (pending || active) await store.remove(["listActive", "listPending"]);
    return { status, count: 0, checked };
  } catch {
    return { status: "failedList", count: null };
  }
}
