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
    if (errors.includes(url)) failures.push({ index, actual: decide(url).action,
      blocked: filters.some((pattern) => pattern.test(url)) });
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
  a.throws(() => migrate({ ...q, schemaVersion: 3 }, data, "en"));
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
  if(process.env.SAFENOW_ARTIFACT_DIR)fs.writeFileSync(process.env.SAFENOW_ARTIFACT_DIR+"/timings.json",JSON.stringify(times))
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
    a.equal(migrated.largeText, true);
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
