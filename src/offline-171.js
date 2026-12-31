// Locally packaged, reviewed structural patterns. These are not downloaded
// expressions and never match arbitrary subdomains, paths or bare brand names.
// Keep IDs append-only, one compact RE2 per identity and pattern family.
const identities = {
 CA_bank: "tdbank tdcanadatrust tdeasyweb rbcroyalbank royalbankofcanada bmoonlinebanking bankofmontreal cibc scotiabank desjardins wealthsimple simplii simplii-financial tangerinebank interac interacetransfer nationalbankofcanada atbfinancial vancity pcfinancial coastcapitalsavings servuscreditunion laurentianbank alternabank eqbank questrade cibcmellon meridiancreditunion conexuscreditunion manulife sunlife canadalife",
 US_bank: "bankofamerica wellsfargo chasebank citibank capitalone navyfederal truistbank zellepay americanexpress usbank pncbank fidelityinvestments charlesschwab discovercard",
 CA_gov: "craarc cra-canada canada-revenue-agency canadarevenueagency servicecanada myservicecanada msca-canada revenuquebec ircc-canada immigrationcanada cic-canada ontario-serviceontario serviceontario drivetest saaq-quebec icbc-insurance",
 US_gov: "irsusa irsgov irs-tax socialsecurityadmin socialsecuritygov uscis-gov uscis-immigration medicare-gov medicaid-gov fafsa-gov studentaid-gov login-gov va-gov usajobs-gov",
 global_account: "chatgpt openai claudeai anthropic geminiai google-gemini copilotai microsoft-copilot cursorai perplexityai deepseek grokai midjourney mistralai github-copilot",
};
const compound = {
 CA_bank: "(verify-account|account-unlock|login-verification|identity-verification|secure-signin|security-verification)",
 US_bank: "(verify-account|account-unlock|login-verification|identity-verification|secure-signin|security-verification)",
 CA_gov: "(verify-identity|identity-verification|tax-refund-claim|benefit-payment-claim|secure-signin)",
 US_gov: "(verify-identity|identity-verification|tax-refund-claim|benefit-payment-claim|secure-signin)",
 global_account: "(verify-account|login-verification|identity-verification|secure-signin|account-unlock|billing-verification)",
};
const second = {
 CA_bank: "(confirm-transfer|transfer-verification|card-unlock|card-verification)",
 US_bank: "(confirm-transfer|transfer-verification|card-unlock|card-verification)",
 CA_gov: "(claim-tax-refund|verify-benefit-payment|refund-verification)",
 US_gov: "(claim-tax-refund|verify-benefit-payment|refund-verification)",
 global_account: "(account-verification|secure-login|password-reset|verify-subscription|subscription-verification)",
};
// Explicit roots include official AI tools not yet in the reminder catalog.
export const newOfficialRoots = [
 "perplexity.ai","deepseek.com","x.ai","grok.com","midjourney.com","mistral.ai","cursor.com",
 "cursor.sh","claude.ai","anthropic.com","openai.com","chatgpt.com","google.com","microsoft.com","github.com"
];
export function extra171(excluded) {
 const out=[];let id=92000;
 const excludedRequestDomains=[...new Set([...excluded,...newOfficialRoots])].sort();
 const end="\\.(com|net|org|info|top|xyz|tk)(:[0-9]+)?(/|$)";
 for(const [set,names] of Object.entries(identities)) {
  for(const brand of names.split(" ")) {
   for(const [expr,lure] of [[compound[set],compound[set].slice(1,-1).split("|")[0]],[second[set],second[set].slice(1,-1).split("|")[0]]]) {
    // Do not repeat older AI credential rules; overlapping alternatives are
    // harmless but would inflate the count of new patterns.
    const clean=set==="global_account"&&["chatgpt","openai","claudeai","anthropic","geminiai","copilotai"].includes(brand)&&expr===second[set]
      ? "(verify-subscription|subscription-verification)" : expr;
    const sample=clean===expr?lure:"verify-subscription";
    out.push({set,example:"https://"+brand+"-"+sample+".net/",rule:{id:id++,priority:1,action:{type:"block"},condition:{
     regexFilter:"^https?://"+brand+"-?"+clean.replaceAll("-","-?")+end,excludedRequestDomains,resourceTypes:["main_frame"]
    }}});
   }
  }
 }
 // Full official identity embedded in an unrelated host, plus a separate
 // access-related label. Never block on brand text or suffix alone.
 // Explicitly avoid shared services and common legitimate proxy namespaces.
 const protectedServices=["translate.goog","translate.google.com","googleusercontent.com","github.io","pages.dev","cloudfront.net","amazonaws.com","azurewebsites.net","vercel.app","netlify.app","wordpress.com","blogspot.com","workers.dev","web.app","firebaseapp.com","wixsite.com"];
 const embedded={
  CA_bank:"td.com rbcroyalbank.com royalbank.com bmo.com cibc.com scotiabank.com interac.ca tangerine.ca simplii.com desjardins.com wealthsimple.com nbc.ca vancity.com atb.com pcfinancial.ca manulife.ca sunlife.ca",
  US_bank:"paypal.com chase.com wellsfargo.com bankofamerica.com citibank.com capitalone.com zellepay.com zelle.com americanexpress.com usbank.com navyfederal.org fidelity.com schwab.com discover.com",
  CA_gov:"canada.ca revenuquebec.ca ontario.ca icbc.com drivetest.ca",
  US_gov:"irs.gov ssa.gov uscis.gov medicare.gov medicaid.gov studentaid.gov login.gov va.gov",
  global_account:"chatgpt.com openai.com anthropic.com claude.ai cursor.com perplexity.ai deepseek.com grok.com x.ai midjourney.com mistral.ai"
 };
 // The final suffix is bounded; intermediates are simple DNS labels only.
 // Separate exact access label (or compound) must be present after the
 // impersonated hostname; no generic URL-path scanning.
 const label="[a-z0-9-]+";
 const access="(login|signin|verify|verification|account|secure|auth|account-verify|secure-login|verify-account)";
 const tlds="(com|net|org|info|top|xyz|tk|ru|co|site|online)";
 for(const [set,names] of Object.entries(embedded))for(const identity of names.split(" ")){
  if(identity.length<6)continue; // very short identities are ambiguous
  const regexFilter="^https?://(www\\.)?"+identity.replaceAll(".","\\.")+"\\.("+label+"\\.)?"+access+"\\."+label+"\\."+tlds+"\\.?(:[0-9]+)?(/|$)";
  const exclusions=[...new Set([...excludedRequestDomains,...protectedServices])].sort();
  out.push({set,example:"https://"+identity+".verify.fixture-example.net/",rule:{id:id++,priority:1,action:{type:"block"},condition:{regexFilter,excludedRequestDomains:exclusions,resourceTypes:["main_frame"]}}});
 }
 return out;
}
