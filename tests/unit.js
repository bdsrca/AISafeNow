import fs from "node:fs";
import original from "./catalog100.json" with { type: "json" };
import { test } from "node:test";
import a from "node:assert/strict";
import {
  compile,
  defaults,
  host,
  rules,
  migrate,
  validate,
  entry,
  suffix,
} from "../src/core.js";
import { generate } from "../generator.js";
import data from "../src/data.json" with { type: "json" };
import os from "node:os";
const p = defaults(data, "en"),
  decide = compile(data, p);
// Case numbers let reviewers reproduce failures without retaining URLs or codes.
const caseReports = [];
function recordCases(expected, urls, errors) {
  const out = process.env.SAFENOW_ARTIFACT_DIR;
  if (!out) return;
  const failures = [];
  urls.forEach((url, index) => {
    if (errors.includes(url))
      failures.push({
        index,
        actual: decide(url).action,
        blocked: filters.some((pattern) => pattern.test(url)),
      });
  });
  caseReports.push({ expected, count: urls.length, failures });
  fs.writeFileSync(out + "/cases.json", JSON.stringify(caseReports, null, 2));
}
test("normal / deceptive / context", () => {
  const groups = { SILENT: [], WARN: [], PAUSE: [] };
  for (const b of original.brands) {
    const n = b.id,
      d = b.hostRules[1].host;
    groups.SILENT.push(
      b.officialStarts[0].url,
      ...[
        "news.example.com/" + n + "-login",
        "example.org/?q=" + d,
        "example.com/#" + n,
        "my" + n + "-news.com",
        "secure" + n + "inc.org",
        "blog." + d,
        n + "-news.ca",
        n + ".github.io",
        "xn--bcher-kva.de/" + n,
        "中文.ca/" + n,
      ].map((h) => "https://" + h),
    );
    groups.WARN.push(
      ...[
        d + ".verify.example.org",
        n + "-login.example.com",
        n + ".verify.foo.github.io",
      ].map((h) => "https://" + h),
    );
  }
  for (const e of original.sensitive) {
    groups.PAUSE.push(
      entry(e),
      entry(e) + "?code=SECRET",
      entry(e) + "#SECRET",
    );
    groups.SILENT.push(entry(e) + "blog", "https://" + e.host + "/");
    groups[e.category === "DEVICE_CODE" ? "WARN" : "SILENT"].push(
      "https://" + e.host + ".example.org" + e.pathRule,
    );
  }
  for (const [expected, urls] of Object.entries(groups)) {
    const unique = [...new Set(urls)];
    const errors = unique.filter((url) => decide(url).action !== expected);
    recordCases(expected, unique, errors);
    console.log(expected, unique.length, "failures", errors);
    a.deepEqual(errors, []);
  }
});
test("normalization and scope", () => {
  for (const h of [
    "com",
    "co.uk",
    "github.io",
    "https://a:b@example.com",
    "javascript:alert(1)",
    "*.example.org",
    "ftp://foo.ca",
    "a\nb.com",
    "-a.com",
    "127.0.0.1",
    "file:///a.com",
    "a..com",
  ])
    a.throws(() => host(h));
  a.equal(host("HTTPS://BÜCHER.de./a?q=x"), "xn--bcher-kva.de");
  a.equal(suffix("a.b.co.uk").domain, "b.co.uk");
  a.equal(suffix("a.b.github.io").domain, "b.github.io");
  const h = "example.org",
    re = new RegExp(rules([h])[0].condition.regexFilter, "i");
  for (const x of [h, h + ".", h + ":443", "a@" + h])
    a.ok(re.test("https://" + x + "/"));
  for (const x of ["not" + h, "sub." + h, h + ".ca", h + "@site.ca"])
    a.ok(!re.test("http://" + x + "/"));
});
test("migration, priority and privacy", () => {
  const q = migrate({ ...p, schemaVersion: 0 }, data, "zh");
  a.deepEqual(p, q);
  a.throws(() => migrate({ ...q, schemaVersion: 99 }, data, "en"));
  q.personalLists.trust = ["anydesk.com"];
  const u = entry(data.sensitive[0]) + "?secret";
  a.equal(compile(data, q)(u).action, "PAUSE");
  a.ok(!JSON.stringify(compile(data, q)(u)).includes("secret"));
  q.personalLists.block = ["anydesk.com"];
  a.equal(compile(data, q)(u).reason, "PERSONAL_BLOCK");
  q.contacts = [{ name: "<script>", phone: "123456" }];
  a.throws(() => validate(q, data));
});
test("offline intake", () => {
  const day = data.release.packagedAt,
    d = structuredClone(data);
  a.deepEqual(generate(d, day), []);
  d.sources.push({
    ...d.sources[0],
    id: "fixture",
    rights: "redistribute",
    licenseUrl: "https://example.com/",
  });
  d.threats.push({
    id: "test",
    ruleId: 1,
    matchType: "host",
    value: "test.example.com",
    action: "BLOCK",
    confidence: "approved-permanent",
    sourceId: "fixture",
    reviewedAt: day,
    expiresAt: null,
  });
  a.equal(generate(d, day).length, 1);
  for (const bad of [
    { value: "td.com" },
    { value: "co.uk" },
    { value: "github.io" },
    { value: "a.com/?x=1" },
    { expiresAt: "2026-01-01" },
    { sourceId: "td" },
    { sourceId: "none" },
    { extra: true },
    { ruleId: 100000 },
  ]) {
    a.throws(() =>
      generate({ ...d, threats: [{ ...d.threats[0], ...bad }] }, day),
    );
  }
  a.throws(() =>
    generate({ ...d, threats: Array(1001).fill(d.threats[0]) }, day),
  );
});
test("hot path", () => {
  const d = {
    ...data,
    brands: Array.from({ length: 2000 }, (_, i) => ({
      id: String(i),
      names: ["brand" + i],
      hostRules: [{ host: "brand" + i + ".ca" }],
    })),
  };
  const run = compile(d, defaults(d, "en")),
    times = [];
  for (let i = 0; i < 1200; i++) {
    const start = performance.now();
    run("https://news" + i + ".example.org/");
    if (i >= 200) times.push(performance.now() - start);
  }
  if (process.env.SAFENOW_ARTIFACT_DIR)
    fs.writeFileSync(
      process.env.SAFENOW_ARTIFACT_DIR + "/timings.json",
      JSON.stringify(times),
    );
  const p95 = times.sort((a, b) => a - b)[949];
  console.log(os.cpus()[0].model, "p95 ms", p95);
  a.ok(p95 <= 10);
});
test("personal settings and duplicate handling", () => {
  const q = defaults(data, "zh-CN");
  q.personalLists.watch.push({ host: "demobank.example", name: "DemoBank" });
  const run = compile(data, validate(q, data));
  a.equal(run("https://demobank.example.verify.example.org").action, "WARN");
  a.equal(
    run("https://demo.example/path?next=https://td.com").action,
    "SILENT",
  );
  a.equal(run("https://td.com.verify.unknownsuffix").action, "SILENT");
  a.equal(run("https://nottd-login.example.com").action, "SILENT");
  q.personalLists.block = ["demo.example", "demo.example"];
  a.throws(() => validate(q, data));
  q.personalLists.block = Array.from(
    { length: 101 },
    (_, i) => i + ".example.com",
  );
  a.throws(() => validate(q, data));
});
test("migration and failed writes", async () => {
  const { loadPreferences } = await import("../src/core.js");
  const ids = original.brands.map((b) => b.id);
  const before = {
    schemaVersion: 1,
    enabledBrands: ids,
    locale: "zh",
    largeText: true,
    contacts: [{ name: "A", phone: "5550100" }],
    personalLists: { watch: [], block: ["demo.example"], trust: [] },
  };
  const next = {
    ...data,
    version: "next",
    brands: [
      ...original.brands.slice(1),
      {
        id: "newbank",
        names: ["NewBank"],
        hostRules: [{ host: "newbank.ca" }],
      },
    ],
  };
  for (const enabledBrands of [ids, ids.slice(2), [], [...ids, "removed"]]) {
    const migrated = migrate({ ...before, enabledBrands }, next, "en");
    a.deepEqual(migrated, migrate(migrated, next, "en"));
    a.equal(
      migrated.disabledBrandIds.includes("newbank"),
      !enabledBrands.length,
    );
    a.equal(
      migrated.disabledBrandIds.includes("rbc"),
      !enabledBrands.includes("rbc"),
    );
    a.equal(Object.hasOwn(migrated, "largeText"), false);
    a.equal(migrated.locale, "zh");
    a.deepEqual(migrated.contacts, before.contacts);
    a.deepEqual(migrated.personalLists, before.personalLists);
    a.equal(
      compile(next, migrated)("https://newbank-login.example.org").action,
      enabledBrands.length ? "WARN" : "SILENT",
    );
  }
  const merged = migrate(
    { ...before, enabledBrands: ids.slice(2) },
    { ...next, predecessors: { newbank: ["td", "rbc"] } },
    "en",
  );
  a.ok(merged.disabledBrandIds.includes("newbank"));
  const storage = {
    get: async () => ({ prefs: before }),
    set: async () => {
      throw Error("disk");
    },
  };
  await a.rejects(loadPreferences(storage, next, "en"), /disk/);
  a.equal(before.schemaVersion, 1);
});

