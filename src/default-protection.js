// Durable, deliberately narrow main-frame rules. No downloaded regex or model
// can modify this policy. Root-label matching never inspects page content.
// Only distinctive identities and compound lures are used; no broad brand,
// TLD, IP, keyword, URL path or shared-host block.
import { extra171 } from "./offline-171.js";
import { suffix } from "./core.js";
const families = [
  ["CA_bank","rbcroyalbank tdcanadatrust tdeasyweb scotiabank cibc desjardins wealthsimple simplii tangerinebank interac nationalbankofcanada atbfinancial vancity pcfinancial"],
  ["US_bank","bankofamerica wellsfargo chasebank citibank capitalone navyfederal truistbank zellepay americanexpress usbank"],
  ["CA_gov","craarc servicecanada revenuquebec"],
  ["US_gov","irsusa irsgov"],
  ["CA_delivery","canadapost postescanada purolator canpar 407etr hydroone"],
  ["US_delivery","usps"],
  ["global_account","microsoft office365 outlook appleid icloud paypal coinbase netflix amazon whatsapp instagram facebook dropbox googledrive gmail telegram metamask chatgpt openai claudeai anthropic geminiai copilotai"],
];
// Chrome imposes a tight RE2 memory budget. Use compact literal lures and
// a small suffix set; no subdomain wildcard or nested permutation grammar.
const credentials = "(account-verification|secure-login|password-reset)";
const start = "^https?://";
const end = "\\.(com|net|org|info|top|xyz|tk)(:[0-9]+)?(/|$)";
export function defaultProtection(data) {
  const excludedRequestDomains = [...new Set([
    ...data.brands.flatMap(b=>b.hostRules.map(x=>suffix(x.host).domain)),
    ...data.sensitive.map(x=>suffix(x.host).domain),
    ...data.sources.map(x=>suffix(new URL(x.referenceUrl).hostname).domain),
    "facebook.com","instagram.com","meta.com","paypal.com","amazon.com","fedex.com","dhl.com","coinbase.com","metamask.io","claude.ai","openai.com","chatgpt.com","anthropic.com","telegram.org","outlook.com"
  ].filter(Boolean))].sort();
  let id=91000;
  const result=[];
  function add(set, expression, example) {
    result.push({set,example,rule:{id:id++,priority:1,action:{type:"block"},condition:{
      regexFilter:start+expression+end,excludedRequestDomains,resourceTypes:["main_frame"]
    }}});
  }
  for (const [set, names] of families) {
    for (const brand of names.split(" ")) {
      const action=credentials;
      // One distinctive brand prefix and a compound action, anchored to the final registrable label.
      add(set,brand+"-"+action,
        "https://"+brand+"-account-verification.net/");
    }
  }
  // Highly specific recurring kit labels already screened by the signed-feed
  // policy. Restrict to the exact compound and numeric campaign suffix.
  for (const brand of ["facebook","instagram"]) {
    add("global_account",brand+"-verify-issue-meta[0-9]{3,8}",
      "https://"+brand+"-verify-issue-meta123.tk/");
  }
  return result.concat(extra171(excludedRequestDomains));
}
