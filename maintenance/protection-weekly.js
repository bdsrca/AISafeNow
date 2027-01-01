// Offline scoring. Input URLs stay in memory and are never visited or reported.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { compile, defaults, entry } from "../src/core.js";
import { newOfficialRoots } from "../src/offline-171.js";
import { verifyList } from "../src/threat.js";
import { packagedSets } from "../generator.js";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };

const [historicalPath, recentPath, feedPath, output] = process.argv.slice(2);
assert(output, "Expected historical TSV, Dragline JSON, signed v4 and output prefix");
const historical = readFileSync(historicalPath, "utf8");
const recent = readFileSync(recentPath, "utf8");
const feed = readFileSync(feedPath, "utf8");
const sha256 = (content) => createHash("sha256").update(content).digest("hex");
const now = Date.now();
const today = new Date(now).toISOString().slice(0, 10);
const firstDay = new Date(Date.parse(today) - 6 * 86_400_000).toISOString().slice(0, 10);
const rows = Object.entries(packagedSets(data))
  .filter(([group]) => !group.startsWith("adv_"))
  .flatMap(([, rules]) => rules);
const matchDomain = (host, domain) => host === domain || host.endsWith("." + domain);
const compiledRules = rows.map(({ id, condition }) => ({
  id,
  pattern: new RegExp(condition.regexFilter, condition.isUrlFilterCaseSensitive ? "" : "i"),
  included: condition.requestDomains,
  excluded: condition.excludedRequestDomains ?? [],
}));
const anyStatic = new RegExp(rows.map(({ condition }) => "(?:" + condition.regexFilter + ")").join("|"), "i");
const reminder = compile(data, defaults(data));
let signed;
let feedStatus = "unavailable";
try {
  signed = await verifyList(JSON.parse(feed), trust, data, now);
  assert(signed.consensus, "Expected v4");
  feedStatus = signed.hosts.length ? "verified" : "withdrawn";
} catch (error) {
  signed = undefined;
  feedStatus = error.message === "expiredList" ? "expired" : "invalid";
}
const hosts = new Set(signed?.hosts);

function parseUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    url.username = "";
    url.password = "";
    return url;
  } catch {
    return null;
  }
}

function score(samples) {
  const counter = () => ({ matches: 0, additional: 0 });
  const result = {
    samples: samples.size,
    offline: { ...counter(), additionalVs170: 0 },
    signed: signed ? counter() : null,
    reminders: signed ? { ...counter(), warnings: 0, pauses: 0 } : { ...counter(), additional: null, warnings: 0, pauses: 0 },
  };
  for (const url of samples.values()) {
    const active = anyStatic.test(url.href) ? compiledRules.filter(rule =>
      rule.pattern.test(url.href) &&
      (!rule.included || rule.included.some(domain => matchDomain(url.hostname, domain))) &&
      !rule.excluded.some(domain => matchDomain(url.hostname, domain)),
    ) : [];
    const offline = active.length > 0;
    const listed = hosts.has(url.hostname);
    const { action } = reminder(url.href);
    const warned = action === "WARN" || action === "PAUSE";
    result.offline.matches += Number(offline);
    result.offline.additional += Number(offline);
    result.offline.additionalVs170 += Number(offline && active.every(rule => rule.id >= 92000));
    if (result.signed) {
      result.signed.matches += Number(listed);
      result.signed.additional += Number(listed && !offline);
      result.reminders.additional += Number(warned && !offline && !listed);
    }
    result.reminders.matches += Number(warned);
    result.reminders.warnings += Number(action === "WARN");
    result.reminders.pauses += Number(action === "PAUSE");
  }
  return result;
}

const unique = (addresses) => {
  const urls = new Map();
  for (const raw of addresses) {
    const url = parseUrl(raw);
    if (url) urls.set(url.href, url);
  }
  return urls;
};

const positives = [];
const negatives = [];
for (const line of historical.trimEnd().split("\n")) {
  assert(line.startsWith("0\t") || line.startsWith("1\t"), "Malformed historical label");
  (line[0] === "1" ? positives : negatives).push(line.slice(2));
}
const clean = unique(negatives);
const phishing = unique(positives);
assert(clean.size > 100_000 && phishing.size > 75_000, "Unexpected historical sample size");
let conflicts = 0;
for (const key of phishing.keys()) {
  if (clean.delete(key)) {
    phishing.delete(key);
    conflicts++;
  }
}

