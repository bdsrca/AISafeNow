// Maintainer-side only. Never contact listed hosts or follow report links.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };
import { safeTarget, capacity } from "../src/threat.js";
import registry from "./sources.json" with { type: "json" };

export const source = registry.find((s) => s.id === "dragline");
const day = 86400000;
const repo = "spider-rs/dragline";
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sha = /^[a-f0-9]{40}$/;
const date = (value) => {
  assert(typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value));
  const time = Date.parse(value);
  assert(new Date(time).toISOString().slice(0, 10) === value);
  return time;
};
function check(condition, reason) {
  if (!condition) throw new Error(reason);
}
export function eligible(s, now) {
  return (
    s?.id === "dragline" &&
    s.approved === true &&
    s.commercial === true &&
    s.automatic === true &&
    s.redistribute === true &&
    s.license === "CC0-1.0" &&
    s.intervalHours === 24 &&
    now >= date(s.checkedAt) &&
    now < date(s.checkedAt) + 90 * day
  );
}
export function screen(
  feed,
  commit,
  now = Date.now(),
  baseline = source.baseline,
) {
  check(eligible(source, now), "renew-review");
  check(
    sha.test(commit) &&
      feed.name === "Dragline" &&
      feed.license === "CC0-1.0" &&
      feed.homepage === "https://github.com/" + repo,
    "identity",
  );
  const { hosts, sources } = feed;
  check(
    Array.isArray(hosts) &&
      hosts.length > 0 &&
      hosts.length <= 5000 &&
      Array.isArray(sources) &&
      sources.length <= 2000,
    "volume",
  );
  const refs = new Map();
  for (const s of sources) {
    assert(/^[a-z0-9-]{1,64}$/.test(s.source_id) && !refs.has(s.source_id));
    const url = new URL(s.url);
    assert(
      url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        s.url.length <= 512 &&
        s.publisher?.length,
    );
    assert(date(s.published) <= date(s.read) && date(s.read) <= now);
    assert(s.licence === "public report, facts cited with a link");
    refs.set(s.source_id, s);
  }
  const seen = new Set(),
    entries = [],
    stats = { total: hosts.length, other: 0, expiresSoon: 0, excluded: 0 };
  for (const row of hosts) {
    const { identifier: host, source_id: ref, category } = row,
      s = refs.get(ref);
    assert(
      row.kind === "host" &&
        typeof host === "string" &&
        host.length <= 253 &&
        /^[a-z0-9.-]+$/.test(host) &&
        !seen.has(host),
    );
    seen.add(host);
    assert(s && s.url === row.source_url && s.published === row.date);
    const end = date(row.expiry),
      start = date(row.date);
    assert(end > start && end <= start + 180 * day);
    if (!["phishing", "scam"].includes(category)) {
      stats.other++;
      continue;
    }
    if (end <= now + 7 * day) {
      stats.expiresSoon++;
      continue;
    }
    try {
      safeTarget(host, data);
    } catch {
      stats.excluded++;
      continue;
    }
    if (
      host.includes("xn--") ||
      host
        .split(".")
        .some((x) => x.startsWith("-") || x.endsWith("-") || x.length > 63)
    ) {
      stats.excluded++;
      continue;
    }
    entries.push({
      host,
      ref,
      category,
      expires: end,
      report: s.url,
      published: s.published,
    });
  }
  entries.sort((a, b) => (a.host < b.host ? -1 : 1));
  const status =
    !entries.length ||
    entries.length > source.candidateBaseline * 1.2 ||
    entries.length < source.candidateBaseline * 0.8 ||
    entries.length > capacity ||
    hosts.length > baseline * 1.2 ||
    hosts.length < baseline * 0.8
      ? "HOLD"
      : "REVIEW_ONLY";
  const summary = {
    status,
    commit,
    checked: new Date(now).toISOString().slice(0, 10),
    ...stats,
    candidates: entries.length,
    selection: hash(JSON.stringify(entries)),
    published: false,
  };
  return { summary, entries };
}
async function readBounded(url, limit) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
    credentials: "omit",
    headers: { "User-Agent": "SafeNOW-source-review" },
  });
  check(
    response.status === 200 &&
      Number(response.headers.get("content-length") || 0) <= limit,
    "download",
  );
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    check(size <= limit, "download");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function inspect(revision, read = readBounded, now = Date.now()) {
  check(eligible(source, now), "renew-review");
  if (revision !== undefined) check(sha.test(revision), "revision");
  const commit = JSON.parse(
    await read(
      "https://api.github.com/repos/" + repo + "/git/ref/heads/main",
      16384,
    ),
  ).object.sha;
  check(
    typeof commit === "string" &&
      sha.test(commit) &&
      (!revision || revision === commit),
    "revision",
  );
  const root = "https://raw.githubusercontent.com/" + repo + "/" + commit + "/";
  for (const name of ["LICENSE", "README.md", "POLICY.md"]) {
    check(
      hash(await read(root + name, 65536)) === source.documents[name],
      "terms-changed",
    );
  }
  const raw = await read(root + "dist/dragline.json", 2097152);
  const { summary, entries } = screen(
    JSON.parse(new TextDecoder("utf8", { fatal: true }).decode(raw)),
    commit,
    now,
  );
  const previous = trust.bundle
    ? JSON.parse(Buffer.from(trust.bundle.bytes, "base64"))
    : null;
  if (previous?.source === "dragline") {
    const current = new Set(entries.map((e) => e.host));
    summary.recheck = previous.entries.filter(
      (e) => !current.has(e.host),
    ).length;
    summary.renewSoon = previous.expires <= now + 2 * day;
  }
  summary.sha256 = hash(raw);
  return { summary, entries };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [revision, out] = process.argv.slice(2);
    assert(!out || (!process.env.CI && revision));
    const { summary, entries } = await inspect(revision);
    console.log(JSON.stringify(summary, null, 2));
    if (summary.status === "HOLD") process.exitCode = 1;
    else if (out)
      writeFileSync(out, JSON.stringify({ summary, entries }, null, 2), {
        mode: 0o600,
        flag: "wx",
      });
    // Make a withdrawal or renewal visible to the maintainer without
    // preventing a reviewer from preparing a corrected replacement.
    if (process.env.CI && (summary.recheck || summary.renewSoon))
      process.exitCode = 1;
  } catch (e) {
    const reasons = [
      "renew-review",
      "identity",
      "volume",
      "download",
      "revision",
      "terms-changed",
    ];
    console.log(
      JSON.stringify({
        status: "HOLD",
        reason: reasons.includes(e.message)
          ? e.message
          : "invalid-source-or-io",
        published: false,
      }),
    );
    process.exitCode = 1;
  }
}
