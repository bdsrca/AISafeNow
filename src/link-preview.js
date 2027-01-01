import { compile, defaults } from "./core.js";
import { verifyList } from "./threat.js";
import data from "./data.json" with { type: "json" };
import trust from "./trust.json" with { type: "json" };

const rules = /** @type {{domains: string[][], checks: {pattern: string, sensitive?: boolean, include?: string[], exclude: number}[]}} */ (
  /** @type {any} */ (globalThis).BLUEWALL_PREVIEW_RULES || { domains: [], checks: [] }
);
const decide = compile(data, defaults(data));
const shorteners = new Set(["bit.ly", "t.co", "tinyurl.com", "ow.ly", "is.gd", "rb.gy", "buff.ly"]);
const domainMatches = (host, domain) => host === domain || host.endsWith("." + domain);

export async function previewLink(raw) {
  const input = raw.trim();
  if (input.length > 4096 || !/^https?:\/\//i.test(input) || /[\x00-\x20\x7f\\]/.test(input)) return null;
  let url;
  try { url = new URL(input); } catch { return null; }
  const hostname = url.hostname;
  const credentials = Boolean(url.username || url.password);
  url.username = "";
  url.password = "";
  url.search = "";
  url.hash = "";
  const offline = rules.checks.some(({ pattern, sensitive, include, exclude }) =>
    new RegExp(pattern, sensitive ? "" : "i").test(url.href) &&
    (!include || include.some(domain => domainMatches(hostname, domain))) &&
    !rules.domains[exclude].some(domain => domainMatches(hostname, domain)));
  const decision = decide(url.href);
  let signed = false, listAvailable = false;
  try {
    const { listActive, listFloor } = await chrome.storage.local.get(["listActive", "listFloor"]);
    if (listActive) {
      const active = await verifyList(listActive, trust, data, Date.now(), listFloor);
      signed = active.hosts.includes(hostname.replace(/\.$/, ""));
      listAvailable = true;
    }
  } catch {
    // A missing, stale or invalid cached list cannot contribute evidence.
  }
  return { hostname, credentials, offline, signed, listAvailable,
    shortened: [...shorteners].some(domain => domainMatches(hostname, domain)),
    reminder: decision.action === "WARN" || decision.action === "PAUSE" };
}