const source = JSON.parse(recent);
assert(source.license === "CC0-1.0" && Array.isArray(source.hosts), "Unexpected Dragline source");
const recentCategories = new Map();
for (const row of source.hosts) {
  if (row.kind !== "host" || !["phishing", "scam", "typosquat", "fake-download", "fake-update"].includes(row.category) ||
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(row.identifier) ||
    !/^\d{4}-\d\d-\d\d$/.test(row.date) || row.date < firstDay || row.date > today)
    continue;
  const prior = recentCategories.get(row.identifier);
  recentCategories.set(row.identifier, prior && prior !== row.category ? "multiple" : row.category);
}
const byCategory = Object.fromEntries([...new Set(recentCategories.values())].sort().map(category => [
  category, score(unique([...recentCategories].filter(([, value]) => value === category).map(([host]) => "https://" + host + "/"))),
]));
const official = unique([
  ...data.brands.flatMap(brand => brand.officialStarts.map(start => start.url)),
  ...data.sensitive.map(scene => "https://" + scene.host + "/"),
  ...newOfficialRoots.map(host => "https://" + host + "/"),
]);
for (const scene of data.sensitive) official.delete(parseUrl(entry(scene)).href);

const cohorts = {
  recentReportedHosts: score(unique([...recentCategories.keys()].map(host => "https://" + host + "/"))),
  historicalPhishing: score(phishing),
  historicalBenign: score(clean),
  officialControls: score(official),
  simulatedSensitiveSteps: score(unique(data.sensitive.map(entry))),
};
const report = {
  version: data.version, evaluatedAt: new Date(now).toISOString(),
  recentDatesUtcInclusive: [firstDay, today], historicalConflictingUrlsExcluded: conflicts,
  feed: { status: feedStatus, hosts: signed?.hosts.length ?? null, expiresAt: signed ? new Date(signed.expires).toISOString() : null },
  inputDigests: { historical: sha256(historical), dragline: sha256(recent), signedV4: sha256(feed) },
  cohorts, recentByCategory: byCategory,
};
const lines = [
  "# BlueWall weekly protection evaluation", "",
  "Version " + data.version + " · " + today + " UTC",
  "",
  "Signed v4 status **" + feedStatus + "**. " + (signed ? signed.hosts.length + " exact hosts; expires " + report.feed.expiresAt + "." : "Layer attribution beyond offline rules is unavailable."),
  "",
  "Each layer is shown as total matches / additional matches after earlier layers. An em dash means unavailable.",
  "",
  "| Sample group | Count | Offline | Signed list | Optional reminders | Offline added vs 1.7.0 |",
  "|---|---:|---:|---:|---:|---:|",
];
const labels = {
  recentReportedHosts: "Recent Dragline reports (host roots, " + firstDay + " to " + today + ")",
  historicalPhishing: "Historical PhiUSIIL phishing URLs",
  historicalBenign: "Historical PhiUSIIL benign URLs (false alerts)",
  officialControls: "Official navigation controls (false alerts)",
  simulatedSensitiveSteps: "Simulated sensitive actions (expected safety pauses)",
};
for (const [key, group] of [...Object.entries(cohorts), ...Object.entries(byCategory)]) {
  const cell = (v) => v ? v.matches + " / " + (v.additional ?? "—") : "—";
  lines.push("| " + (labels[key] ?? "Recent · " + key) + " | " + group.samples + " | " +
    [group.offline, group.signed, group.reminders].map(cell).join(" | ") + " | " + group.offline.additionalVs170 + " |");
}
lines.push("", "Historical and recent sources use URL and exact-host units respectively. Recent reports have no shared campaign IDs and may overlap with the signed list. The dated window includes the current partial UTC day. This snapshot is not an independent prospective test or a field false-positive rate. Sensitive-action controls are simulated separately because a legitimate service can intentionally trigger a pause. Native browser behavior is checked in the separate QA workflow.", "",
  "Sources: [PhiUSIIL, Prasad and Chandra (2024), CC BY 4.0](https://archive.ics.uci.edu/dataset/967/phiusil-phishing-url-dataset) and [Dragline host data, CC0 1.0](https://github.com/spider-rs/dragline). Input SHA-256 values are in the JSON report. No URLs or individual outcomes are exported.", "");
writeFileSync(output + ".json", JSON.stringify(report, null, 2) + "\n");
writeFileSync(output + ".md", lines.join("\n"));
if (!signed) process.exitCode = 1;
