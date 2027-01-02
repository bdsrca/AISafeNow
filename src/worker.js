import { defaultProtection } from "./default-protection.js";
import { possibleRisk } from "./experiment.js";
import { eligible, iconPaths, pulseFrames, pulseStepMs, canPulse } from "./indicator.js";
import { reminders, checkBlocking } from "./check.js";
import { level, warnings, waitUntil } from "./levels.js";
import { groups, plan, regional, setId, countDay } from "./region.js";
import trust from "./trust.json" with { type: "json" };
import { createBriefingUpdates } from "./briefing-updates.js";
import { download, due } from "./updates.js";
import { verifyList, reconcileList } from "./threat.js";
import data from "./data.json" with { type: "json" };
import {
  compile,
  entry,
  defaults,
  overrides,
  upgradeGroups,
  migrate,
  rules,
  validate,
} from "./core.js";
const {
  storage: { local, session },
  runtime,
  permissions,
  tabs,
  declarativeNetRequest: dnr,
} = chrome;
const briefingUpdates = createBriefingUpdates(local);
const enabled = () => permissions.contains({ permissions: ["webNavigation"] });
const page = (name) => runtime.getURL(name + ".html");
const warning = (ref) => page("warning") + "#" + ref;
const read = async () =>
  migrate((await local.get("prefs")).prefs, data, chrome.i18n.getUILanguage());
let experiment = false;
let decide,
  broken = false;
const personal = async () =>
  (await dnr.getDynamicRules()).filter(
    (r) => r.id >= 100000 && r.id < 1000200000,
  );
async function pausedIds() {
  const { paused = [] } = await local.get("paused");
  if (!Array.isArray(paused)) throw Error();
  return paused;
}
async function reconcileGroups(paused, prefs) {
  if (!Array.isArray(paused) || !paused.every((x) => groups.includes(x)))
    throw Error();
  const current = await dnr.getEnabledRulesets(),
    wanted = plan(data, prefs, paused);
  const enableRulesetIds = wanted.filter((id) => !current.includes(id));
  const disableRulesetIds = current.filter((id) => !wanted.includes(id));
  if (enableRulesetIds.length || disableRulesetIds.length)
    await dnr.updateEnabledRulesets({ enableRulesetIds, disableRulesetIds });
  const live = await dnr.getEnabledRulesets();
  if (live.length !== wanted.length || wanted.some((x) => !live.includes(x)))
    throw Error();
}
async function syncRules(p) {
  const before = await personal(),
    after = rules(p.personalLists.block);
  if (
    before.length === after.length &&
    after.every((a) =>
      before.some(
        (b) =>
          a.id === b.id &&
          b.action.type === "block" &&
          b.condition.regexFilter === a.condition.regexFilter &&
          String(b.condition.resourceTypes) === "main_frame",
      ),
    )
  )
    return;
  if (
    after.length > dnr.MAX_NUMBER_OF_DYNAMIC_RULES ||
    after.length > dnr.MAX_NUMBER_OF_REGEX_RULES
  )
    throw Error();
  await dnr.updateDynamicRules({
    removeRuleIds: before.map((r) => r.id),
    addRules: /** @type {chrome.declarativeNetRequest.Rule[]} */ (after),
  });
}
const lang = chrome.i18n.getUILanguage();
const listState = async (prefs, incoming = null) =>
  reconcileList(
    local,
    dnr,
    trust,
    data,
    prefs.useList,
    Date.now(),
    regional(data, prefs),
    incoming,
    false,
    await pausedIds(),
  );
