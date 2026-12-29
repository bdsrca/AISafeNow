// Run once from a trusted clone on a maintainer computer. No npm install needed.
import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const repo = "bdsrca/AISafeNow";
const name = "SAFENOW_DELIVERY_KEY";
const api = "repos/" + repo;
const keyId = "delivery-auto-1";
const retry = ".safenow-public-pin.json";
function gh(args, input) {
  const p = spawnSync("gh", args, {
    input, encoding: "utf8", shell: false, stdio: ["pipe","pipe","pipe"],
    env: { ...process.env, GH_HOST: "github.com", GH_DEBUG: "", GH_PROMPT_DISABLED: "1" },
  });
  if (p.status !== 0) throw Error("GitHub CLI failed at " + args[0] +
    ". Check gh auth status and repository admin access. No key material is logged.");
  return p.stdout;
}
function get(path) { return JSON.parse(gh(["api",api + path])); }
function main() {
  assert(!process.env.CI, "Run on the administrator's computer");
  const remote = get("");
  assert(remote.full_name.toLowerCase() === repo.toLowerCase() &&
    remote.permissions.admin && !remote.private && remote.default_branch === "main");
  const workflow = get("/contents/.github/workflows/data.yml?ref=main");
  assert(Buffer.from(workflow.content, "base64").equals(readFileSync(".github/workflows/data.yml")) &&
    readFileSync(".github/workflows/data.yml","utf8").includes("maintenance/auto-sign.js"),
    "Use the current, reviewed main workflow");
  assert(get("/actions/workflows/data.yml").state === "active", "Enable data.yml in Actions before setup");
  const target = api + "/contents/src/trust.json";
  const file = get("/contents/src/trust.json?ref=main");
  const pin = JSON.parse(Buffer.from(file.content,"base64"));
  assert(!pin.bundle && !pin.sources.length && !Object.keys(pin.keys).length,
    "Existing trust must be reviewed. No changes made.");
  const names = gh(["api","--paginate",api+"/actions/secrets","--jq",".secrets[].name"]).split(/\s+/);
  let publicPin;
  if (names.includes(name)) {
    assert(existsSync(retry), "Secret already exists. Refusing to overwrite.");
    publicPin = JSON.parse(readFileSync(retry,"utf8")).publicPin;
    assert(typeof publicPin === "string" && /^[A-Za-z0-9+/]{122}==$/.test(publicPin));
  } else {
    assert(!existsSync(retry), "Inspect the previous public pin before retrying.");
    const { publicKey, privateKey } = generateKeyPairSync("ec",{namedCurve:"prime256v1"});
    publicPin = publicKey.export({type:"spki",format:"der"}).toString("base64");
    writeFileSync(retry, JSON.stringify({publicPin}), {flag:"wx"});
    // Only a public key is ever written to the checkout.
    const secret = privateKey.export({type:"pkcs8",format:"der"});
    try {
      gh(["secret","set",name,"--repo",repo],secret.toString("base64"));
    } finally { secret.fill(0); }
  }
  const json = JSON.stringify({ keys:{[keyId]:publicPin},sources:["dragline"],bundle:null },null,2)+"\n";
  gh(["api",target,"--method","PUT","--input","-"],JSON.stringify({
    branch:"main",sha:file.sha,message:"Pin the restricted delivery list public key",
    content:Buffer.from(json).toString("base64"),
  }));
  const applied = get("/contents/src/trust.json?ref=main");
  assert(Buffer.from(applied.content,"base64").toString() === json);
  console.log("Public key pinned. Pull main and rebuild the extension before distribution.");
  gh(["workflow","run","data.yml","--ref","main","--repo",repo]);
  console.log("Requested the first review. Check the Actions summary for publication.");
}
try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
