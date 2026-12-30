// Fixed vocabulary shared with the collector. Only an exact root label
// qualifies. The local detector alone never installs a blocking rule.
const families = [
  ["account","global","microsoft office365 outlook appleid icloud paypal coinbase netflix amazon whatsapp instagram facebook dropbox googledrive gmail telegram metamask"],
  ["account","global","chatgpt openai claudeai anthropic geminiai copilotai"],
  ["delivery","US","usps"], ["delivery","CA","canadapost postescanada"],
  ["delivery","global","fedex dhl upsparcel"],
  ["gov","CA","craarc revenuquebec servicecanada 407etr"],
  ["gov","US","irsusa irsgov"],
];
const brands = new Map();
for (const [group,region,names] of families)
  for (const name of names.split(" ")) brands.set(name,{group,region});
const action = /^(?:login|logon|signin|verification|verify|passwordreset|accountrecovery|restorewallet|walletconnect|recoverwallet|seedphrase|unlockaccount|resetpassword|confirmidentity|secureaccount|accountlocked|paymentfailed|billingupdate|accountupdate|suspendedaccount|securityalert|supportalert|downloadsetup|desktopinstaller|installupdate|securityupdate|downloadexe|taxrefund|refund|refundclaim|redelivery|reschedule|deliveryfee|unpaidpostage|unpaidtoll|tollpayment|paytoll)$/;
const kits = /^(?:facebook|instagram)(?:verifyissuemeta|checkpointpolicyviolationsocialnetwork|policyform|businesshelpcenterfanpagecheckpoint)[0-9]{3,16}$/;
export function extendedTarget(host) {
  if (typeof host !== "string") return null;
  const parts = /^([a-z0-9-]{5,63})\.(?:tk|ml|com|net|org|ca|co|app|io|info|top|xyz|vip|online|site|live|sbs|cloud|cyou|shop|click|link|help|support|pro|icu|cc|us|me|biz|tech|store|world|space|club|today|digital|one|win|cfd|bond|lol|lat|buzz|best|fun|rest|cam|life|work|services|center|agency|pw|quest|beauty|autos|ink|bar|monster|pics|mom|skin|makeup|fit|golf|boats|homes|hair|hu|de|fr|uk|com\.ph|co\.uk)$/.exec(host);
  if (!parts || /(^-|--|-$)/.test(parts[1])) return null;
  const name = parts[1].replaceAll("-","");
  if (kits.test(name)) return {group:"account",region:"global"};
  const bare = name.replace(/[0-9]{1,8}$/,"");
  for (const [brand,meta] of brands) {
    const rest = bare.startsWith(brand) ? bare.slice(brand.length) :
      bare.endsWith(brand) ? bare.slice(0,-brand.length) : "";
    if (action.test(rest)) return meta;
  }
  return null;
}

// Local warnings require both a reviewed identity and an exact action.
// Only the registrable label and its immediate neighbor are considered.
const identities = new Map([
  ["microsoft","microsoft"],["office365","microsoft"],["outlook","microsoft"],
  ["icloud","icloud"],["appleid","apple"],["google","google"],
  ["scotiabank","scotiabank"],["interac","interac"],["rbcroyalbank","rbc"],
  ["tdcanadatrust","td"],["wellsfargo","us-wellsfargo"],["bankofamerica","us-bankofamerica"],
  ["canadapost","canadapost"],["wealthsimple","wealthsimple"],["desjardins","desjardins"],
]);
const tools = new Set(["chatgpt","openai","claudeai","anthropic","geminiai","copilotai","cursorai","deepseek"]);
const known = new Set(["chatgpt.com","openai.com","claude.ai","anthropic.com","cursor.com",
  "google.com","microsoft.com","office.com","office365.com","live.com","outlook.com",
  "microsoftonline.com","windows.com","apple.com","icloud.com","deepseek.com"]);
const forms = new Map();
for (const word of [...identities.keys(),...tools]) {
  forms.set(word,word);
  for (let i=0; i<word.length; i++) {
    for (const ch of ({a:"а",c:"с",e:"е",i:"і1",o:"о0",p:"р",s:"5",x:"х",y:"у"})[word[i]] || "") {
      const variant = word.slice(0,i)+ch+word.slice(i+1);
      forms.set(new URL("https://"+variant+".invalid").hostname.split(".")[0],word);
    }
  }
}
// One missing letter or adjacent transposition, only for long brands.
// Reject ambiguous spellings. A second, explicit action is mandatory.
const edits = new Map();
for (const name of [...identities.keys(), ...tools]) {
  if (name.length < 8) continue;
  for (let i=0; i<name.length; i++) {
    const rest = name.slice(i+1);
    const variants = [name.slice(0,i)+rest];
    if(rest) variants.push(name.slice(0,i)+rest[0]+name[i]+rest.slice(1));
    for(const v of variants) if(!forms.has(v))
      edits.set(v, edits.has(v) && edits.get(v)!==name ? null : name);
  }
}
const prompt = /^(?:login|signin|verify|verification|securelogin|resetpassword|passwordreset|accountverify|accountrecovery|unlockaccount|secureverify|refund|etransfer|accepttransfer)$/;
const installer = /^(?:download|desktopdownload|downloadsetup|installer|desktopinstaller|setup|downloadexe|installupdate|securityupdate|browserupdate|updateinstaller|fixerror|supportalert|humanverification|verifyhuman|captchafix)$/;
export function localRisk(domain, suffix, host, enabled, paused) {
  if (!domain || known.has(domain)) return null;
  const root = domain.slice(0,-suffix.length-1);
  const left = host === domain ? "" : host.slice(0,-domain.length-1).split(".").pop();
  function match(token, cue) {
    const word = forms.get(token) || edits.get(token);
    if (!forms.has(token) && !/^(?:login|verify|passwordreset|securelogin|accountverify|installupdate|downloadexe|paymentfailed|refundclaim|unpaidtoll|payfine)$/.test(cue)) return null;
    if (!word || !cue) return null;
    const id = identities.get(word);
    if (id && !enabled.has(id)) return null;
    if (!id && paused.includes("account")) return null;
    if (installer.test(cue) && (tools.has(word) || ["microsoft","google","appleid"].includes(word)))
      return {reason:"UNSAFE_INSTALL",id:id || "ai-tools"};
    if (/^(paymentfailed|refundclaim|unpaidtoll|payfine)$/.test(cue)) return {reason:"PAYMENT_RISK",id:id || "ai-tools"};
    if (prompt.test(cue)) return {reason:"VERIFY_ADDRESS",id:id || "ai-tools"};
    return null;
  }
  const pair = match(root,left) || match(left,root);
  if (pair || root.startsWith("xn--")) return pair;
  const flat = root.replaceAll("-","");
  for (let i=4; i<=15 && i<flat.length; i++) {
    const hit = match(flat.slice(0,i),flat.slice(i)) || match(flat.slice(-i),flat.slice(0,-i));
    if (hit) return hit;
  }
  return null;
}