async function save(p, paused = undefined) {
  validate(p, data);
  await resetIndicators();
  const old = await read(),
    before = await pausedIds();
  const persist = (prefs, groups) =>
    local.set({ prefs: overrides(prefs, data, lang), paused: groups });
  try {
    if (
      p.advanced &&
      !old.advanced &&
      !plan(data, p, paused ?? before).some((id) => id.startsWith("adv_"))
    )
      throw Error();
    await persist(p, paused ?? before);
    await reconcileGroups(paused ?? before, p);
    await syncRules(p);
    if (
      (old.useList !== p.useList || old.regions.join() !== p.regions.join() || paused !== undefined) &&
      (await listState(p)).status === "failedList"
    )
      throw Error();
    if (!p.advanced) {
      experiment=false;
      await local.remove("aiOptIn");
    }
    decide = compile(data, p, paused ?? before);
    broken = false;
    for (const {id} of await tabs.query({active:true})) if (id!=null) refreshIndicator(id);
  } catch {
    broken = true;
    await persist(old, before);
    await reconcileGroups(before, old);
    await syncRules(old);
    await listState(old);
    decide = compile(data, old, before);
    broken = false;
    throw Error();
  }
}
let queue = Promise.resolve();
/** @template T
 * @param {() => T | Promise<T>} job
 * @returns {Promise<T>}
 */
function serial(job) {
  const task = queue.then(job);
  queue = task.then(() => {}, () => {});
  return task;
}
// New profiles enable updates at installation. Existing choices and legacy
// profiles are preserved; imports and remote responses cannot enable updates.
const configured = trust.sources.length > 0 && Object.keys(trust.keys).length > 0;
let pendingDownload;
function cancelDownload() {
  pendingDownload?.abort();
  pendingDownload = undefined;
}
function refresh() {
  if (!configured || pendingDownload || broken) return;
  const controller = new AbortController();
  pendingDownload = controller;
  const current = () => pendingDownload === controller;
  // Reserve the check inside the worker queue, then release it before I/O.
  // Navigation checks and settings changes must not wait for GitHub.
  serial(async () => {
    const { onlineLists, listAttempt } = await local.get(["onlineLists", "listAttempt"]);
    const now = Date.now();
    if (!current() || onlineLists !== true || !(await read()).useList ||
        !due(listAttempt, now)) return false;
    await local.set({ listAttempt: now });
    return true;
  }).then(async (start) => {
    if (!start || !current()) return;
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const incoming = await download(controller.signal);
      await serial(async () => {
        const prefs = await read();
        const { onlineLists, listFloor } = await local.get(["onlineLists", "listFloor"]);
        if (!current() || onlineLists !== true || !prefs.useList || broken) return;
        const candidate = await verifyList(incoming, trust, data, Date.now(), listFloor);
        const result = await listState(prefs, incoming);
        if (!("digest" in result) || result.digest !== candidate.digest) throw Error();
        await local.set({ listError: false });
      });
    } finally {
      clearTimeout(timer);
    }
  }).catch(() => serial(async () => {
    if (current()) await local.set({ listError: true });
  })).catch(() => {}).finally(() => {
    if (current()) pendingDownload = undefined;
  });
}
const jobs = new Map();
function inTab(tab, fn) {
  const previous = jobs.get(tab) || Promise.resolve();
  const task = Promise.all([previous, ready])
    .then(fn)
    .catch(() => {})
    .finally(() => {
      if (jobs.get(tab) === task) jobs.delete(tab);
    });
  jobs.set(tab, task);
}

const drop = (tab) => session.remove(String(tab));
async function context(tab) {
  /** @type {{ref?:string,shown?:boolean,counted?:boolean,readyAt?:number,advanced?:boolean,seen?:string,pass?:string,doc?:string,until:number,r?:any}} */
  const c = /** @type {any} */ ((await session.get(String(tab)))[tab]);
  if (c && Date.now() < c.until) return c;
  if (c) await drop(tab);
}
const badges = new Map();
const pulses = new Map();
let indicatorEpoch = 0;
// Chrome retains per-tab icon state when the worker stops. Reconcile all tabs
// on startup or configuration change, without reading or storing addresses.
async function resetIndicators() {
  indicatorEpoch++;
  badges.clear();
  pulses.clear();
  await Promise.allSettled((await tabs.query({})).map(async ({id})=>{
    if (id != null) await clearBadge(id);
  }));
}
function refreshIndicator(tabId) {
  const token = generations.get(tabId);
  inTab(tabId,async()=>{
    if (!decide || broken || !(await enabled())) return;
    const frame = await chrome.webNavigation.getFrame({tabId,frameId:0});
    if (!frame || token !== generations.get(tabId)) return;
    // Keep warning shields on their actual warning page.
    const c = await context(tabId);
    if (c?.ref && frame.url === warning(c.ref)) {
      await showWarningIcon(tabId);
      return;
    }
    await clearBadge(tabId);
    await showBadge(tabId,token,frame.url,decide(frame.url));
  });
}
tabs.onActivated.addListener(({tabId})=>refreshIndicator(tabId));

