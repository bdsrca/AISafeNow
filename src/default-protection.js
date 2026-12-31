// Durable, deliberately narrow main-frame rules. No downloaded regex or model
// can modify this policy. Root-label matching never inspects page content.
// Only distinctive identities and compound lures are used; no broad brand,
// TLD, IP, keyword, URL path or shared-host block.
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
const credentials = "secure-?login|account-?verify|account-?verification|password-?reset|account-?recovery|account-?locked|security-?alert|billing-?update|payment-?failed";
const sector = {
  CA_bank:"online-?banking-?login|fraud-?alert-?verify|pending-?fund-?verify|e-?transfer-?confirm",
  US_bank:"online-?banking-?login|fraud-?alert-?verify|pending-?fund-?verify|transfer-?confirm",
  CA_gov:"tax-?refund-?claim|tax-?debt-?payment|benefit-?verify",
  US_gov:"tax-?refund-?claim|tax-?debt-?payment|benefit-?verify",
  CA_delivery:"unpaid-?postage|delivery-?fee|unpaid-?toll|delivery-?reschedule",
  US_delivery:"unpaid-?postage|delivery-?fee|delivery-?reschedule",
  global_account:"desktop-?installer|security-?update-?download|restore-?wallet|seed-?phrase-?verify|suspended-?account"
};
const tlds = "(com|net|org|info|top|xyz|vip|online|app|site|live|cyou|shop|click|link|help|support|pro|icu|cc|us|me|biz|tech|store|space|tk|ml)";
const start = "^https?://([a-z0-9-]+\\.)*";
const end = "\\."+tlds+"\\.?(:[0-9]+)?(/|$)";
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
      const action="("+credentials+"|"+sector[set]+")";
      // Both orders; all material is anchored to the final registrable label.
      add(set,"("+brand+"-?"+action+"|"+action+"-?"+brand+")[0-9]{0,8}",
        "https://"+brand+"-account-verification.net/");
    }
  }
  // Highly specific recurring kit labels already screened by the signed-feed
  // policy. Restrict to the exact compound and numeric campaign suffix.
  for (const brand of ["facebook","instagram"]) {
    add("global_account",brand+"-?(verify-?issue-?meta|checkpoint-?policy-?violation-?social-?network|policy-?form|business-?help-?center-?fanpage-?checkpoint)[0-9]{3,16}",
      "https://"+brand+"-verify-issue-meta123.tk/");
  }
  return result;
}
