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
    schemaVersion: 1,
    locale: lang.startsWith("zh") ? "zh" : "en",
    largeText: false,
    enabledBrands: data.brands.map((b) => b.id),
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
      "contacts,enabledBrands,largeText,locale,personalLists,schemaVersion",
    ) ||
    p.schemaVersion !== 1 ||
    !["en", "zh"].includes(p.locale) ||
    typeof p.largeText !== "boolean" ||
    !list(p.enabledBrands, data.brands.length) ||
    !p.enabledBrands.every((id) => data.brands.some((b) => b.id === id)) ||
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
export function migrate(p, data, lang) {
  if (p === undefined) return defaults(data, lang);
  return validate(
    p.schemaVersion === 0
      ? { ...defaults(data, lang), ...p, schemaVersion: 1 }
      : p,
    data,
  );
}
export const entry = (e) => "https://" + e.host + e.pathRule;
export function compile(data, p) {
  const brands = data.brands
    .filter((b) => p.enabledBrands.includes(b.id))
    .map((b) => ({
      id: b.id,
      hosts: b.hostRules.map((r) => r.host),
      words: b.names.map((n) => n.toLowerCase().replaceAll(" ", "")),
    }));
  for (const b of p.personalLists.watch)
    brands.push({
      id: "user:" + b.host,
      hosts: [b.host],
      words: [b.name.toLowerCase().replaceAll(" ", "")],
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
    const tokens = h.split(/[.-]/),
      lure = tokens.some((w) =>
        /^(login|verify|secure|signin|password|登录|验证)$/.test(w),
      );
    let weak = false;
    for (const b of brands) {
      if (b.hosts.includes(h)) continue;
      const bait = b.hosts.some(
        (d) => h.startsWith(d + ".") && s.domain !== suffix(d).domain,
      );
      const match = b.words.some((w) => tokens.includes(w));
      if (
        bait ||
        (match && lure && !b.hosts.some((d) => s.domain === suffix(d).domain))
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
