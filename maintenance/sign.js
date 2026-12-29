import { previousList } from "./history.js";
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { verifyList } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };
import sources from "./sources.json" with { type: "json" };
import { licensed } from "./intake.js";
import assert from "node:assert/strict";
try {
  const [mode, input, keyFile, output] = process.argv.slice(2);
  assert(input && keyFile && output && statSync(input).size <= 256000);
  const raw = readFileSync(input);
  if (mode === "sign") {
    assert(!process.env.CI && statSync(keyFile).size < 16384);
    const key = createPrivateKey(readFileSync(keyFile));
    assert(key.asymmetricKeyDetails.namedCurve === "prime256v1");
    writeFileSync(
      output,
      sign("sha256", raw, { key, dsaEncoding: "ieee-p1363" }),
      { flag: "wx", mode: 0o600 },
    );
  } else {
    assert(["attach", "publish"].includes(mode) && statSync(keyFile).size === 64);
    const m = JSON.parse(raw.toString());
    assert(licensed(sources.find((x) => x.id === m.source)));
    const bundle = {
      keyId: m.keyId,
      bytes: raw.toString("base64"),
      signature: readFileSync(keyFile).toString("base64"),
    };
    await verifyList(bundle, trust, data);
    assert(m.version > (await previousList()).version);
    const artifact = mode === "publish" ? bundle : { ...trust, bundle };
    writeFileSync(output, JSON.stringify(artifact, null, 2), {
      flag: "wx",
    });
  }
} catch {
  console.error(
    "Offline operation rejected. Verify inputs and public key registration.",
  );
  process.exitCode = 1;
}
