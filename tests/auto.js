import assert from "node:assert/strict";
import test from "node:test";
import { day, autoKey, withinScope } from "../src/auto-policy.js";
import { hash, source } from "../maintenance/dragline.js";
import { plan } from "../maintenance/auto.js";
const now = Date.parse(source.checkedAt) + 3600000;
const first = { entries: [], version: 0 };
const row = { host: "redelivery-usps.com", category: "phishing",
  published: source.checkedAt, expires: now + 120 * day,
  report: "https://www.fortinet.com/blog/threat-research/test" };
function sample(entries, t = now) {
  return { entries, summary: { status: "REVIEW_ONLY", commit: source.commit,
    selection: hash(JSON.stringify(entries)), checked: new Date(t).toISOString().slice(0,10) } };
}
test("approved scope, duplicate run, renewal and complete withdrawal", () => {
  const feed = plan(sample([row]), first, now);
  assert.equal(feed.entries[0].region,"US");
  assert.equal(feed.keyId,autoKey);
  assert.equal(plan(sample([row]), feed, now+1),null);
  const later = now + 2 * day;
  assert.equal(plan(sample([row], later), feed, later).version,later);
  const withdrawn = plan(sample([]), feed, now+1);
  assert.equal(withdrawn.revoke,true);
  assert.equal(plan(sample([]),withdrawn,now+2),null);
  assert.equal(plan(sample([row],now+58*day),feed,now+58*day).revoke,true);
});
test("untrusted references, unverifiable snapshots and arbitrary domains fail closed", () => {
  for (const patch of [{category:"scam"},{host:"usps.com"},{host:"usps-login.com"},
    {host:"redelivery-usps.com.example.org"}, {report:"https://www.fortinet.com.evil.org/blog/threat-research/test"},
    {report:"https://www.fortinet.com/blog/threat-research/test?query"}])
    assert.equal(plan(sample([{...row,...patch}]),first,now),null);
  const bad = sample([row]);
  bad.summary.status = "HOLD";
  assert.throws(()=>plan(bad,first,now));
  assert.throws(()=>plan(sample([row]),{ ...first,version:1,keyId:"offline" },now));
  assert.throws(()=>plan(sample(["dhl-redelivery.net","fedex-shipmentid.com","usps-redelivery.org"]
    .map(host=>({...row,host}))),first,now));
  const signed = plan(sample([row]),first,now);
  for (const patch of [{version:now+1000},{expires:now+4*day},{source:"other"},
    {entries:[{host:"example.org",region:"global"}]},
    {entries:[{host:row.host,region:"CA"}]}]) assert(!withinScope({...signed,...patch}));
});

test("ephemeral signer, verified file and client-side rejection of out-of-scope signatures", async () => {
  const fs = await import("node:fs"), os = await import("node:os");
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const { execFileSync } = await import("node:child_process");
  const { verifyList } = await import("../src/threat.js");
  const root = fs.mkdtempSync(os.tmpdir()+"/safenow-automation-");
  try {
    for (const dir of ["src","maintenance"]) fs.cpSync(dir,root+"/"+dir,{recursive:true});
    fs.copyFileSync("package.json",root+"/package.json");
    fs.symlinkSync(process.cwd()+"/node_modules",root+"/node_modules","dir");
    const {privateKey,publicKey} = generateKeyPairSync("ec",{namedCurve:"prime256v1"});
    const trust = {keys:{[autoKey]:publicKey.export({type:"spki",format:"der"}).toString("base64")},
      sources:["dragline"],bundle:null};
    fs.writeFileSync(root+"/src/trust.json",JSON.stringify(trust));
    const body = plan(sample([row]),first,now);
    const issued = Date.now();
    body.issued = body.version = issued;
    body.entries[0].expires = body.expires = issued + day;
    fs.writeFileSync(root+"/plan",JSON.stringify(body));
    const opts = {cwd:root,stdio:"pipe"};
    const invoke = () => execFileSync(process.execPath,["maintenance/auto.js","verify","signed"],opts);
    execFileSync(process.execPath,["maintenance/auto-sign.js","plan","signed"],{...opts,
      env:{SAFENOW_DELIVERY_KEY:privateKey.export({type:"pkcs8",format:"der"}).toString("base64")}});
    invoke();
    assert.throws(invoke);
    const file = JSON.parse(fs.readFileSync(root+"/feeds/v1.json","utf8"));
    const data = JSON.parse(fs.readFileSync(root+"/src/data.json","utf8"));
    assert.equal((await verifyList(file,trust,data)).rules.length,1);
    body.entries[0].host="other-qa-only.org";
    const raw=Buffer.from(JSON.stringify(body));
    const signature=sign("sha256",raw,{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("base64");
    await assert.rejects(verifyList({...file,bytes:raw.toString("base64"),signature},trust,data));
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
