import { auditCandidates } from "./ai-review.js";
import { extendedTarget } from "../src/screen.js";
import { expandedChannel, extraLimit, sizeLimit, consensusChannel, consensusLimit } from "../src/auto-policy.js";
// Only fetch fixed GitHub projects. Never resolve or visit an indicator.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { previousList } from "./history.js";
import { hash } from "./dragline.js";
import { licensed } from "./intake.js";
import registry from "./sources.json" with { type: "json" };
import notices from "./bank-notices.json" with { type: "json" };
import { safeTarget, verifyList } from "../src/threat.js";
import { autoKey, bankLimit, day, financeChannel, withinScope } from "../src/auto-policy.js";
import { protectedPopular } from "../src/popular-guard.js";
import { deliveryRegion } from "../src/auto-policy.js";
import { bankRegion } from "../src/bank-policy.js";
import data from "../src/data.json" with { type: "json" };
import trust from "../src/trust.json" with { type: "json" };

const source = "safenow-finance";
const folder = "phishing-domains-ACTIVE/";
const providers = [
  { repo: "phishdestroy/destroylist", branch: "main", license: notices.PhishDestroy,
    files: ["dns/content_active.txt"], min: 15000, max: 45000 },
  { repo: "Phishing-Database/Phishing.Database", branch: "master",
    license: notices["Phishing.Database"], files: ["phishing-domains-ACTIVE1.txt",
      "phishing-domains-ACTIVE2.txt"], min: 300000, max: 520000 },
];
async function read(url, limit = 65536) {
  for(let attempt=0;attempt<2;attempt++){
    try { return await request(url,limit); }
    catch(err) {
      if(attempt || !["TypeError","TimeoutError","Transient"].includes(err.name)) throw err;
      await new Promise(resolve=>setTimeout(resolve,1500));
    }
  }
}
async function request(url,limit) {
  const r = await fetch(url, { redirect: "error", credentials: "omit",
    headers: { "User-Agent": "SafeNOW-list-review" }, signal: AbortSignal.timeout(45000) });
  if (r.status >= 500) {
    await r.body?.cancel();
    throw Object.assign(Error("Upstream temporarily unavailable"),{name:"Transient"});
  }
  assert(r.status === 200 && r.body && Number(r.headers.get("content-length")) <= limit);
  let bytes = 0;
  const chunks = [];
  for await (const chunk of r.body) {
    bytes += chunk.length;
    assert(bytes <= limit);
    chunks.push(chunk);
  }
  return new TextDecoder("utf-8", {fatal:true}).decode(Buffer.concat(chunks));
}
export function screen(text, min, max) {
  const lines = text.trimEnd().split(/\r?\n/);
  assert(lines.length >= min && lines.length <= max, "Unexpected source volume");
  let malformed = 0;
  const hosts = new Set();
  for (const host of lines) {
    if (host.length > 253 || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) {
      malformed++;
      continue;
    }
    if (!bankRegion(host)) continue;
    try { safeTarget(host, data); } catch { continue; }
    hosts.add(host);
    assert(hosts.size <= bankLimit, "Candidate cap");
  }
  assert(malformed <= lines.length / 100, "Unexpected format");
  return [...hosts];
}
async function collect({repo,branch,license,files,min,max}, now) {
  const api = "https://api.github.com/repos/" + repo;
  const sha = JSON.parse(await read(api + "/git/ref/heads/" + branch)).object.sha;
  assert(/^[a-f0-9]{40}$/.test(sha));
  const raw = "https://raw.githubusercontent.com/" + repo + "/" + sha + "/";
  assert((await read(raw+"LICENSE")).trimEnd() === license.trimEnd(), "License drift");
  const dir = files.length > 1 ? folder : "";
  if (dir) {
    const manifest = await read(raw + dir + "phishing-domains-ACTIVE.manifest.txt");
    assert.deepEqual([...new Set(manifest.trimEnd().split(/\r?\n/))], files);
  }
  const parts = [];
  for (const file of files) {
    const path = dir + file;
    const [commit] = JSON.parse(await read(api + "/commits?sha=" + sha + "&per_page=1&path=" + path));
    const age = now - Date.parse(commit.commit.committer.date);
    assert(age >= -300000 && age <= 4*day, "Stale source");
    const part = await read(raw + path, 12*1024*1024);
    assert(part.length > 0);
    parts.push(part.trimEnd());
  }
  const text = parts.join("\n");
  const hosts = screen(text,min,max);
  console.log(repo, sha, "eligible", hosts.length);
  const extra = [];
  for (const host of text.split(/\r?\n/)) {
    if (host.length > 74 || !extendedTarget(host)) continue;
    try { safeTarget(host,data); } catch { continue; }
    extra.push(host);
    if (extra.length > extraLimit) break;
  }
  return {sha, digest:hash(text), hosts, extra, exact: new Set(text.split(/\r?\n/))};
}
export function combine(results, delivery, previous, now) {
  assert(results.length === 2 && now > previous.version);
  const banks = new Set(results.flatMap(r => r.hosts));
  const prior = new Set(previous.entries.filter(e => bankRegion(e.host)).map(e => e.host));
  assert(banks.size <= bankLimit && (!previous.version ||
    [...banks].filter(h => !prior.has(h)).length <= 10), "Unexpected additions");
  const entries = [...banks].map(host => {
    safeTarget(host,data);
    const region = bankRegion(host);
    assert(region);
    return {host, region, expires:now+3*day};
  });
  let expires = now+3*day;
  if (delivery.expires > now && delivery.entries.length) {
    assert(delivery.keyId === autoKey && withinScope(delivery));
    expires = Math.min(delivery.expires,expires);
    entries.push(...delivery.entries);
  }
  for (const e of entries) e.expires = expires;
  entries.sort((a,b) => a.host < b.host ? -1 : 1);
  const provenance = [delivery.version,...results.map(r => [r.sha,r.digest])];
  const m = {schema:2, channel:financeChannel, version:now, keyId:autoKey, issued:now,
    expires, count:entries.length, source, sourceVersion:"f-"+hash(JSON.stringify(provenance)).slice(0,40),
    entries, revoke:!entries.length, notices};
  assert(withinScope(m) && Buffer.byteLength(JSON.stringify(m)) <= 16000);
  return m;
}
export function expand(plan, results, previous) {
  assert(plan.version > previous.version && withinScope(plan));
  const fresh = new Set(results.flatMap(r => r.extra));
  const prior = new Set(previous.entries.map(e => e.host));
  assert(results.every(r => r.extra.length <= extraLimit) && fresh.size <= extraLimit);
  assert(!previous.version || [...fresh].filter(h => !prior.has(h)).length <= 50);
  const entries = [...plan.entries];
  for (const host of fresh) {
    const hit = extendedTarget(host);
    assert(hit);
    safeTarget(host,data);
    entries.push({host,region:hit.region,expires:plan.expires});
  }
  entries.sort((a,b)=>a.host < b.host ? -1 : 1);
  const m = {...plan,schema:3,channel:expandedChannel,entries,count:entries.length,revoke:!entries.length};
  assert(withinScope(m) && Buffer.byteLength(JSON.stringify(m)) <= sizeLimit(m));
  return m;
}
// Require exact agreement from both current source snapshots, not two
// copies of a stale entry. Sources may share reports; this is not proof.
export function consensus(plan,results,previous) {
  assert(plan.version > previous.version && withinScope(plan));
  const [a,b]=results;
  const dual=[];
  if (a.exact && b.exact) for (const h of a.exact) {
    if (!b.exact.has(h) || h.length>74 || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(h) ||
        bankRegion(h) || deliveryRegion(h) || extendedTarget(h) || protectedPopular(h)) continue;
    try { safeTarget(h,data); } catch { continue; }
    dual.push(h);
  }
  dual.sort();
  assert(dual.length<=consensusLimit,"Consensus candidate cap");
  const prior=new Set(previous.consensus||[]);
  assert(!previous.version || dual.filter(h=>!prior.has(h)).length<=300,"Unexpected consensus growth");
  const entries=[...plan.entries,...dual.map(host=>({host,region:"global",expires:plan.expires}))].sort((a,b)=>a.host<b.host?-1:1);
  const m={...plan,schema:4,channel:consensusChannel,consensus:dual,entries,count:entries.length,revoke:!entries.length};
  assert(withinScope(m) && Buffer.byteLength(JSON.stringify(m))<=sizeLimit(m));
  return m;
}
export function checkedSources(outcomes) {
  assert(outcomes.some(x=>x.status==="fulfilled"),"All sources unavailable");
  return outcomes.map((x,i)=>{
    if(x.status==="fulfilled") return x.value;
    // Missing contributions are never carried forward or re-signed.
    console.log(providers[i].repo,"excluded after failed checks");
    return {sha:"unavailable",digest:"none",hosts:[],extra:[]};
  });
}
export function checkDrop(previous,next) {
  if(previous.entries.length>=10)
    assert(next.entries.length*100 >= previous.entries.length*65,"Unexpected list contraction");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , command, path] = process.argv;
  const previous = await previousList(true);
  if (command === "plan") {
    const now = Date.now();
    const policy = registry.find(s => s.id === source);
    assert(licensed(policy) && now >= Date.parse(policy.checkedAt) &&
      now - Date.parse(policy.checkedAt) < 90*day, "Review source terms");
    const daysLeft = Math.ceil((Date.parse(policy.checkedAt)+90*day-now)/day);
    console.log("Source review due in",daysLeft,"days");
    if(daysLeft<=14) console.log("::warning::Review source permissions within "+daysLeft+" days");
    const results = checkedSources(await Promise.allSettled(providers.map(p => collect(p,now))));
    // Shadow review only: a failed or high score cannot add or remove a host.
    try { console.log("AI research audit", JSON.stringify(auditCandidates(results))); }
    catch { console.log("AI research audit unavailable; established review unchanged"); }
    const plan = combine(results,await previousList(),previous,now);
    console.log("Combined exact hosts", plan.count, "expires", new Date(plan.expires).toISOString());
    const priorExpanded = await previousList(3);
    const expanded = expand(plan,results,priorExpanded);
    checkDrop(previous,plan);
    checkDrop(priorExpanded,expanded);
    console.log("Previous combined and expanded totals",previous.entries.length,priorExpanded.entries.length);
    console.log("Expanded exact hosts",expanded.count);
    const priorConsensus=await previousList(4);
    const dual=consensus(expanded,results,priorConsensus);
    console.log("Consensus exact hosts",dual.consensus.length,"total",dual.count);
    writeFileSync(path+".v4",JSON.stringify(dual),{flag:"wx"});
    writeFileSync(path+".v3",JSON.stringify(expanded),{flag:"wx"});
    writeFileSync(path,JSON.stringify(plan),{flag:"wx"});
  } else {
    assert(command === "verify");
    const bundle = JSON.parse(readFileSync(path,"utf8"));
    const verified = await verifyList(bundle,trust,data);
    assert(verified.version > previous.version &&
      JSON.parse(Buffer.from(bundle.bytes,"base64")).channel === financeChannel);
    const next = JSON.parse(readFileSync(path+".v3","utf8"));
    const check = await verifyList(next,trust,data);
    assert(check.version > (await previousList(3)).version && check.version === verified.version &&
      JSON.parse(Buffer.from(next.bytes,"base64")).channel === expandedChannel);
    const latest=JSON.parse(readFileSync(path+".v4","utf8"));
    const checked=await verifyList(latest,trust,data);
    assert(checked.version > (await previousList(4)).version && checked.version === verified.version &&
      JSON.parse(Buffer.from(latest.bytes,"base64")).channel === consensusChannel);
    writeFileSync("feeds/v4.json",JSON.stringify(latest)+"\n");
    writeFileSync("feeds/v3.json",JSON.stringify(next)+"\n");
    writeFileSync("feeds/v2.json",JSON.stringify(bundle)+"\n");
  }
}
