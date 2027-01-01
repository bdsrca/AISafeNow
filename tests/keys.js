// One temporary P-256 key pair. Only the public key and signed synthetic fixtures
// enter the separate test context. No production trust roots are changed.
import { generateKeyPairSync, sign } from "node:crypto";
import { writeFileSync } from "node:fs";
import { build } from "esbuild";
import { kevSource, signatureDomain } from "../src/briefing-format.js";
import {autoKey} from "../src/auto-policy.js";
import {combine,expand,consensus} from "../maintenance/finance.js";
import { verifyList } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
const out = process.argv[2];
const { publicKey, privateKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});
const trust = {
  keys: {
    qa: publicKey.export({ type: "spki", format: "der" }).toString("base64"),
  },
  sources: ["qa"],
};
const now = Date.now();
function bundle(version, hosts) {
  const expires = now + 3600000;
  const bytes = Buffer.from(
    JSON.stringify({
      schema: 1,
      channel: "safenow-na-v2",
      version,
      keyId: "qa",
      issued: now - 1000,
      expires,
      count: hosts.length,
      source: "qa",
      sourceVersion: "test",
      entries: hosts.map((host) => ({
        host,
        expires,
        region: version === 1 ? "CA" : "global",
      })),
      revoke: hosts.length === 0,
    }),
  );
  return {
    keyId: "qa",
    bytes: bytes.toString("base64"),
    signature: sign("sha256", bytes, {
      key: privateKey,
      dsaEncoding: "ieee-p1363",
    }).toString("base64"),
  };
}
// A real v4 envelope, signed by the disposable key, exercises grouped rules.
const synthetic=Array.from({length:8},(_,i)=>"fixture-dual-qa-"+i+"-182761.net");
const sources=[0,1].map(()=>({hosts:[],extra:[],exact:new Set(synthetic)}));
const empty={version:0,entries:[]};
const m=consensus(expand(combine(sources,empty,empty,now),sources,empty),sources,empty);
const raw=Buffer.from(JSON.stringify(m));
const signedConsensus={keyId:autoKey,bytes:raw.toString("base64"),signature:sign("sha256",raw,{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("base64")};
const consensusTrust={...trust,keys:{...trust.keys,[autoKey]:trust.keys.qa},sources:[...trust.sources,"safenow-finance"]};
await verifyList(signedConsensus,consensusTrust,data);
const first = bundle(1, ["sample-qa-only.org"]);
await verifyList(first, trust, data);
const briefingBytes = Buffer.from(signatureDomain + JSON.stringify({
  schema: 1, issued: now - 1000, stories: [{
    kind: "exploited", date: new Date(now - 86400000).toISOString().slice(0, 10),
    title: "Briefing browser fixture · CVE-2026-10000", url: kevSource,
  }],
}));
const briefing = { bytes: briefingBytes.toString("base64"),
  signature: sign("sha256", briefingBytes, { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64") };
writeFileSync(
  out + "/vectors.json",
  JSON.stringify({
    trust,
    first,
    next: bundle(2, ["next-qa-only.org"]),
    removed: bundle(3, []),
    consensus:signedConsensus,
    briefing,
    consensusVersion:now,
    synthetic,
  }),
);
await build({
  stdin: {
    // Keep synthetic trust state out of local storage. The welcome page
    // observes local listChecked changes and asks the production worker
    // to revalidate them against a deliberately different public key.
    contents: `import {reconcileList} from "./src/threat.js";import data from "./src/data.json";globalThis.audit=(trust,enabled,regions)=>reconcileList(chrome.storage.session,chrome.declarativeNetRequest,trust,data,enabled,Date.now(),regions)`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  outfile: out + "/audit.js",
});
writeFileSync(out + "/audit.html", '<script src="audit.js"></script>');

// Only the disposable test copy is rebuilt with the temporary public key.
if (process.argv[3]) {
  await build({
    entryPoints: ["src/worker.js"],
    bundle: true, format: "esm", target: "chrome121", minify: true,
    outfile: out + "/" + process.argv[3],
    plugins: [{
      name: "fixture-trust",
      setup(builder) {
        builder.onLoad({ filter: /trust\.json$/ }, () => ({
          contents: JSON.stringify({ ...consensusTrust, bundle: null }), loader: "json",
        }));
      },
    }],
  });
}