import { structural } from "../generator.js";
const filters = Object.values(structural(data))
  .flat()
  .map((x) => new RegExp(x.condition.regexFilter, "i"));
function corpus(expected, urls) {
  const errors = urls.filter(
    (u) => decide(u).action !== expected || filters.some((re) => re.test(u)),
  );
  recordCases(expected, urls, errors);
  console.log("additional", expected, urls.length, "failures", errors);
  a.deepEqual(errors, []);
}
test("independent benign corpus", () => {
  const sites = [
    "www.example.org",
    "news.example.net",
    "campus.ac.uk",
    "bibliotheque.example.fr",
    "my-school.edu.au",
    "example.co.jp",
    "example.com.br",
    "example.ca",
    "example.co.nz",
    "media.github.io",
    "news.pages.dev",
    "school.blogspot.com",
    "login.partner.example.org",
    "help.example.com",
    "international.example.net",
    "tv.example.org",
    "local.example.com",
    "例子.中国",
    "école.example.ca",
    "museum.example.org",
    "public.example.org",
    "college.example.edu",
    "sports.example.com",
    "updates.example.ca",
    "clinic.example.org",
    "partners.example.ca",
  ];
  const topics = [
    "td",
    "cra",
    "ircc",
    "bell",
    "rogers",
    "interac",
    "rbc",
    "bmo",
    "apple",
    "google",
    "gmail",
    "github",
    "canada-post",
    "national-bank",
    "connexion",
    "登录",
    "验证",
    "Microsoft",
    "poste",
    "account",
  ];
  const urls = sites.flatMap((site) =>
    topics.map(
      (word) =>
        "https://" +
        word +
        "-news." +
        site +
        "/help/" +
        word +
        "?next=easyweb.td.com.verify.secure-123.org#signin",
    ),
  );
  for (const h of [
    "easyweb.td.com",
    "secure.royalbank.com",
    "www1.bmo.com",
    "www.cibconline.cibc.com",
    "secure.scotiabank.com",
    "accounts.google.com",
    "login.live.com",
    "login.microsoftonline.com",
    "www.canada.ca",
    "www.canadapost-postescanada.ca",
    "bell-music.example.org",
    "apple-orchards.example.org",
    "td-classroom.example.org",
    "canada-hockey-post.example.org",
    "post-login.example.org",
    "canada-verify.example.org",
    "xn--bcher-kva.example.org",
  ])
    urls.push("https://" + h + "/login");
  a.equal(new Set(urls).size, urls.length);
  corpus("SILENT", urls);
  for (const rule of Object.values(packagedSets(data)).flat()) {
    const check = new RegExp(rule.condition.regexFilter, "i");
    a.ok(!urls.some((url) => check.test(url)));
  }
});
test("directory and reviewed phrases", () => {
  const positive = [],
    normal = [];
  for (const b of data.brands) {
    const token = b.aliases[0].toLowerCase().replaceAll(" ", "-");
    positive.push(
      "https://" + token + ".verify.example.org",
      "https://" + b.hostRules[0].host + ".check.example.org",
    );
    normal.push(
      b.officialStarts[0].url,
      ...[
        "news.example.org/" + token,
        "media.example.com/?q=" + token,
        token + "-club.example.org",
        token + ".pages.dev",
        "my" + token + "-conference.example.org",
      ].map((x) => "https://" + x),
    );
  }
  for (const e of data.sensitive) {
    a.equal(decide(entry(e)).action, "PAUSE");
    a.equal(decide("https://" + e.host + e.neighbor).action, "SILENT");
    a.equal(decide(entry(e) + "-news").action, "SILENT");
  }
  positive.push(
    ...[
      "canada-post.login",
      "postes-canada.connexion",
      "td.登录",
      "td.验证",
      "rbc.vérification",
      "banque-nationale.connexion",
    ].map((h) => "https://" + h + ".example.org"),
  );
  corpus("WARN", positive);
  corpus("SILENT", normal);
  for (const brands of [data.brands, [...data.brands].reverse()]) {
    a.equal(
      compile({ ...data, brands }, p)("https://canada.ca.example.org").id,
      "government",
    );
  }
});
test("bounded static templates with ownership and negative controls", () => {
  for (const [i, r] of data.structuralRules.entries()) {
    const bait = r.host + ".verify.secure-726.org";
    a.ok(
      filters.some((f) => f.test("https://" + bait + "/")),
      r.regression,
    );
    for (const host of [
      r.host,
      "prefix." + bait,
      bait + ".ca",
      r.host + ".login.company.com",
      r.host + ".verify.secure-726.github.io",
      r.host + ".verify.example.org",
      "example.org/?q=" + bait,
    ]) {
      a.ok(!filters.some((f) => f.test("https://" + host + "/")), host);
    }
    const d = structuredClone(data);
    d.structuralRules[i].host = ".*";
    a.throws(() => structural(d));
  }
});

