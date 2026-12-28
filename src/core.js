import { parse } from "tldts";
export const suffix = (h) => parse(h, { allowPrivateDomains: true });
export function host(input) {
  if (
    typeof input !== "string" ||
    input.length > 2048 ||
    /[\p{C}*\\\s]/u.test(input)
  )
    throw Error();
  const value = /^https?:\/\//i.test(input) ? input : "https://" + input;
  if (
    !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value) ||
    (/^[^:/]+:(?!\d+(?:[/?#]|$))/.test(input) && !/^https?:\/\//i.test(input))
  )
    throw Error();
  if (/^https?:\/\/[^/?#]*:([/?#]|$)/i.test(value)) throw Error();
  const u = new URL(value),
    h = u.hostname.replace(/\.$/, "");
  const s = suffix(h);
  if (
    u.username ||
    u.password ||
    !s.domain ||
    s.isIp ||
    h.length > 253 ||
    !h.split(".").every((x) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))
  )
    throw Error();
  return h;
}
export function rule(h, id) {
  return {
    id,
    priority: 1,
    action: { type: "block" },
    condition: {
      regexFilter:
        "^https?://([^/@?#]*@)?" +
        h.replaceAll(".", "\\.") +
        "\\.?(:[0-9]+)?(/|$)",
      resourceTypes: ["main_frame"],
    },
  };
}
export function rules(list) {
  const ids = new Set();
  return [...list].sort().map((h) => {
    let n = 0;
    for (const c of h) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
    let id = 100000 + (n % 1000000000);
    while (ids.has(id)) id++;
    ids.add(id);
    return rule(h, id);
  });
}
export function defaults(data, lang) {
  return {
    schemaVersion: 2,
    catalogVersion: data.version,
    allOff: false,
    locale: lang.startsWith("zh") ? "zh" : "en",
    largeText: false,
    disabledBrandIds: [],
    personalLists: { block: [], trust: [], watch: [] },
    contacts: [],
  };
}
export function validate(p, data) {
  const keys = (o, s) => Object.keys(o).sort().join() == s;
  const list = (a, max) =>
    Array.isArray(a) && a.length <= max && new Set(a).size === a.length;
  const name = (n) =>
    typeof n === "string" && /^[\p{L}\p{N} .'-]{1,40}$/u.test(n) && n.trim();
  const valid = (h) => host(h) === h;
  const l = p.personalLists;
  if (
    !keys(
      p,
      "allOff,catalogVersion,contacts,disabledBrandIds,largeText,locale,personalLists,schemaVersion",
    ) ||
    p.schemaVersion !== 2 ||
    p.catalogVersion !== data.version ||
    typeof p.allOff !== "boolean" ||
    !["en", "zh"].includes(p.locale) ||
    typeof p.largeText !== "boolean" ||
    !list(p.disabledBrandIds, data.brands.length) ||
    !p.disabledBrandIds.every((id) => data.brands.some((b) => b.id === id)) ||
    !keys(l, "block,trust,watch") ||
    ![l.block, l.trust].every((a) => list(a, 100) && a.every(valid)) ||
    !list(l.watch, 100) ||
    !l.watch.every(
      (b) => keys(b, "host,name") && name(b.name) && valid(b.host),
    ) ||
    new Set(l.watch.map((b) => b.host)).size !== l.watch.length ||
    !list(p.contacts, 2) ||
    !p.contacts.every(
      (c) =>
        keys(c, "name,phone") &&
        name(c.name) &&
        typeof c.phone === "string" &&
        /^\+?[0-9 ()-]{5,30}$/.test(c.phone) &&
        c.phone.replace(/\D/g, "").length >= 5,
    )
  )
    throw Error();
  return p;
}

const original =
  "td rbc bmo cibc scotiabank cra ircc canadapost microsoft google".split(" ");
export function migrate(p, data, lang) {
  const fresh = defaults(data, lang);
  if (p === undefined) return fresh;
  const ids = data.brands.map((b) => b.id);
  let old, allOff, rest;
  if ([0, 1].includes(p.schemaVersion)) {
    const { enabledBrands = original, ...legacy } = p;
    if (
      !Array.isArray(enabledBrands) ||
      !enabledBrands.every((x) => typeof x === "string")
    )
      throw Error();
    old = original.filter((id) => !enabledBrands.includes(id));
    allOff = enabledBrands.length === 0;
    rest = { ...fresh, ...legacy };
  } else if (p.schemaVersion === 2) {
    old = p.disabledBrandIds;
    allOff = p.allOff;
    rest = p;
    if (!Array.isArray(old) || !old.every((x) => typeof x === "string"))
      throw Error();
  } else throw Error();
  // A merged brand stays off only if every predecessor was off.
  const disabledBrandIds = ids.filter((id) => {
    const previous = data.predecessors?.[id] || [id];
    return allOff || previous.every((x) => old.includes(x));
  });
  return validate(
    {
      ...rest,
      schemaVersion: 2,
      catalogVersion: data.version,
      disabledBrandIds,
      allOff,
    },
    data,
  );
}
export async function loadPreferences(store, data, lang) {
  const { prefs } = await store.get("prefs");
  const next = migrate(prefs, data, lang);
  if (prefs !== undefined && JSON.stringify(prefs) !== JSON.stringify(next))
    await store.set({ prefs: next });
  return next;
}
// Match only reviewed labels via Chrome's IDNA encoder. No arbitrary Unicode display.
function tokensOf(h) {
  return h
    .split(".")
    .flatMap((x) => (x.startsWith("xn--") ? [x] : x.split("-")));
}
function label(s) {
  return new URL("https://" + s + ".invalid").hostname.split(".")[0];
}
const lures = new Set(
  "login verify secure signin password connexion verification vérification valider 登录 登入 验证 驗證 登錄"
    .split(" ")
    .map(label),
);
function aliases(names) {
  return names.flatMap((n) => {
    const parts = n
      .toLowerCase()
      .split(/[ .'-]+/)
      .filter(Boolean);
    if (!parts.length) return [];
    return [parts.map(label).join(" "), label(parts.join(""))];
  });
}
export const entry = (e) => "https://" + e.host + e.pathRule;
export function compile(data, p) {
  const brands = data.brands
    .filter((b) => !p.disabledBrandIds.includes(b.id))
    .map((b) => ({
      id: b.id,
      hosts: b.hostRules.map((r) => r.host),
      words: aliases(b.aliases || b.names),
    }));
  for (const b of p.personalLists.watch)
    brands.push({
      id: "user:" + b.host,
      hosts: [b.host],
      words: aliases([b.name]),
    });
  const blocked = new Set(p.personalLists.block),
    trusted = new Set(p.personalLists.trust);
  return (raw) => {
    const silent = { action: "SILENT" };
    let u, h;
    try {
      u = new URL(raw);
      if (!["https:", "http:"].includes(u.protocol)) return silent;
      h = host(u.hostname);
    } catch {
      return silent;
    }
    if (blocked.has(h)) return { action: "BLOCK", reason: "PERSONAL_BLOCK" };
    if (data.threats.some((t) => t.value === h))
      return { action: "BLOCK", reason: "CURATED_BLOCK" };
    const e = data.sensitive.find(
      (e) =>
        e.host === h &&
        !u.port &&
        u.protocol === "https:" &&
        e.pathRule.replace(/\/$/, "") === u.pathname.replace(/\/$/, ""),
    );
    if (e) return { action: "PAUSE", reason: e.category, id: e.id, host: h };
    const s = suffix(h);
    if (trusted.has(h) || !(s.isIcann || s.isPrivate)) return silent;
    // A hosting suffix is not a brand signal. Require an adjacent access cue.
    const tokens = tokensOf(h.slice(0, -s.publicSuffix.length - 1));
    const cues = tokens.filter((x) => lures.has(x));
    const phrase = " " + tokens.join(" ") + " ";
    if (
      data.government &&
      brands.some((b) => data.government.members.includes(b.id)) &&
      data.government.hosts.some(
        (d) => h.startsWith(d + ".") && s.domain !== suffix(d).domain,
      )
    )
      return {
        action: "WARN",
        reason: "DECEPTIVE_HOST",
        host: h,
        id: "government",
      };
    let weak = false;
    for (const b of brands) {
      if (b.hosts.includes(h)) continue;
      const bait = b.hosts.some(
        (d) => h.startsWith(d + ".") && s.domain !== suffix(d).domain,
      );
      const match = b.words.some((w) => phrase.includes(" " + w + " "));
      if (
        bait ||
        (match &&
          b.words.some((w) =>
            cues.some(
              (c) =>
                phrase.includes(" " + w + " " + c + " ") ||
                phrase.includes(" " + c + " " + w + " "),
            ),
          ) &&
          !b.hosts.some((d) => s.domain === suffix(d).domain))
      )
        return {
          action: "WARN",
          reason: bait ? "DECEPTIVE_HOST" : "LOOKALIKE_WITH_LURE",
          host: h,
          id: b.id,
        };
      weak ||= match;
    }
    return weak ? { ...silent, reason: "WEAK_SIGNAL" } : silent;
  };
}
