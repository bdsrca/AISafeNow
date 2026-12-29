import { safeTarget, capacity } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
import sources from "./sources.json" with { type: "json" };
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

export const licensed = (s) =>
  !!(
    s?.approved &&
    s.commercial &&
    s.redistribute &&
    s.automatic &&
    s.attribution &&
    s.basis &&
    s.withdrawal &&
    s.checkedAt &&
    s.termsUrl.startsWith("https://") &&
    s.intervalHours >= 24
  );
export function prepare(source, input, old = [], now = Date.now()) {
  assert(licensed(source), "Source not cleared");
  const {
    version,
    keyId,
    issued,
    expires,
    sourceVersion,
    entries,
    revoke = false,
    firstApproved,
  } = input;
  assert(
    Number.isSafeInteger(version) &&
      version > 0 &&
      Number.isSafeInteger(issued) &&
      issued <= now &&
      Number.isSafeInteger(expires) &&
      expires > now,
  );
  assert(
    [keyId, sourceVersion].every(
      (x) => typeof x === "string" && /^[a-z0-9-]{1,50}$/.test(x),
    ),
  );
  assert(Array.isArray(entries) && entries.length <= capacity);
  assert(
    entries.length
      ? !revoke
      : revoke === true && old.length > 0 && input.withdrawalApproved === true,
    "Unexpected empty list",
  );
  assert(
    old.length ? entries.length <= old.length * 1.2 : firstApproved === true,
    "First approval or volume review required",
  );
  const seen = new Set();
  const clean = entries
    .map((e) => {
      assert(
        e.source === source.id &&
          e.reviewed === true &&
          e.exclusive === true &&
          e.strictExpiry === false &&
          Number.isSafeInteger(e.reviewedAt) &&
          e.reviewedAt > 0 &&
          e.reviewedAt <= issued &&
          Number.isSafeInteger(e.expires) &&
          e.expires > now &&
          e.expires === expires &&
          ["global", "CA", "US"].includes(e.region),
      );
      safeTarget(e.host, data);
      assert(!seen.has(e.host));
      seen.add(e.host);
      return { host: e.host, expires: e.expires, region: e.region };
    })
    .sort((a, b) => (a.host < b.host ? -1 : 1));
  return {
    schema: 1,
    channel: "safenow-na-v2",
    version,
    keyId,
    issued,
    expires,
    count: clean.length,
    source: source.id,
    sourceVersion,
    entries: clean,
    revoke,
  };
}
export function read(file, max = 512000) {
  assert(statSync(file).size <= max);
  return JSON.parse(readFileSync(file, "utf8"));
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [file, out] = process.argv.slice(2);
    const registry = sources.map((s) => ({ id: s.id, allowed: licensed(s) }));
    let summary = { registry, status: "BLOCKED", added: 0, removed: 0 };
    if (file) {
      const candidate = read(file);
      const source = sources.find((x) => x.id === candidate.source);
      const trust = read("src/trust.json");
      const previous = trust.bundle
        ? JSON.parse(Buffer.from(trust.bundle.bytes, "base64").toString())
        : { entries: [], version: 0 };
      const old = previous.entries.map((e) => e.host);
      const clean = prepare(source, candidate, old);
      assert(clean.version > previous.version);
      const next = clean.entries.map((e) => e.host);
      summary = {
        registry,
        status: "REVIEW",
        added: next.filter((h) => !old.includes(h)).length,
        removed: old.filter((h) => !next.includes(h)).length,
      };
      if (out)
        writeFileSync(out, JSON.stringify(clean), { flag: "wx", mode: 0o600 });
    }
    console.log(JSON.stringify(summary, null, 2));
  } catch {
    console.error(
      "Candidate rejected. Check authorization, review records, limits and version.",
    );
    process.exitCode = 1;
  }
}