import { countDay, plan, available } from "../src/region.js";
import { packagedSets } from "../generator.js";
import { verifyList, reconcileList } from "../src/threat.js";
import { prepare } from "../maintenance/intake.js";
import { generateKeyPairSync, sign } from "node:crypto";
test("D13 counted local days and D14 unavailable regions", () => {
  const when = (day) => new Date(2026, 8, day, 11);
  let stat = countDay(undefined, false, when(1));
  a.equal(stat, undefined);
  for (const day of [2, 2, 2, 3, 12, 1, 11, 12])
    stat = countDay(stat, true, when(day));
  a.deepEqual(stat, { days: 3, lastCountedDay: "2026-09-12" });
  a.equal(countDay(stat, false, when(13)), stat);
  a.equal(countDay(undefined, true, when(15)).days, 1);
  const ca = {
    ...data,
    brands: data.brands.filter((b) => b.region === "CA"),
    structuralRules: data.structuralRules.filter(
      (r) => !r.sourceId.startsWith("us-"),
    ),
  };
  a.deepEqual(available(ca), ["CA"]);
  a.deepEqual(plan(ca, { ...p, regions: ["US"] }, []), ["global_account"]);
  a.deepEqual(available({ ...data, brands: [] }), []);
  a.equal(defaults(data, "zh").locale, "en");
  a.deepEqual(p.regions, ["CA", "US"]);
  for (const [area, excluded] of [
    ["CA", "US"],
    ["US", "CA"],
  ]) {
    const check = compile(data, { ...p, regions: [area] });
    for (const [region, domain] of [
      ["CA", "www.td.com"],
      ["US", "www.chase.com"],
    ]) {
      a.equal(
        check("https://" + domain + ".verify.example.org/").action,
        region === excluded ? "SILENT" : "WARN",
      );
    }
    a.ok(
      !plan(data, { ...p, regions: [area], advanced: true }, ["bank"]).some(
        (x) => x.endsWith("bank") || x.includes(excluded),
      ),
    );
  }
  const withoutRemote = compile(data, {
    ...p,
    disabledScenes: ["REMOTE_SUPPORT"],
  });
  for (const item of data.sensitive)
    a.equal(
      withoutRemote(entry(item)).action,
      item.category === "REMOTE_SUPPORT" ? "SILENT" : "PAUSE",
    );
});
test("D05 D15 regional, partner, multilingual and advanced negatives", () => {
  const set = packagedSets(data);
  const patterns = Object.values(set)
    .flat()
    .map((r) => new RegExp(r.condition.regexFilter, "i"));
  const normal = [];
  for (const b of data.brands)
    for (const prefix of [
      "library",
      "classes",
      "nouvelles",
      "school",
      "noticias",
      "合作",
      "partner",
      "signin.partner",
    ]) {
      normal.push(
        "https://" +
          prefix +
          "." +
          b.hostRules[0].host +
          "/signin.verify-identity-726.org",
      );
    }
  for (const [key, items] of Object.entries(set)) {
    if (!key.startsWith("adv_")) continue;
    const h = data.structuralRules.find(
      (r) => r.ruleId === set[key.slice(4)][0].id,
    ).host;
    const sample = "https://" + h + ".signin.verify-account-123.org/";
    a.ok(!filters.some((f) => f.test(sample)));
    a.ok(new RegExp(items[0].condition.regexFilter).test(sample));
    for (const end of [
      "partner.ca",
      "news.org",
      "signin.school.edu",
      "signin.verify-account-123.github.io",
      "登录.example.org",
      "signin.verify-identity-123.net.ca",
    ])
      normal.push("https://" + h + "." + end + "/");
  }
  a.ok(new Set(normal).size >= 500);
  const failed = normal.filter((url) => patterns.some((re) => re.test(url)));
  recordCases("NO_HARD_BLOCK", normal, failed);
  a.deepEqual(failed, []);
});
test("D06 reviewed intake only", () => {
  const source = {
    id: "first",
    approved: true,
    commercial: true,
    redistribute: true,
    automatic: true,
    basis: "test",
    checkedAt: "2026-12-28",
    withdrawal: "revoke",
    attribution: "test",
    termsUrl: "https://example.org/",
    intervalHours: 24,
  };
  const row = {
    host: "sample-qa-only.org",
    source: "first",
    reviewed: true,
    exclusive: true,
    strictExpiry: false,
    region: "CA",
    reviewedAt: 10,
    expires: 30,
  };
  const input = {
    entries: [row],
    version: 1,
    keyId: "test",
    sourceVersion: "one",
    issued: 10,
    expires: 30,
    firstApproved: true,
  };
  const run = (i = {}, s = {}, old = []) =>
    prepare({ ...source, ...s }, { ...input, ...i }, old, 20);
  a.equal(run().count, 1);
  a.throws(() => run({}, { redistribute: false }));
  a.throws(() => run({ entries: [] }));
  a.throws(() => run({ firstApproved: false }));
  a.throws(() =>
    run({ entries: [row, { ...row, host: "other-qa-only.org" }] }, {}, [
      row.host,
    ]),
  );
  for (const bad of [
    { reviewed: false },
    { exclusive: false },
    { strictExpiry: true },
    { region: "NA" },
    { expires: 29 },
    ...[
      "google.com",
      "bit.ly",
      "github.io",
      "tinyurl.com",
      "td.com",
      "co.uk",
      "example.org/path",
      "t.co",
      "cdn.example.org",
    ].map((host) => ({ host })),
  ])
    a.throws(() => run({ entries: [{ ...row, ...bad }] }));
});
test("D07–09 offline detached signatures, replay, expiry, crash recovery and withdrawal", async () => {
  const pair = () => generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pub = (k) =>
    k.publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const key = pair(),
    second = pair();
  const trust = {
    keys: { one: pub(key), two: pub(second) },
    sources: ["first"],
  };
  const make = (version, opts = {}, k = key) => {
    const body = {
      schema: 1,
      channel: "safenow-na-v2",
      version,
      keyId: "one",
      issued: 1,
      expires: 100,
      count: 1,
      source: "first",
      sourceVersion: "v",
      entries: [{ host: "sample-qa-only.org", expires: 100, region: "global" }],
      revoke: false,
      ...opts,
    };
    const raw = Buffer.from(JSON.stringify(body));
    return {
      keyId: body.keyId,
      bytes: raw.toString("base64"),
      signature: sign("sha256", raw, {
        key: k.privateKey,
        dsaEncoding: "ieee-p1363",
      }).toString("base64"),
    };
  };
  const original = make(2),
    floor = await verifyList(original, trust, data, 10);
  for (const invalid of [
    make(1),
    make(2, { issued: 2 }),
    { ...original, signature: "" },
    { ...original, keyId: "unknown" },
    { ...original, bytes: original.bytes.slice(4) },
    make(3, {}, second),
    make(3, { expires: 5 }),
    make(3, { expires: 8 * 86400000, entries: [], count: 0, revoke: true }),
    make(3, { channel: "other" }),
    make(3, {
      entries: [{ host: "sample-qa-only.org", expires: 100, region: "ZZ" }],
    }),
  ])
    await a.rejects(verifyList(invalid, trust, data, 10, floor));
  const memory = {},
    db = {
      get: async () => memory,
      set: async (x) => Object.assign(memory, x),
      remove: async (keys) => {
        for (const k of [keys].flat()) delete memory[k];
      },
    };
  let active = rules(["personal.example"]),
    fail = false;
  const dnr = {
    MAX_NUMBER_OF_DYNAMIC_RULES: 30000,
    MAX_NUMBER_OF_REGEX_RULES: 1000,
    getDynamicRules: async () => active,
    updateDynamicRules: async ({ removeRuleIds, addRules }) => {
      if (fail) throw Error();
      active = active
        .filter((x) => !removeRuleIds.includes(x.id))
        .concat(addRules);
    },
  };
  const run = (bundle, on = true, now = 10) =>
    reconcileList(db, dnr, { ...trust, bundle }, data, on, now);
  a.equal((await run(original)).status, "active");
  a.equal(active.length, 2);
  a.equal((await run(make(3), false, 12)).checked, 10);
  a.equal((await run(make(3), true, 13)).checked, 13);
  a.equal((await run(make(1))).status, "fallback");
  a.equal((await run(make(4, { keyId: "two" }, second))).status, "active");
  delete trust.keys.one;
  await a.rejects(verifyList(original, trust, data, 10));
  const withdrawal = make(
    5,
    { keyId: "two", entries: [], count: 0, revoke: true },
    second,
  );
  fail = true;
  a.equal((await run(withdrawal, false)).status, "failedList");
  a.ok(memory.listPending);
  fail = false;
  await run(null, false);
  a.equal(active.length, 1);
  a.equal((await run(make(4, { keyId: "two" }, second))).count, 0);
  const latest = make(6, { keyId: "two" }, second);
  dnr.MAX_NUMBER_OF_REGEX_RULES = 100;
  a.equal((await run(latest)).status, "failedList");
  dnr.MAX_NUMBER_OF_REGEX_RULES = 1000;
  a.equal((await run(latest)).count, 1);
  a.equal((await run(latest, false, 101)).status, "expiredList");
  a.equal(active.length, 1);
  a.equal(
    (
      await reconcileList(
        {
          ...db,
          set: async () => {
            throw Error();
          },
        },
        dnr,
        { ...trust, bundle: latest },
        data,
        true,
        20,
      )
    ).status,
    "failedList",
  );
});

