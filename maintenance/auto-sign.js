// No downloads, packages, shell commands or logging in the signing step.
import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { autoKey, withinScope } from "../src/auto-policy.js";
import trust from "../src/trust.json" with { type: "json" };

const [input, output] = process.argv.slice(2);
const raw = readFileSync(input);
const m = JSON.parse(raw);
assert(raw.length <= 16000 && withinScope(m) && m.keyId === autoKey);
assert(m.channel === "safenow-na-v2" && m.schema === 1 && m.count === m.entries.length);
assert(m.revoke === (m.count === 0) && m.entries.every(e => e.expires === m.expires));
assert(m.issued <= Date.now() && Date.now() - m.issued < 600000 && m.expires > Date.now());
const key = createPrivateKey({
  key: Buffer.from(process.env.SAFENOW_DELIVERY_KEY || "", "base64"),
  type: "pkcs8", format: "der",
});
assert(key.asymmetricKeyDetails.namedCurve === "prime256v1");
assert(createPublicKey(key).export({ type: "spki", format: "der" })
  .toString("base64") === trust.keys[autoKey], "Signing key does not match pin");
const signature = sign("sha256", raw, { key, dsaEncoding: "ieee-p1363" });
writeFileSync(output, JSON.stringify({ keyId: autoKey,
  bytes: raw.toString("base64"), signature: signature.toString("base64") }), { flag: "wx" });
