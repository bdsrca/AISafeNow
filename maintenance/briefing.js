// Official feeds in, bounded plain-text summary out. No source article code or
// HTML is executed or published, and the signing mode never makes requests.
import assert from "node:assert/strict";
import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { autoKey } from "../src/auto-policy.js";
import { canadaSource, checkEdition, kevSource, signatureDomain, verifyBriefing } from "../src/briefing-format.js";
import trust from "../src/trust.json" with { type: "json" };

const sources = {
  canada: ["https://www.cyber.gc.ca/api/cccs/threats/v1/get?content_type=cccs_threat&lang=en", 25_000_000],
  kev: ["https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json", 5_000_000],
};
async function getJson([url, limit]) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(55_000) });
  assert(response.ok && response.body && Number(response.headers.get("content-length")) <= limit,
    "Official source unavailable");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    assert(size <= limit, "Official source size limit");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const [mode, input, output] = process.argv.slice(2);
const pin = trust.keys[autoKey];
const now = Date.now();
if (mode === "plan") {
  const previous = existsSync(input) ? await verifyBriefing(JSON.parse(readFileSync(input, "utf8")), pin, now) : null;
  const [canada, kev] = await Promise.all(Object.values(sources).map(getJson));
  assert(canada.ERROR === false && Array.isArray(canada.response) && canada.response.length > 50 &&
    Array.isArray(kev.vulnerabilities) && kev.count === kev.vulnerabilities.length && kev.count > 50,
    "Unexpected official source schema");
  const today = new Date(now).toISOString().slice(0, 10);
  const since = new Date(now - 90 * 86_400_000).toISOString().slice(0, 10);
  const fresh = (day) => typeof day === "string" && day >= since && day <= today;
  const campaigns = canada.response
    .filter(row => row.moderation_state === "published" && typeof row.title === "string" &&
      /\b(?:ongoing|observed|active)\b.*\b(?:campaign|targeting)\b/i.test(row.title) &&
      /^\/en\/alerts-advisories\/[a-z0-9-]+$/.test(row.url) && fresh(row.date_created?.slice(0, 10)))
    .map(row => ({ kind: "campaign", date: row.date_created.slice(0, 10),
      title: row.title.replace(/^\w+\d+-\d+\s*[–—-]\s*/, ""), url: canadaSource + row.url }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const exploited = kev.vulnerabilities
    .filter(row => fresh(row.dateAdded) && /^CVE-\d{4}-\d{4,}$/.test(row.cveID) &&
      typeof row.vendorProject === "string" && typeof row.product === "string")
    .map(row => ({ kind: "exploited", date: row.dateAdded,
      title: row.vendorProject + " " + row.product + " · " + row.cveID, url: kevSource }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const stories = [...new Map([...campaigns.slice(0, 1), ...exploited.slice(0, 3)]
    .map(story => [story.title, story])).values()].slice(0, 3);
  if (!stories.length || JSON.stringify(stories) === JSON.stringify(previous?.stories)) {
    console.log("No changed stories from official sources");
  } else {
    assert(!previous || now > previous.issued);
    const edition = checkEdition({ schema: 1, issued: now, stories }, now);
    writeFileSync(output, JSON.stringify(edition), { flag: "wx" });
    console.log("Prepared", stories.length, "official stories");
  }
} else if (mode === "sign") {
  const edition = checkEdition(JSON.parse(readFileSync(input, "utf8")), now);
  assert(now - edition.issued < 600_000, "Stale signing input");
  const key = createPrivateKey({key: Buffer.from(process.env.SAFENOW_DELIVERY_KEY || "", "base64"),
    type: "pkcs8", format: "der"});
  assert(createPublicKey(key).export({ type: "spki", format: "der" }).toString("base64") === pin,
    "Signing key does not match the existing public pin");
  const bytes = Buffer.from(signatureDomain + JSON.stringify(edition));
  const signature = sign("sha256", bytes, { key, dsaEncoding: "ieee-p1363" });
  const document = { bytes: bytes.toString("base64"), signature: signature.toString("base64") };
  await verifyBriefing(document, pin, now);
  writeFileSync(output, JSON.stringify(document) + "\n", { flag: "wx" });
  console.log("Verified signed briefing");
} else {
  throw Error("Expected plan or sign");
}