for (const [reason, names, actions] of [
  [
    "PARCEL",
    ["canadapost", "usps"],
    ["redelivery", "postage", "relivraison", "reentrega", "补运费"],
  ],
  [
    "TAX",
    ["cra", "irs"],
    ["refund", "tax-debt", "remboursement", "reembolso", "退税"],
  ],
  [
    "TRANSFER",
    ["interac", "zelle"],
    [
      "claim-money",
      "accept-transfer",
      "recevoir-argent",
      "recibir-dinero",
      "收款",
    ],
  ],
]) {
  test("1.2 " + reason + " · 20 warnings and 100 normal URLs", () => {
    const risks = [],
      controls = [];
    for (const [index, name] of names.entries()) {
      const region = index ? "US" : "CA";
      const brand = data.brands.find(
        (b) => b.names[0].toLowerCase().replaceAll(" ", "") === name,
      );
      const official = brand.hostRules[0].host;
      const other = compile(data, { ...p, regions: [index ? "CA" : "US"] });
      const excluded = compile(data, { ...p, disabledBrandIds: [brand.id] });
      const trusted = compile(data, {
        ...p,
        personalLists: { ...p.personalLists, trust: [name + ".example.org"] },
      });
      for (const action of actions) {
        const prefix = name + "-" + action;
        risks.push(
          "https://" + name + ".example.org/" + action + "?private=1#code",
          "https://" + name + "." + action + ".example.net/",
        );
        const url = risks.at(-2);
        for (const classifier of [other, excluded, trusted])
          a.equal(classifier(url).action, "SILENT");
        a.equal(brand.region, region);
        a.equal(decide(url).id, brand.id);
        a.ok(!JSON.stringify(decide(url)).includes("private"));
        for (const normal of [
          official + "/" + action,
          "news.example.org/" + name + "/" + action,
          "media.example.org/?q=" + prefix,
          name + ".example.org/news/" + action,
          name + ".example.org/?next=" + action,
          name + ".example.org/#" + action,
          "help-" + name + "-tips-" + action + ".example.org/",
          name + "-club.example.org/" + action + "-guide",
          prefix + ".github.io/",
          "not" + name + ".example.org/" + action,
        ]) {
          controls.push("https://" + normal);
        }
      }
    }
    for (const [cases, expected] of [
      [risks, reason],
      [controls, "SILENT"],
    ]) {
      const failed = cases.filter((url) => {
        const r = decide(url);
        return (
          filters.some((re) => re.test(url)) ||
          (expected === "SILENT"
            ? r.action !== "SILENT"
            : r.action !== "WARN" || r.reason !== expected)
        );
      });
      recordCases(reason + " / " + expected, cases, failed);
      a.equal(new Set(cases).size, expected === "SILENT" ? 100 : 20);
      a.deepEqual(failed, []);
    }
  });
}

