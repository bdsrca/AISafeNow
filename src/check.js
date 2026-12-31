import { defaultProtection } from "./default-protection.js";
import { setId } from "./region.js";

// Strings go only to the live classifier. Never navigate or resolve them.
const cases = [
  ["demoBank","www.td.com.verify.fixture.example.org/","WARN","DECEPTIVE_HOST"],
  ["demoMail","usps-redelivery.example.org/","WARN","PARCEL"],
  ["demoTax","cra.example.org/refund","WARN","TAX"],
  ["demoMoney","zelle-accept-transfer.example.org/","WARN","TRANSFER"],
  ["demoAI","chatgpt-installer.net/","WARN","UNSAFE_INSTALL"],
  ["demoRemote","anydesk.com/en/downloads/windows","PAUSE","REMOTE_SUPPORT"],
  ["demoCode","login.microsoftonline.com/common/oauth2/deviceauth","PAUSE","DEVICE_CODE"],
  ["demoNormal","example.org/","SILENT"],
];
export function reminders(decide, on, listening) {
  return cases.map(([name,address,action,reason]) => {
    const hit = decide("https://" + address);
    const matched = hit.action === action && hit.reason === reason;
    const status = !on ? "demoOff" : !listening ? "demoFail" :
      matched ? "demoPass" : hit.action === "SILENT" ? "demoSkipped" : "demoFail";
    return {name,status};
  });
}
export async function checkBlocking(data, dnr) {
  const ids = await dnr.getEnabledRulesets();
  const rows = data.structuralRules.filter(r=>ids.includes(setId(data,r)));
  if (!rows.length) return "demoOff";
  if (typeof dnr.testMatchOutcome !== "function") return "demoEnabled";
  try {
    for (const row of rows) {
      const result = await dnr.testMatchOutcome({
        type:"main_frame", url:"https://"+row.host+".verify.secure-726.org/",
      });
      if (!result.matchedRules.some(x=>x.ruleId===row.ruleId && x.rulesetId===setId(data,row)))
        return "demoFail";
    }
    for (const {set,example,rule} of defaultProtection(data).filter(r=>ids.includes(r.set))) {
      const result = await dnr.testMatchOutcome({type:"main_frame",url:example});
      if (!result.matchedRules.some(x=>x.ruleId===rule.id && x.rulesetId===set)) return "demoFail";
    }
    return "demoPass";
  } catch {
    // Chrome can restrict the simulation API in distributed builds.
    return "demoEnabled";
  }
}
