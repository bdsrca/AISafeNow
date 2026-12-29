// Bank rules apply only to an exact, feed-listed registrable domain.
// Match a whole brand at an edge, then consume the entire remaining label.
const brands = {
  CA: ["rbcroyalbank", "rbcroyal", "royalbankofcanada", "tdcanadatrust",
    "tdbank", "tdeasyweb", "bmo", "cibc", "scotiabank", "desjardins",
    "interac", "wealthsimple", "simplii", "tangerinebank", "rbc"],
  US: ["bankofamerica", "wellsfargo", "chasebank", "chase", "citibank",
    "capitalone", "usbank", "navyfederal", "zellepay", "truistbank", "pncbank"],
};
const actions = /^(?:login|signin|verify|verification|authentication|authentification|auth|secure|security|unlock|accountupdate|accountverify|fraudalert|deposit|refund|etransfer|transfer|password|confirm|alert|alerts|claimsfraud|unlocked|banking|loginweb)$/;
const context = /^(?:ca|us|com|web|online|mobile|secure|account|accounts|client|policy|setup|update|funds|transf|pendingfund|bank|banking|payment|billing|revenue|portail|accweb|enligne|cad|info|https|validate|profiles|request|req|my|e|id|sec|hold|comp)$/;
export function bankRegion(host) {
  if (typeof host !== "string" || host.length > 74) return null;
  const hit = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(com|net|org|info|top|xyz|vip|online|app|site|live|sbs|cloud|cyou|ph|com\.ph|ca)$/.exec(host);
  if (!hit || hit[1].length > 63) return null;
  const name = hit[1].replaceAll("-", "");
  for (const [region, names] of Object.entries(brands)) {
    for (const brand of names) {
      if (!name.startsWith(brand) && !name.endsWith(brand)) continue;
      const rest = (name.startsWith(brand) ? name.slice(brand.length) : name.slice(0,-brand.length))
        .replace(/[0-9]{1,8}$/, "");
      // Short or ordinary words require a more specific banking lure.
      if (["bmo","rbc","chase"].includes(brand) &&
          !/^(authentication|securelogin|secureverify|accountupdate|accountverify|onlinebankinglogin|loginverify)$/.test(rest)) continue;
      if (/^(onlinebanking|banking|alerts?|secure|auth)$/.test(rest)) continue;
      if (actions.test(rest)) return region;
      for (let i = 1; i < rest.length; i++) {
        const a = rest.slice(0,i), b = rest.slice(i);
        if ((actions.test(a) && (context.test(b) || actions.test(b))) ||
            (context.test(a) && actions.test(b))) return region;
      }
    }
  }
  return null;
}