import { download, due } from "../src/updates.js";
test("public update requests are bounded, anonymous and rate limited", async (t) => {
  a.equal(due(undefined, 0), true);
  a.equal(due(10, 11), false);
  a.equal(due(10, 86400010), true);
  const request = t.mock.method(globalThis, "fetch", async () => new Response("{}"));
  const signal = new AbortController().signal;
  a.deepEqual(await download(signal), {});
  const [url, options] = request.mock.calls[0].arguments;
  a.equal(url, "https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v3.json");
  a.deepEqual(options, { method: "GET", mode: "cors", credentials: "omit",
    referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", signal });
  for (const response of [
    new Response("{}", { status: 302 }),
    new Response("{}", { status: 404 }),
    new Response("{}", { headers: { "content-length": "999999" } }),
    new Response(" ".repeat(351001) + "{}"),
    new Response("{"),
    new Response(Uint8Array.of(255)),
  ]) {
    request.mock.mockImplementation(async () => response);
    await a.rejects(download(signal));
  }
});

test("publishing emits only the signed envelope and rejects replay", async () => {
  const { execFileSync } = await import("node:child_process");
  const root = fs.mkdtempSync(os.tmpdir() + "/safenow-publication-");
  try {
    for (const dir of ["src", "maintenance"])
      fs.cpSync(dir, root + "/" + dir, { recursive: true });
    fs.copyFileSync("package.json", root + "/package.json");
    fs.symlinkSync(process.cwd() + "/node_modules", root + "/node_modules", "dir");
    fs.mkdirSync(root + "/feeds");
    const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const key = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64");
    fs.writeFileSync(root + "/src/trust.json", JSON.stringify({
      keys: { fixture: key }, sources: ["dragline"], bundle: null,
    }));
    const issued = Date.now(), expires = issued + 3600000;
    const raw = Buffer.from(JSON.stringify({
      schema: 1, channel: "safenow-na-v2", version: 1, keyId: "fixture",
      issued, expires, count: 1, source: "dragline", sourceVersion: "test",
      entries: [{ host: "sample-qa-only.org", expires, region: "global" }], revoke: false,
    }));
    fs.writeFileSync(root + "/payload", raw);
    fs.writeFileSync(root + "/sig", sign("sha256", raw, {
      key: pair.privateKey, dsaEncoding: "ieee-p1363",
    }));
    const publish = (output) => execFileSync(process.execPath,
      ["maintenance/sign.js", "publish", "payload", "sig", output],
      { cwd: root, stdio: "pipe" });
    publish("feeds/v1.json");
    const packet = JSON.parse(fs.readFileSync(root + "/feeds/v1.json", "utf8"));
    a.deepEqual(Object.keys(packet).sort(), ["bytes", "keyId", "signature"]);
    a.equal(packet.bytes, raw.toString("base64"));
    a.throws(() => publish("replayed.json"));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
