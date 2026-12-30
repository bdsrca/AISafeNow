import { localRisk } from "./screen.js";
import { scope, regional } from "./region.js";
import factory from "./defaults.json" with { type: "json" };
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
export function defaults(data, ..._ignored) {
  void _ignored;
  const base = Object.fromEntries(
    Object.entries(structuredClone(factory)).filter(
      ([k]) => !["groups", "categories"].includes(k),
    ),
  );
  return { ...base, catalogVersion: data.version, locale: "en" };
}
// Only explicit differences and schema identifiers go to disk.
export function overrides(p, data, lang) {
  const base = defaults(data, lang);
  return Object.fromEntries(
    Object.entries(p).filter(
      ([key, value]) =>
        ["schemaVersion", "catalogVersion"].includes(key) ||
        JSON.stringify(value) !== JSON.stringify(base[key]),
    ),
  );
}
export function upgradeGroups(paused, prefs, groups) {
  if (!Array.isArray(paused) || !paused.every((x) => groups.includes(x)))
    throw Error();
  return prefs?.schemaVersion !== 3 &&
    ["bank", "gov", "account"].every((id) => paused.includes(id))
    ? [...groups]
    : paused;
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
      "advanced,allOff,catalogVersion,contacts,disabledBrandIds,disabledCategories,disabledScenes,locale,personalLists,regions,schemaVersion,useList",
    ) ||
    p.schemaVersion !== 3 ||
    typeof p.useList !== "boolean" ||
    !list(p.disabledCategories, 4) ||
    !p.disabledCategories.every((id) => factory.categories.includes(id)) ||
    !list(p.disabledScenes, 2) ||
    !p.disabledScenes.every((id) =>
      ["DEVICE_CODE", "REMOTE_SUPPORT"].includes(id),
    ) ||
    p.catalogVersion !== data.version ||
    typeof p.allOff !== "boolean" ||
    typeof p.advanced !== "boolean" ||
    !list(p.regions, 2) ||
    !p.regions.length ||
    !p.regions.every((id) => factory.regions.includes(id)) ||
    !["en", "zh", "fr", "es"].includes(p.locale) ||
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
  p = structuredClone(p);
  // Older exports and profiles can still include the retired display option.
  delete p.largeText;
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
  } else if ([2, 3].includes(p.schemaVersion)) {
    if (
      p.schemaVersion === 2 &&
      [
        "disabledCategories",
        "disabledScenes",
        "useList",
        "advanced",
        "regions",
      ].some((k) => Object.hasOwn(p, k))
    )
      throw Error();
    p = { ...fresh, ...p };
    old = p.disabledBrandIds;
    allOff = p.allOff;
    rest = p;
    if (!Array.isArray(old) || !old.every((x) => typeof x === "string"))
      throw Error();
  } else throw Error();
  // A merged brand stays off only if every predecessor was off.
  const disabledBrandIds = ids.filter((id) => {
    const previous = data.predecessors?.[id] || [id];
    return (
      allOff ||
      rest.disabledCategories?.includes(
        data.brands.find((x) => x.id === id)?.group,
      ) ||
      previous.every((x) => old.includes(x))
    );
  });
  return validate(
    {
      ...rest,
      schemaVersion: 3,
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
  if (
    prefs !== undefined &&
    JSON.stringify(prefs) !== JSON.stringify(overrides(next, data, lang))
  )
    await store.set({ prefs: overrides(next, data, lang) });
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
    return [
      parts.map(label).join(" "),
      label(parts.join("")),
      label(parts.join("-")),
    ];
  });
}
// Limit scenario hints to a reviewed brand and an adjacent action in the
// hostname, or a branded host followed by an exact first path component.
// Never use query strings, fragments, page text or form values.
const scenarios = new Map();
for (const [
  ids,
  reason,
  actions,
] of /** @type {Array<[string[],string,string]>} */ ([
  [
    ["canadapost", "us-usps"],
    "PARCEL",
    "redelivery redeliver postage delivery-fee shipping-fee unpaid-postage relivraison frais-livraison reentrega reenvio reenvío franqueo 补邮费 补运费 重新投递",
  ],
  [
    ["cra", "us-irs"],
    "TAX",
    "refund tax-refund rebate tax-debt unpaid-tax tax-payment remboursement impots-dus reembolso deuda-fiscal devolucion devolución 退税 补税 欠税",
  ],
  [
    ["interac", "us-zelle"],
    "TRANSFER",
    "claim-money receive-money accept-payment accept-transfer claim-payment deposit-funds accepter-virement recevoir-argent cobrar-dinero recibir-dinero aceptar-pago 收款 领取转账 接收转账",
  ],
])) {
  const cues = actions
    .split(" ")
    .map((x) => ({ path: x, host: x.split("-").map(label).join(" ") }));
  for (const id of ids) scenarios.set(id, { reason, cues });
}
function scenarioFor(b, phrase, url) {
  const scenario = scenarios.get(b.id);
  if (!scenario) return;
  const name = b.words.find((w) => phrase.includes(" " + w + " "));
  if (!name) return;
  let first = "";
  try {
    first = decodeURIComponent(url.pathname.split("/", 2)[1])
      .normalize("NFC")
      .toLowerCase();
  } catch {}
  if (
    scenario.cues.some(
      (c) =>
        first === c.path ||
        phrase.includes(" " + name + " " + c.host + " ") ||
        phrase.includes(" " + c.host + " " + name + " "),
    )
  )
    return scenario.reason;
}
export const entry = (e) => "https://" + e.host + e.pathRule;
export function compile(data, p, paused = []) {
  const areas = regional(data, p);
  const brands = data.brands
    .filter(
      (b) =>
        (scope(b) === "global" || !b.region || areas.includes(b.region)) &&
        !p.disabledBrandIds.includes(b.id),
    )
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
  const activeIds = new Set(brands.map(b => b.id));
  const enabled = new Set(data.brands.filter(b => activeIds.has(b.id) &&
    !paused.includes(b.group)).map(b => b.id));
  const official = new Set(data.brands.flatMap(b =>
    b.hostRules.map(r => suffix(r.host).domain)));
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

    const e = data.sensitive.find(
      (e) =>
        e.host === h &&
        !u.port &&
        u.protocol === "https:" &&
        e.pathRule.replace(/\/$/, "") === u.pathname.replace(/\/$/, ""),
    );
    if (e && !p.disabledScenes.includes(e.category))
      return { action: "PAUSE", reason: e.category, id: e.id, host: h };
    const s = suffix(h);
    if (trusted.has(h) || !(s.isIcann || s.isPrivate)) return silent;
    // A country-specific Google hostname is not a deceptive google.com prefix.
    if (h === "google.com.hk" || h === "www.google.com.hk") return silent;
    // A hosting suffix is not a brand signal. Require an adjacent access cue.
    const tokens = tokensOf(h.slice(0, -s.publicSuffix.length - 1));
    const cues = tokens.filter((x) => lures.has(x));
    const phrase = " " + tokens.join(" ") + " ";
    if (!s.isPrivate) {
      for (const b of brands) {
        if (
          !scenarios.has(b.id) ||
          b.hosts.some((d) => h === d || h.endsWith("." + d))
        )
          continue;
        const reason = scenarioFor(b, phrase, u);
        if (reason) return { action: "WARN", reason, host: h, id: b.id };
      }
    }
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
    if (!s.isPrivate && !official.has(s.domain)) {
      const risk = localRisk(s.domain, s.publicSuffix, h, enabled, paused);
      if (risk) return {action:"WARN", ...risk, host:h};
    }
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
          (!b.id.startsWith("dir-") || (!s.isPrivate && !tokens.some(x => ["help","guide","news","tutorial","review","training","docs"].includes(x)))) &&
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
