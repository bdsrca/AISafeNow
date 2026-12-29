// Maintainer tools only. Expired snapshots are usable as a review baseline,
// never as live protection. Verify at issue time before reading their rows.
import { existsSync, readFileSync, statSync } from "node:fs";
import { verifyList } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };
import assert from "node:assert/strict";

export async function previousList() {
  const file = new URL("../feeds/v1.json", import.meta.url);
  const batches = [];
  if (trust.bundle) batches.push(trust.bundle);
  if (existsSync(file)) {
    assert(statSync(file).size <= 351000);
    batches.push(JSON.parse(readFileSync(file, "utf8")));
  }
  let previous = { version: 0, entries: [] };
  let digest;
  for (const bundle of batches) {
    const body = JSON.parse(Buffer.from(bundle.bytes, "base64").toString());
    assert(body.issued <= Date.now());
    const verified = await verifyList(bundle, trust, data, body.issued);
    assert(verified.version > previous.version ||
      (verified.version === previous.version && verified.digest === digest));
    previous = body;
    digest = verified.digest;
  }
  return previous;
}
