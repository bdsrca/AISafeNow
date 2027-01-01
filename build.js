import { licensed } from "./maintenance/intake.js";
import { verifyList } from "./src/threat.js";
import { available, scope } from "./src/region.js";
import fs from "node:fs";
import { build } from "esbuild";
import { generate, hash, packagedSets } from "./generator.js";
import assert from "node:assert/strict";
const read = (f) => fs.readFileSync(f, "utf8"),
  json = (f) => JSON.parse(read(f));
const data = json("src/data.json"),
  manifest = json("src/manifest.json"),
  day = data.release.packagedAt;
for (const file of ["package.json", "package-lock.json"])
  assert.equal(json(file).version, data.version);
assert.equal(json("package-lock.json").packages[""].version, data.version);
const trust = json("src/trust.json");
const sources = json("maintenance/sources.json");
assert(
  trust.sources.every((id) => sources.some((s) => s.id === id && licensed(s))),
);
if (trust.bundle) await verifyList(trust.bundle, trust, data);
for (const locale of ["zh", "fr", "es"]) {
  const copy = json("src/" + locale + ".json");
  assert.deepEqual(Object.keys(copy), Object.keys(json("src/en.json")));
  assert(Object.values(copy).every((x) => typeof x === "string" && x.trim()));
}
const rules = generate(data, day);
assert.equal(hash(read("src/data.json")), read("approved.sha256").trim());
assert.equal(data.version, manifest.version);
assert.deepEqual(
  Object.keys(json("src/en.json")),
  Object.keys(json("src/zh.json")),
);
const dir = "stage/";
fs.rmSync(dir, { recursive: true, force: true });
function put(path, value) {
  fs.mkdirSync(dir + path.slice(0, path.lastIndexOf("/") + 1), {
    recursive: true,
  });
  fs.writeFileSync(
    dir + path,
    typeof value === "string" || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2),
  );
}
assert.equal(
  manifest.background.service_worker,
  "worker-" + data.version + ".js",
);
assert.equal(rules.length, 0, "Unsigned curated data is forbidden");
put("defaults.json", read("src/defaults.json"));
manifest.declarative_net_request ??= { rule_resources: [] };
const ruleSets = Object.entries(packagedSets(data));
for (const [id, items] of ruleSets) {
  const path = "rules/" + id + ".json";
  put(path, items);
  manifest.declarative_net_request.rule_resources.push({
    id,
    enabled: !id.startsWith("adv_"),
    path,
  });
}
const areas = available(data);
assert.deepEqual(areas, ["CA", "US"]);
put(
  "region-catalog.json",
  [...areas, "global"].map((region) => ({
    region,
    version: data.version,
    reviewed: data.release.rulesPublishedAt,
    rights: "verification-only",
    brandIds: data.brands.filter((b) => scope(b) === region).map((b) => b.id),
    sets: manifest.declarative_net_request.rule_resources
      .filter((x) => x.id.startsWith(region + "_"))
      .map((x) => x.id),
    threatSources: [],
    regression: "See matching QA run D05",
  })),
);
put("manifest.json", manifest);
for (const l of ["en", "zh_CN", "fr", "es"])
  put("_locales/" + l + "/messages.json", {
    productName: { message: {"en":"BlueWall – Scam & Phishing Protection","zh":"BlueWall – 上网防诈骗助手","fr":"BlueWall – Protection contre les arnaques et l’hameçonnage","es":"BlueWall – Protección contra estafas y phishing","zh_CN":"BlueWall – 上网防诈骗助手"}[l] },
    description: {
      message: json("src/" + l.slice(0, 2) + ".json").description,
    },
  });
for (const name of [
  "welcome",
  "popup",
  "settings",
  "warning",
  "help",
  "linkcheck",
  "briefing",
  "links",
  "exit",
])
  put(
    name + ".html",
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BlueWall</title><link rel="stylesheet" href="style.css"><main></main><script type="module" src="ui.js"></script></html>',
  );
for (const f of [
  ...Object.values(manifest.icons),
  "style.css",
  "shield.svg",
  "mark.svg",
  "family.png",
  ...fs.readdirSync("src/indicator").map(f => "indicator/" + f),
])
  put(f, fs.readFileSync("src/" + f));
const domains = [];
const domainIndexes = new Map();
const checks = ruleSets.filter(([id]) => !id.startsWith("adv_")).flatMap(([, rows]) =>
  rows.map(({ condition }) => {
    const excluded = condition.excludedRequestDomains ?? [];
    const key = JSON.stringify(excluded);
    if (!domainIndexes.has(key)) {
      domainIndexes.set(key, domains.length);
      domains.push(excluded);
    }
    return { pattern: condition.regexFilter, sensitive: condition.isUrlFilterCaseSensitive,
      include: condition.requestDomains, exclude: domainIndexes.get(key) };
  }),
);
await build({
  entryPoints: {
    [manifest.background.service_worker.slice(0, -3)]: "src/worker.js",
    ui: "src/ui.js",
  },
  define: {
    "globalThis.BLUEWALL_PREVIEW_RULES": JSON.stringify({ domains, checks }),
  },
  outdir: dir,
  bundle: true,
  format: "esm",
  target: "chrome121",
  minify: true,
});
put(
  "NOTICE.txt",
  read("LICENSE") +
    "\n" +
    ["tldts", "tldts-core"]
      .map((n) => n + "\n" + read("node_modules/" + n + "/LICENSE"))
      .join("\n") +
    "\nPublic Suffix List · Mozilla Public License 2.0 · https://publicsuffix.org/list/\n" +
    Object.values(json("maintenance/bank-notices.json")).join("\n") + "\n" +
    data.sources.map((s) => s.attribution + " · " + s.referenceUrl).join("\n") + "\nMajestic Million · CC BY 3.0 · https://majestic.com/reports/majestic-million · https://creativecommons.org/licenses/by/3.0/ · Modified into a popularity veto filter.\n",
);
put("release.json", {
  schemaVersion: 2,
  rulesPublishedAt: data.release.rulesPublishedAt,
  version: data.version,
  generatedAt: day,
  sourceVersions: {
    ...Object.fromEntries(data.sources.map((s) => [s.id, s.checkedAt])),
    tldts: json("node_modules/tldts/package.json").version,
  },
  counts: Object.fromEntries(
    ["brands", "sensitive", "threats", "structuralRules"].map((k) => [
      k,
      data[k].length,
    ]),
  ),
  hashes: {
    data: hash(read("src/data.json")),
    ...Object.fromEntries(
      fs
        .readdirSync(dir, { recursive: true })
        .filter((f) => fs.statSync(dir + f).isFile())
        .sort()
        .map((f) => [f, hash(fs.readFileSync(dir + f))]),
    ),
  },
});
fs.rmSync("dist", { recursive: true, force: true });
fs.renameSync("stage", "dist");
