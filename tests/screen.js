import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import data from "../src/data.json" with { type:"json" };
import pins from "../src/trust.json" with { type:"json" };
import {defaults,compile} from "../src/core.js";
import {combine,expand} from "../maintenance/finance.js";
import {autoKey,withinScope,extraLimit} from "../src/auto-policy.js";
import {extendedTarget} from "../src/screen.js";
import {verifyList,reconcileList} from "../src/threat.js";

const prefs=defaults(data), decide=compile(data,prefs);
test("local lookalikes need a reviewed identity and an exact lure",()=>{
  for(const h of ["micros0ft-login.com","verify.microsоft.com","wellsfargoverify.net",
    "chatgptlogin.org","securelogin-interac.net","signin.openаi.net"]) {
    const r=decide("https://"+h);
    assert.equal(r.action,"WARN",h);
    assert.equal(r.reason,"VERIFY_ADDRESS");
  }
  for(const h of ["chatgpt-installer.com","download.claudeai.net","browserupdate-google.com",
    "openai-verifyhuman.org","microsoft-captchafix.org","cursorai-downloadexe.net"]) {
    const r=decide("https://"+h);
    assert.equal(r.reason,"UNSAFE_INSTALL",h);
    assert.equal(r.action,"WARN");
  }
  assert.equal(compile(data,{...prefs,regions:["CA"]})("https://wellsfargoverify.net").action,"SILENT");
  assert.equal(compile(data,prefs,["account"])("https://chatgpt-installer.net").action,"SILENT");
  const personalLists={...prefs.personalLists,trust:["chatgpt-installer.net"]};
  assert.equal(compile(data,{...prefs,personalLists})("https://chatgpt-installer.net").action,"SILENT");
});
test("negative controls: official sites, educational pages, private hosting and query strings",()=>{
  const controls=new Set(["chatgpt.com","openai.com","claude.ai","anthropic.com","cursor.com",
    "google.com","microsoft.com","micros0ft.com","xn--bcher-kva.de",
    "chatgpt-installer.github.io","chatgpt-installer.pages.dev","download.openai.com",
    "login.microsoftonline.com","chatgpt-download-guide.org","openai-login-help.com",
    "github.com","example.net","google.com.hk","apple.com","support.apple.com"]);
  for(const b of data.brands) for(const r of b.hostRules) controls.add(r.host);
  const urls=new Set();
  for(const h of controls) {
    assert.equal(extendedTarget(h),null);
    for(const path of ["","chatgpt-installer","login","download","microsoft-captchafix",
      "blog/openai-login","verify","article/installer","faq","search?q=chatgpt-login",
      "docs#openai-verify","news?url=micros0ft-login.com"]) urls.add("https://"+h+"/"+path);
  }
  for(const b of ["chatgpt","openai","cursorai","claudeai","micros0ft","paypal","interac","canadapost"])
    for(const t of ["com","net","ca","org","info","app","dev","us","co","io"])
      for(const w of ["reviews","tutorial","training","workshop","research","news","guides","example",
        "course","school","integration","sdk","manual","community","partners","pricing","comparison",
        "usergroup","test","events","helpdesk","status","videos","education","classroom","coding"])
        urls.add("https://"+b+"-"+w+"."+t+"/?next=verify");
  for(const url of urls) {
    assert.equal(decide(url).action,"SILENT",url);
    assert.equal(extendedTarget(new URL(url).hostname),null);
  }
  console.log("Synthetic negative controls",urls.size);
});
test("expanded scope is bounded, deduplicated and isolated from v2",()=>{
  const first={version:0,entries:[]},now=Date.now();
  const base=combine([{hosts:[]},{hosts:[]}],first,first,now);
  const h="chatgpt-desktopinstaller.com";
  const m=expand(base,[{extra:[h]},{extra:[h]}],first);
  assert.equal(m.count,1);
  assert.equal(base.count,0);
  assert(!withinScope({...m,channel:base.channel,schema:2}));
  for(const host of ["google.com","login.openai.com","chatgpt-login.github.io",
    "chatgpt-installer.example.org","example.org","paypal-news.net","login.com"])
    assert.throws(()=>expand(base,[{extra:[host]}],first));
  assert.throws(()=>expand(base,[{extra:Array(extraLimit+1).fill(h)}],first));
  assert.throws(()=>expand(base,[{extra:Array.from({length:51},(_,i)=>"chatgpt-login"+i+".net")}],{...first,version:1}));
});
test("real v3 verification, region and per-group pause, tamper and withdrawal",async()=>{
  const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const trust={...pins,keys:{[autoKey]:publicKey.export({type:"spki",format:"der"}).toString("base64")}};
  function signed(m) {
    const raw=Buffer.from(JSON.stringify(m));
    return {keyId:autoKey,bytes:raw.toString("base64"),
      signature:sign("sha256",raw,{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("base64")};
  }
  const now=Date.now(),first={version:0,entries:[]};
  const base=combine([{hosts:["interac-refund123.com"]},{hosts:[]}],first,first,now);
  const m=expand(base,[{extra:["chatgpt-desktopinstaller.com","usps-deliveryfee.net","407etr-paytoll.ca"]}],first);
  const bundle=signed(m);
  assert.equal((await verifyList(bundle,trust,data,now)).rules.length,4);
  await assert.rejects(verifyList(signed({...m,entries:m.entries.map(e=>({...e,region:"global"}))}),trust,data,now));
  const state={},store={get:async()=>state,set:async p=>Object.assign(state,p),
    remove:async keys=>[keys].flat().forEach(k=>delete state[k])};
  let rules=[];
  const dnr={MAX_NUMBER_OF_DYNAMIC_RULES:5000,MAX_NUMBER_OF_REGEX_RULES:1000,
    getDynamicRules:async()=>rules,updateDynamicRules:async({removeRuleIds,addRules})=>{
      rules=rules.filter(r=>!removeRuleIds.includes(r.id)).concat(addRules);
    }};
  const apply=(regions,paused,incoming,t=now)=>reconcileList(store,dnr,trust,data,true,t,regions,incoming,false,paused);
  assert.equal((await apply(["CA"],[],bundle)).count,3);
  assert.equal((await apply(["US"],["account"],null)).count,1);
  assert.equal((await apply(["CA","US"],["bank","gov","delivery"],null)).count,1);
  assert.match(rules[0].condition.regexFilter,/chatgpt/);
  const revoke=expand(combine([{hosts:[]},{hosts:[]}],first,first,now+1),[{extra:[]}],m);
  assert.equal((await apply(["CA","US"],[],signed(revoke),now+1)).count,0);
  assert.equal(rules.length,0);
});
