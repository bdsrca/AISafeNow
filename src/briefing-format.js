// A signed briefing has its own signature domain and cannot be used as a blocklist.
export const signatureDomain = "bluewall-briefing-v1\n";
export const briefingLimit = 24_000;
export const kevSource = "https://github.com/cisagov/kev-data";
export const canadaSource = "https://www.cyber.gc.ca";
const calendarDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  new Date(Date.parse(date)).toISOString().slice(0, 10) === date;
const exact = (object, fields) => !!object && Object.keys(object).sort().join(" ") === fields;

export function checkEdition(edition, now = Date.now()) {
  if (!exact(edition, "issued schema stories") || edition.schema !== 1 ||
      !Number.isSafeInteger(edition.issued) || edition.issued <= 0 || edition.issued > now ||
      !Array.isArray(edition.stories) || edition.stories.length < 1 || edition.stories.length > 3)
    throw Error("Invalid briefing edition");
  const seen = new Set();
  const day = new Date(edition.issued).toISOString().slice(0, 10);
  for (const story of edition.stories) {
    if (!exact(story, "date kind title url") || typeof story.title !== "string" ||
        story.title.length < 1 || story.title.length > 200 || /[\p{C}<>]/u.test(story.title) ||
        typeof story.date !== "string" || !calendarDate(story.date) || story.date > day ||
        typeof story.url !== "string" || seen.has(story.title))
      throw Error("Invalid briefing story");
    const campaign = story.kind === "campaign" &&
      /^https:\/\/www\.cyber\.gc\.ca\/en\/alerts-advisories\/[a-z0-9-]{1,225}$/.test(story.url);
    const exploited = story.kind === "exploited" && story.url === kevSource &&
      /\bCVE-\d{4}-\d{4,}\b/.test(story.title);
    if (!campaign && !exploited) throw Error("Unsupported briefing source");
    seen.add(story.title);
  }
  return edition;
}

export async function verifyBriefing(bundle, publicKey, now = Date.now()) {
  if (!exact(bundle, "bytes signature") ||
      typeof bundle.bytes !== "string" || bundle.bytes.length > briefingLimit ||
      typeof bundle.signature !== "string" || bundle.signature.length !== 88)
    throw Error("Invalid briefing envelope");
  const decode = (value) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("spki", decode(publicKey),
    { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const bytes = decode(bundle.bytes);
  const signature = decode(bundle.signature);
  if (signature.length !== 64 ||
      !(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signature, bytes)))
    throw Error("Invalid briefing signature");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (!text.startsWith(signatureDomain)) throw Error("Invalid briefing domain");
  return checkEdition(JSON.parse(text.slice(signatureDomain.length)), now);
}