async function clearBadge(tabId) {
  badges.delete(tabId);
  await Promise.allSettled([
    chrome.action.setBadgeText({tabId,text:""}),
    chrome.action.setTitle({tabId,title:"BlueWall"}),
    chrome.action.setIcon({tabId,path:iconPaths("normal")}),
  ]);
}
/** @param {number} tabId @param {string} title */
async function pulse(tabId,title) {
  const token = Symbol();
  badges.set(tabId,token);
  try {
    await Promise.all([
      chrome.action.setBadgeText({tabId,text:""}),
      chrome.action.setTitle({tabId,title}),
      chrome.action.setIcon({tabId,path:iconPaths(pulseFrames[0])}),
    ]);
  } catch { await clearBadge(tabId); return; }
  // Queue each bounded static frame. Navigation, settings changes and warnings
  // invalidate the token before a later frame may overwrite a new state.
  for (let i=1;i<pulseFrames.length;i++) {
    setTimeout(()=>inTab(tabId,async()=>{
      if(badges.get(tabId)!==token) return;
      if(i===pulseFrames.length-1) await clearBadge(tabId);
      else await chrome.action.setIcon({tabId,path:iconPaths(pulseFrames[i])});
    }),i*pulseStepMs);
  }
}
async function showWarningIcon(tabId) {
  const p = await read();
  const title = {en:"BlueWall · Safety warning",zh:"BlueWall · 安全提醒",fr:"BlueWall · Alerte de sécurité",es:"BlueWall · Aviso de seguridad"}[p.locale];
  badges.set(tabId,Symbol());
  await Promise.allSettled([
    chrome.action.setIcon({tabId,path:iconPaths("warning")}),
    chrome.action.setTitle({tabId,title}),
    chrome.action.setBadgeBackgroundColor({tabId,color:"#a42a32"}),
    chrome.action.setBadgeText({tabId,text:"!"}),
  ]);
}
async function showBadge(tabId, generation, url, decision) {
  const epoch = indicatorEpoch;
  const [prefs,paused] = await Promise.all([read(),pausedIds()]);
  const hint = experiment && decision.action==="SILENT" && url.startsWith("https:") &&
    possibleRisk(url,prefs,data,paused,experiment);
  if (broken || (!hint && !eligible(url,decision,data,prefs,paused)) ||
      !(await enabled()) || generations.get(tabId)!==generation || epoch!==indicatorEpoch) return;
  const title = hint ? {en:"Experimental AI · Check this address before entering details",
    zh:"实验性 AI 提示 · 输入信息前请核实网址",fr:"IA expérimentale · Vérifiez l’adresse",es:"IA experimental · Comprueba la dirección"}[prefs.locale] : {en:"BlueWall protection is on",zh:"BlueWall 防护已开启",
    fr:"Protection BlueWall activée",es:"Protección de BlueWall activa"}[prefs.locale];
  if (hint) {
    badges.set(tabId,Symbol());
    await Promise.allSettled([
      chrome.action.setIcon({tabId,path:iconPaths("risk")}),
      chrome.action.setBadgeBackgroundColor({tabId,color:"#985000"}),
      chrome.action.setTitle({tabId,title}),
      chrome.action.setBadgeText({tabId,text:"?"}),
    ]);
  } else if (canPulse(Date.now(),pulses.get(tabId))) {
    pulses.set(tabId,Date.now());
    await pulse(tabId,title);
  }
}
async function revoke() {
  experiment=false;
  await local.remove("aiOptIn");
  await resetIndicators();
  generations.clear();
  await session.clear();
  await chrome.action.setBadgeText({ text: "" });
}
// Invalidate pending work synchronously, before the replacement page commits.
const generations = new Map();
function begin(d) {
  if (d.frameId === 0 && d.tabId >= 0) {
    generations.set(d.tabId, Symbol());
    badges.delete(d.tabId);
    inTab(d.tabId,()=>clearBadge(d.tabId));
  }
}
function listen() {
  const nav = chrome.webNavigation;
  if (!nav) return;
  if (!nav.onBeforeNavigate.hasListener(begin))
    nav.onBeforeNavigate.addListener(begin);
  for (const event of [nav.onCommitted, nav.onHistoryStateUpdated]) {
    if (!event.hasListener(navigate)) event.addListener(navigate);
  }
}
function navigate(d) {
  if (
    d.tabId < 0 ||
    d.frameId !== 0 ||
    d.documentLifecycle !== "active" ||
    !d.documentId
  )
    return;
  const tab = d.tabId,
    generation = generations.get(tab);
  inTab(tab, async () => {
    if (!(await enabled())) return;
    const c = await context(tab);
    if (c?.ref && d.url === warning(c.ref)) { await showWarningIcon(tab); return; }
    if (!decide) return;
    const r = decide(d.url),
      key = r.reason + ":" + r.id;
    if (
      c?.seen &&
      c.doc === d.documentId &&
      c.seen === key &&
      !d.transitionQualifiers?.includes("forward_back")
    )
      return;
    if (c && !(c.seen && c.doc === d.documentId)) await drop(tab);
    await clearBadge(tab);
    if (!["WARN", "PAUSE"].includes(r.action)) {
      if (r.action !== "SILENT" || !d.url.startsWith("https:")) return;
      const hostname = new URL(d.url).hostname;
      if (experiment || data.brands.some(b=>b.hostRules.some(rule=>rule.host===hostname)))
        await showBadge(tab,generation,d.url,r);
      return;
    }
    if (
      c?.pass === r.id &&
      r.action === "PAUSE" &&
      d.url === entry(data.sensitive.find((e) => e.id === r.id))
    ) {
      await session.set({
        [tab]: { doc: d.documentId, seen: key, until: Date.now() + 30000 },
      });
      return;
    }
    // Allow immediate redirects and quick exits to win.
    await new Promise((resolve) => setTimeout(resolve, 65));
    if (generations.get(tab) !== generation || !(await enabled())) return;
    const ref = crypto.randomUUID();
    await session.set({
      [tab]: { ref, doc: d.documentId, until: Date.now() + 600000, r },
    });
    try {
      const [f, allowed] = await Promise.all([
        chrome.webNavigation.getFrame({ tabId: tab, frameId: 0 }),
        enabled(),
      ]);
      if (
        generations.get(tab) !== generation ||
        !allowed ||
        !f ||
        f.documentId !== d.documentId ||
        f.documentLifecycle !== "active" ||
        f.url !== d.url ||
        JSON.stringify(decide(f.url)) !== JSON.stringify(r)
      ) {
        await drop(tab);
        return;
      }
      await tabs.update(tab, { url: warning(ref) });
    } catch {
      await drop(tab);
    }
  });
}
listen();
permissions.onAdded.addListener(() => {
  listen();
  void local.remove("accessLost");
  serial(snapshot).catch(() => {});
});
permissions.onRemoved.addListener(() => {
  generations.clear();
  serial(async () => {
    await Promise.all([...jobs.values()]);
    if (!(await enabled()) && (await local.get("hadAccess")).hadAccess)
      await local.set({accessLost:true});
    await revoke();
  });
});
tabs.onRemoved.addListener((tab) => {
  badges.delete(tab);
  pulses.delete(tab);
  generations.set(tab, Symbol());
  inTab(tab, () => {
    generations.delete(tab);
    return drop(tab);
  });
});
let lastActivityCheck = 0;
tabs.onUpdated.addListener((tab, change) => {
  if (change.status === "complete" && Date.now()-lastActivityCheck>=60000) {
    lastActivityCheck=Date.now();
    serial(async()=>listState(await read())).then(refresh).catch(()=>{});
  }
  if (change.status === "complete")
    inTab(tab, async () => {
      const c = await context(tab);
      if (
        c?.shown &&
        !(
          await runtime.getContexts({
            tabIds: [tab],
            documentUrls: [warning(c.ref)],
          })
        ).length
      )
        await drop(tab);
    });
});
runtime.onInstalled.addListener((info) => {
  if (info.reason === "install")
    serial(async () => {
      const existing = await local.get(["installed","prefs","onlineLists"]);
      if (!existing.installed) {
        // An install event with retained data is not a new profile.
        const first = !Object.hasOwn(existing,"prefs") && !Object.hasOwn(existing,"onlineLists");
        const initial={installed:true,...(first?{onlineLists:true}:{})};
        await local.set(initial);
        await tabs.create({ url: page("welcome") });
      }
    }).then(refresh).catch(()=>{});
});
const ready = serial(async () => {
  // Older Chrome only exposes this method on session. We ship no content scripts.
  await resetIndicators();
  await listState(await read().catch(() => defaults(data, lang)));
  await local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });
  const { prefs, paused = [] } = await local.get(["prefs", "paused"]);
  const next = upgradeGroups(paused, prefs, groups);
  const p = migrate(prefs, data, lang);
  if (prefs || next.length)
    await local.set({ prefs: overrides(p, data, lang), paused: next });
  await reconcileGroups(next, p);
  decide = compile(data, p, next);
  await syncRules(p);
  if (await enabled()) {
    experiment = p.advanced && (await local.get("aiOptIn")).aiOptIn === true;
    listen();
    for (const k of Object.keys(await session.get(null))) await context(k);
  } else await revoke();
}).catch(() => {
  broken = true;
});
async function snapshot() {
  const liveSets = await dnr.getEnabledRulesets(),
    paused = await pausedIds(),
    actual = await personal();
  let valid = true;
  const prefs = await read().catch(() => {
    valid = false;
    return defaults(data, lang);
  });
  const expected = rules(prefs.personalLists.block);
  const consistent =
    expected.length === actual.length &&
    expected.every((r) =>
      actual.some(
        (x) =>
          x.id === r.id &&
          x.action.type === "block" &&
          x.condition.regexFilter === r.condition.regexFilter &&
          String(x.condition.resourceTypes) === "main_frame",
      ),
    );
  const list = await listState(prefs);
  const { onlineLists, listError } = await local.get(["onlineLists", "listError"]);
  const planned = plan(data, prefs, paused);
  const declared =
    runtime.getManifest().declarative_net_request?.rule_resources || [];
  const basic = data.structuralRules.filter((r) =>
    liveSets.includes(setId(data, r)),
  );
  const extraBasic = defaultProtection(data).filter(r=>liveSets.includes(r.set)).length;
  const live = groups.filter((g) => basic.some((r) => r.group === g));
  const on = await enabled();
  const {hadAccess,accessLost} = await local.get(["hadAccess","accessLost"]);
  if (on && (!hadAccess || accessLost)) await local.set({hadAccess:true,accessLost:false});
  const nav = chrome.webNavigation;
  const listening = !on || (nav?.onCommitted.hasListener(navigate) &&
    nav.onBeforeNavigate.hasListener(begin) && nav.onHistoryStateUpdated.hasListener(navigate));
  const fault =
    broken || !listening ||
    !valid ||
    !consistent ||
    !decide ||
    planned.length !== liveSets.length ||
    planned.some((id) => !liveSets.includes(id)) ||
    plan(data, defaults(data, lang), []).some(
      (id) => !declared.some((r) => r.id === id),
    );
  const active = !!(
    basic.length || extraBasic ||
    actual.length ||
    list.count ||
    (on &&
      decide &&
      data.sensitive.some((e) => !prefs.disabledScenes.includes(e.category)))
  );
  const { protection, warningTotal } = await local.get(["protection", "warningTotal"]);
  const record = countDay(
    protection,
    active && !fault && list.status !== "failedList",
  );
  if (record !== protection) await local.set({ protection: record });
  return {
    live,
    paused,
    on,
    count: actual.length,
    basic: basic.length + extraBasic,
    advanced: liveSets.filter((id) => id.startsWith("adv_")).length,
    active,
    days: record?.days || 0,
    warningTotal: warnings(warningTotal),
    experiment: on && experiment && prefs.advanced,
    level: level(on, prefs.advanced),
    rulesTotal: fault || list.count == null ? null :
      basic.length + extraBasic + liveSets.filter(id => id.startsWith("adv_")).length + actual.length + ("installed" in list ? list.installed : list.count),
    list: {
      ...list,
      configured,
      online: configured && onlineLists === true && prefs.useList,
      error: configured && onlineLists === true && prefs.useList && listError === true,
    },
    health: fault ? "fault" : !on && (accessLost || hadAccess) ? "accessNotice" :
      (prefs.useList && (["expiredList","invalidList","fallback","failedList"].includes(list.status) ||
        (onlineLists === true && listError))) ? "listNotice" : "",
    broken: fault,
    degraded: regional(data, prefs).length !== prefs.regions.length,
  };
}
function startChecks() {
  serial(snapshot).then(refresh).catch(() => {});
}
runtime.onStartup.addListener(startChecks);
ready.then(() => serial(snapshot)).catch(() => {});
runtime.onInstalled.addListener(startChecks);
async function handle(m, s) {
  if (s.id !== runtime.id || s.frameId > 0 || !s.url) throw Error();
  const url = s.url.split("#")[0],
    settings = url === page("settings");
  if (
    m.type === "state" &&
    ["settings", "popup", "welcome"].some((n) => url === page(n))
  ) {
    refresh();
    return snapshot();
  }
  if (settings && m.type === "ai" && typeof m.on==="boolean") {
    if (m.on && (!(await enabled()) || !(await read()).advanced || broken)) throw Error();
    if (m.on) await local.set({aiOptIn:true});
    else await local.remove("aiOptIn");
    experiment=m.on;
    await resetIndicators();
    for(const {id} of await tabs.query({active:true})) if(id!=null) refreshIndicator(id);
    return true;
  }
  if (settings && m.type === "basicChosen") {
    if (!(await enabled())) await local.remove(["hadAccess","accessLost"]);
    return true;
  }
  if (settings && m.type === "previewShield" && s.tab?.id != null) {
    const tab = s.tab.id;
    inTab(tab,async()=>{
      await clearBadge(tab);
      await pulse(tab,"BlueWall · Demo");
    });
    return true;
  }
  if (settings && m.type === "selfTest") {
    if (broken || !decide) throw Error();
    const on = await enabled();
    const nav = chrome.webNavigation;
    const listening = on && nav?.onCommitted.hasListener(navigate) &&
      nav.onHistoryStateUpdated.hasListener(navigate) && nav.onBeforeNavigate.hasListener(begin);
    const rows = reminders(decide, on, listening);
    const blocking = await checkBlocking(data, dnr);
    const p = await read(), list = await listState(p);
    const { onlineLists, listError } = await local.get(["onlineLists","listError"]);
    const listStatus = !p.useList || onlineLists !== true ? "demoOff" :
      listError || ["expiredList","invalidList","failedList"].includes(list.status) ? "demoFail" : "demoEnabled";
    const aiStatus = !(on && p.advanced && experiment) ? "demoOff" :
      (possibleRisk("https://verify-wallet-729143.net/",p,data,await pausedIds(),true) &&
      !possibleRisk("https://www.td.com/",p,data,await pausedIds(),true)) ? "demoPass" : "demoSkipped";
    return [{name:"demoRules", status:blocking}, ...rows,
      {name:"demoModel",status:aiStatus},{name:"demoList",status:listStatus}];
  }
  if (settings && m.type === "online" && configured && typeof m.on === "boolean") {
    const prefs = await read();
    if (!m.on) {
      cancelDownload();
      await local.set({ onlineLists: false });
    }
    if (prefs.useList !== m.on) await save({ ...prefs, useList: m.on });
    if (m.on) await local.set({ onlineLists: true });
    if (m.on) refresh();
    return true;
  }
  if (settings && m.type === "group") {
    const old = await pausedIds(),
      prefs = await read();
    if (
      JSON.stringify(m.before) !== JSON.stringify(old) ||
      JSON.stringify(m.previous) !== JSON.stringify(prefs)
    )
      throw Error();
    if (!groups.includes(m.id) || typeof m.pause !== "boolean") throw Error();
    await save(
      prefs,
      groups.filter((x) => (x === m.id ? m.pause : old.includes(x))),
    );
    return true;
  }
  if (
    m.type === "save" &&
    (settings || url === page("welcome") || url === page("warning"))
  ) {
    if (url === page("warning")) {
      const tab = s.tab?.id,
        c = await context(tab);
      if (!c?.ref || s.url !== warning(c.ref)) throw Error();
    }
    const old = await read();
    if (JSON.stringify(old) !== JSON.stringify(m.previous)) throw Error();
    if (
      !settings &&
      JSON.stringify({
        ...m.p,
        locale: old.locale,
      }) !== JSON.stringify(old)
    )
      throw Error();
    await save(m.p);
    if (!m.p.useList) cancelDownload();
    return true;
  }
  if (m.type === "clear" && settings) {
    await briefingUpdates.clear();
    await local.remove(["hadAccess","accessLost"]);
    await permissions.remove({ permissions: ["webNavigation"] });
    await revoke();
    await syncRules({ personalLists: { block: [] } });
    await reconcileGroups([], defaults(data, lang));
    cancelDownload();
    await local.remove(["paused", "prefs", "protection", "warningTotal", "hadAccess", "accessLost", "onlineLists", "listError"]);
    await listState(defaults(data, lang));
    await local.set({ installed: true });
    decide = compile(data, await read());
    broken = false;
    return true;
  }
  const tab = s.tab?.id;
  if (url !== page("warning") || !Number.isInteger(tab) || !(await enabled()))
    throw Error();
  const c = await context(tab);
  if (
    !c?.ref ||
    s.url !== warning(c.ref) ||
    !(await runtime.getContexts({ tabIds: [tab], documentIds: [s.documentId] }))
      .length
  )
    throw Error();
  if (m.type === "show") {
    const advanced = c.advanced ?? (await read()).advanced;
    const readyAt = c.readyAt ?? waitUntil(c.r.action, advanced, Date.now());
    await session.set({ [tab]: { ...c, shown: true, readyAt, advanced } });
    return { ...c.r, until: c.until, readyAt, advanced };
  }
  if (m.type === "displayed" && c.shown) {
    if (!c.counted) {
      const {warningTotal} = await local.get("warningTotal");
      await session.set({[tab]: {...c,counted:true}});
      await local.set({warningTotal:Math.min(Number.MAX_SAFE_INTEGER, warnings(warningTotal)+1)});
    }
    return true;
  }
  const e = data.sensitive.find((e) => e.id === c.r.id);
  if (m.type !== "continue" || !e || !c.shown || c.readyAt == null || Date.now() < c.readyAt || c.r.action !== "PAUSE") throw Error();
  await session.set({ [tab]: { pass: e.id, until: Date.now() + 30000 } });
  try {
    await tabs.update(tab, { url: entry(e) });
  } catch {
    await drop(tab);
    throw Error();
  }
  return true;
}
runtime.onMessage.addListener((m, s, reply) => {
  if (s.id === runtime.id && s.frameId === 0 && s.url === page("briefing")) {
    const action = m.type === "briefingState" ? briefingUpdates.state() :
      m.type === "briefingRefresh" ? briefingUpdates.refresh() :
      m.type === "briefingToggle" && typeof m.on === "boolean" ? briefingUpdates.toggle(m.on) : null;
    if (action) {
      action.then(reply, () => reply(null));
      return true;
    }
  }
  serial(() => handle(m, s)).then(reply, () => reply(null));
  return true;
});
