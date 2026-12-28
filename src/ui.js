import en from "./en.json" with { type: "json" };
import zh from "./zh.json" with { type: "json" };
import data from "./data.json" with { type: "json" };
import { defaults, migrate, host, suffix, rules, validate } from "./core.js";
const version=chrome.runtime.getManifest().version;
const main = document.querySelector("main"),
  page = location.pathname.slice(1, -5);
const lang = chrome.i18n.getUILanguage(),
  access = /** @type {chrome.permissions.Permissions} */ ({
    permissions: ["webNavigation"],
  });
let p,
  t,
  undo,
  notice = "",
  invalid = false;
async function send(type, fields = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...fields });
  if (!result) throw Error();
  return result;
}
function el(tag, text = "", parent = main, cls = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
}
const para = (s, parent = main) => el("p", s, parent);
function fail() {
  const alert = el("p", t?.error || en.error, main, "error");
  alert.setAttribute("role", "alert");
  alert.tabIndex = -1;
  alert.focus();
}
function button(label, fn, parent = main, cls = "") {
  const b = el("button", label, parent, cls);
  b.setAttribute("aria-label",label);
  b.onclick = async () => {
    try {
      await fn();
    } catch {
      fail();
    }
  };
  return b;
}
function link(label, url, parent = main) {
  const a = el("a", label, parent);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
function nav(...names) {
  const n = el("nav");
  for (const name of names) link(t[name], name + ".html", n);
}
function section(key, open = false, parent = main) {
  const d = el("details", "", parent);
  d.open = open;
  el("summary", t[key], d);
  return d;
}
function title(s) {
  document.title = s + " · SafeNOW";
  const h = el("h1", s);
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}
async function change(fn, remember = false) {
  const next = structuredClone(p);
  fn(next);
  validate(next, data);
  await send("save", { previous: p, p: next });
  undo = remember ? p : null;
  notice = page === "settings" ? "saved" : "";
  await render();
}
function controls(header) {
  button(
    p.largeText ? t.small : t.large,
    () => change((n) => (n.largeText = !p.largeText)),
    header,
  );
  const b = button(
    p.locale === "en" ? "简体中文" : "English",
    () => change((n) => (n.locale = p.locale === "en" ? "zh" : "en")),
    header,
  );
  b.lang = p.locale === "en" ? "zh-CN" : "en";
}

let finished = false;
function ask(message, extra = null) {
  return new Promise((resolve) => {
    const dialog = el("dialog");
    dialog.setAttribute("aria-labelledby", "question");
    el("p", message, dialog).id = "question";
    if (extra) extra(dialog);
    button(t.cancel, () => dialog.close(), dialog);
    button(t.yesSave, () => dialog.close("yes"), dialog);
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "yes");
    };
    dialog.showModal();
  });
}
const groups = [...new Set(data.structuralRules.map((x) => x.group))];
function state(s, parent) {
  const box = el("div", "", parent, "status");
  const count =
    data.structuralRules.filter((x) => s.live.includes(x.group)).length +
    (s.live.includes("curated") ? data.threats.length : 0);
  if (s.broken || invalid) {
    el("strong", t.fault, box, "error");
    if (page === "settings") para(t.error, box);
  }
  el("strong", t.base + " · " + count, box);
  el("span", t.count + " · " + s.count, box);
  if (!s.on || (!s.broken && !invalid)) el("span", s.on ? t.on : t.off, box);
  for (const id of groups)
    if (!s.live.includes(id))
      el("strong", t[id] + " · " + t.paused, box, "error");
  if (!count && !s.count) para(t.empty, box);
}
function permission(parent, on) {
  el("p",t.privacy,parent,"permission");
  button(
    on ? t.disable : t.enable,
    async () => {
      if (on) {
        if (!(await ask(t.disable + "?"))) return;
        await chrome.permissions.remove(access);
      } else {
        document.body.dataset.consent="pending"
        try{ await chrome.permissions.request(access) }
        finally{ document.body.dataset.consent="finished" }
      }
      finished = true;
      await render();
    },
    parent,
    "primary",
  );
}
function transfer(parent) {
  el("h2", t.transfer, parent);
  para(t.transferInfo, parent);
  button(
    t.exportFile,
    () => {
      const prefs = structuredClone(p);
      delete prefs.contacts;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(prefs)], { type: "application/json" }),
      );
      a.download = "SafeNOW-settings.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    parent,
  );
  const file = el("input", "", parent);
  file.type = "file";
  file.accept = ".json";
  file.hidden = true;
  button(t.importFile, () => file.click(), parent);
  file.onchange = async () => {
    try {
      const f = file.files[0];
      if (!f || f.size > 250000) throw Error();
      const raw = JSON.parse(await f.text());
      if (
        raw.schemaVersion !== 2 ||
        "contacts" in raw ||
        !Array.isArray(raw.disabledBrandIds) ||
        raw.disabledBrandIds.length > 1000
      )
        throw Error();
      const next = migrate({ ...raw, contacts: p.contacts }, data, lang);
      const lists = next.personalLists;
      const selected = new Set();
      const ok = await ask(t.importInfo, (d) => {
        para(next.locale + " · " + (next.largeText ? t.large : t.small), d);
        para(t.offNames + " · " + next.disabledBrandIds.join(", "), d);
        for (const key of ["watch", "block", "trust"]) {
          el("strong", t[key] + " · " + lists[key].length, d);
          for (const item of lists[key]) {
            if (key !== "trust")
              para(item.host ? item.name + " · " + item.host : item, d);
            else {
              const l = el("label", item, d),
                c = el("input", "", l);
              c.type = "checkbox";
              c.onchange = () =>
                c.checked ? selected.add(item) : selected.delete(item);
            }
          }
        }
      });
      if (ok) {
        lists.trust = [...selected];
        await change((n) => Object.assign(n, next));
      }
    } catch {
      fail();
    } finally {
      file.value = "";
    }
  };
}
function family(parent = main, edit = false) {
  if (!p.contacts.length && !edit) {
    para(t.calm, parent);
    return;
  }
  para(t.shared, parent);
  p.contacts.forEach((c, i) => {
    const row = el("div", "", parent);
    const b = button(
      c.name + " · " + t.reveal,
      () => {
        b.textContent = c.name + " · " + c.phone;
        b.className = "number";
        b.setAttribute("aria-label",b.textContent);
      },
      row,
    );
    if (edit) remove(row, (n) => n.contacts.splice(i, 1));
  });
  if (edit) add("family", parent);
}
function remove(row, fn) {
  button(
    t.remove,
    async () => {
      if (await ask(t.removeInfo + " " + row.firstChild.textContent))
        return change(fn, true);
    },
    row,
  );
}
function add(key, parent) {
  const family = key === "family";
  const items = family ? p.contacts : p.personalLists[key];
  const box = el(
    "div",
    items.length + " / " + (family ? 2 : 100),
    parent,
    "box",
  );
  if (items.length >= (family ? 2 : 100)) return;
  function field(label) {
    const l = el("label", t[label], box),
      input = el("input", "", l);
    input.autocomplete = "off";
    input.maxLength = label === "host" ? 2048 : 40;
    return input;
  }
  const name = family || key === "watch" ? field("name") : null;
  const input = field(family ? "phone" : "host");
  button(
    t.add,
    async () => {
      const h = family ? input.value.trim() : host(input.value.trim());
      const item = name
        ? { name: name.value.trim(), [family ? "phone" : "host"]: h }
        : h;
      const merge =
        key === "watch" &&
        items.some(
          (x) => x.name.toLowerCase() === name.value.trim().toLowerCase(),
        );
      const conflict =
        !family &&
        (key === "block"
          ? p.personalLists.trust.includes(h)
          : p.personalLists.block.includes(h));
      const fn = (n) => (family ? n.contacts : n.personalLists[key]).push(item);
      const next = structuredClone(p);
      fn(next);
      validate(next, data);
      if (
        await ask(
          [
            merge ? t.merge : t.confirm,
            t[key],
            name?.value.trim() || "",
            h,
            family ? t.shared : t.exact,
            conflict ? t.conflict : "",
          ].join("\n"),
        )
      )
        return change(fn, true);
    },
    box,
  );
}
function settings(s) {
  const general = section("general", true);
  state(s, general);
  permission(general, s.on);
  para(t.free, general);
  para(t.default, general);
  para(t.late, general);
  const protection = section("protection",location.hash==="#block");
  el("h2", t.groups, protection);
  for (const id of groups) {
    const live = s.live.includes(id);
    const row = el("div", "", protection, "row");
    el(
      "strong",
      t[id] +
        " · " +
        (live
          ? data.structuralRules.filter((x) => x.group === id).length
          : t.paused),
      row,
    );
    button(
      live ? t.pauseGroup : t.resume,
      async () => {
        if (live && !(await ask(t[id] + " · " + t.pauseInfo))) return;
        await send("group", { id, pause: live });
        notice = "saved";
        await render();
      },
      row,
      "group",
    );
  }
  const brands = section("brands", false, protection);
  para(t.scope, brands);
  for (const b of data.brands) {
    const row = el("label", "", brands),
      check = el("input", "", row);
    check.type = "checkbox";
    check.checked = !p.disabledBrandIds.includes(b.id);
    el("span", b.names[0], row);
    check.onchange = async () => {
      try {
        if (!check.checked && !(await ask(t.offBrand + " " + b.names[0]))) {
          check.checked = true;
          return;
        }
        await change((n) => {
          n.disabledBrandIds = data.brands
            .map((x) => x.id)
            .filter((id) =>
              id === b.id ? !check.checked : p.disabledBrandIds.includes(id),
            );
          n.allOff = n.disabledBrandIds.length === data.brands.length;
        }, true);
      } catch {
        check.checked = !check.checked;
        fail();
      }
    };
  }
  for (const k of ["watch", "block", "trust"]) {
    const d = section(k, location.hash==="#"+k, protection);
    para(t.exact, d);
    const items = p.personalLists[k];
    items.forEach((v, i) => {
      const h = v.host || v,
        row = el("div", (v.name ? v.name + " · " : "") + h, d, "row");
      if (k === "block")
        para("P–" + rules(items)[[...items].sort().indexOf(h)].id, row);
      remove(row, (n) => n.personalLists[k].splice(i, 1));
    });
    add(k, d);
  }
  family(section("family",location.hash==="#family"), true);
  const privacy = section("data");
  para(t.local, privacy);
  transfer(privacy);
  button(
    t.reset,
    async () => {
      if (await ask(t.resetInfo))
        return change((n) => Object.assign(n, defaults(data, lang)));
    },
    privacy,
  );
  button(
    t.clear,
    async () => {
      if ((await ask(t.clearInfo)) && (await ask(t.clear + "?"))) {
        await send("clear");
        location.reload();
      }
    },
    privacy,
  );
  const about = privacy;
  el("h2", t.about, about);
  para(
    t.rulesDate + " · " + data.release.rulesPublishedAt + " · " + t.source,
    about,
  );
  para("SafeNOW " + version + " · " + t.free, about);
  para(t.license,about)
  el("h2",t.able,about);para(t.intro,about);para(t.default,about)
  el("h2",t.cannot,about);para(t.limits,about);para(t.advice,about);para(t.late,about)
  el("h2",t.accessInfo,about);para(t.privacy,about);para(t.local,about)
  para(t.update,about)
  link(t.code,"https://github.com/bdsrca/AISafeNow",about)
  link(t.changes,"https://github.com/bdsrca/AISafeNow/blob/main/CHANGELOG.md",about)
  para(t.trouble, about);
  nav("help", "links");
}
async function warning() {
  let r;
  try {
    r = await send("show");
  } catch {}
  const pause = r?.action === "PAUSE";
  el("div","⚠",main,"warningSign").setAttribute("aria-label",t.warning);
  title(!r ? t.expired : pause ? t[r.reason] : t.warn);
  if (r)
    para(
      pause
        ? r.reason === "DEVICE_CODE"
          ? t.device
          : t.remote
        : r.reason === "DECEPTIVE_HOST"
          ? t.bait
          : t.lure,
    );
  const leave = button(
    t.leave,
    () => location.replace("exit.html"),
    main,
    "primary",
  );
  leave.focus({ preventScroll: true });
  if (!r) {
    nav("help");
    return;
  }
  setTimeout(() => location.reload(), Math.max(1, r.until - Date.now() + 50));
  const domain = suffix(r.host).domain;
  const box = el("div", t.actual, main, "box");
  const address = el("bdi", r.host.slice(0, -domain.length), box);
  address.dir = "ltr";
  el("strong", domain, address);
  leave.before(box);
  const brand = data.brands.find((b) => b.id === r.id);
  if (r.id === "government") {
    link(t.government + " · www.canada.ca", data.government.start);
    for (const id of data.government.members) {
      const b = data.brands.find((x) => x.id === id);
      link(b.names[0], b.officialStarts[0].url);
    }
  } else if (brand) {
    const start = brand.officialStarts[0].url;
    link(
      t.links + " · " + brand.names[0] + " · " + new URL(start).hostname,
      start,
    );
  } else if (!pause) {
    const b = p.personalLists.watch.find((x) => "user:" + x.host === r.id);
    if (b) para(t.watch + " · " + b.name + " · " + b.host);
    para(t.app);
  }
  if(p.contacts.length)family(section("shortContact"))
  else link(t.addFamily,"settings.html#family").className="contact"

  if (pause) {

    const proceed = () => send("continue");
    button(t.continue, () => {
      if (!p.largeText) return proceed();
      return ask(t.sure).then((ok) => (ok ? proceed() : undefined));
    });
  }
  if(pause)para(t.restart);nav("help");
  const d = section("diagnostic");
  para(t.copy, d);
  el(
    "code",
    "SN " +
      version +
      " · " +
      {
        REMOTE_SUPPORT: "R01",
        DEVICE_CODE: "D01",
        DECEPTIVE_HOST: "H01",
        LOOKALIKE_WITH_LURE: "H02",
      }[r.reason],
    d,
  );
}
async function render() {
  const previous = document.activeElement;
  const index = [...main.querySelectorAll("button,input,summary")].findIndex(
    (x) => x === previous,
  );
  const open = [...document.querySelectorAll("details")].map((d) => d.open);
  const scroll = scrollY;
  try {
    p = migrate((await chrome.storage.local.get("prefs")).prefs, data, lang);
  } catch {
    invalid = true;
    p = defaults(data, lang);
  }
  t = p.locale === "zh" ? zh : en;
  document.documentElement.lang = p.locale === "zh" ? "zh-CN" : "en";
  document.body.className = (p.largeText ? "large " : "") + page;
  main.replaceChildren();
  const header = el("header");
  const logo = el("img", "", header);
  logo.src = "mark.svg";
  logo.alt = "";
  el("strong", "SafeNOW", header);
  if (["welcome", "settings","warning"].includes(page)) controls(header);
  if (page === "warning") return warning();
  if(page!=="popup")title(t[page]);
  if (notice) {
    el("p", t[notice]).setAttribute("role", "status");
    notice = "";
  }
  if (undo)
    button(
      t.undo,
      async () => {
        if (await ask(t.undo + "?"))
          return change((n) => Object.assign(n, undo));
      },
      main,
      "undo",
    );
  if (["welcome", "popup", "settings"].includes(page)) {
    const s=await send("state").catch(()=>null)
    if(!Array.isArray(s?.live)){title(t.fault);link(t.repair,"settings.html").className="primary";return}
    const broken=s.broken||invalid
    const active=data.structuralRules.filter(r=>s.live.includes(r.group)).length
    const basic=!active?t.inactive:active<data.structuralRules.length?t.partial:t.basicOn

    if (page === "settings") settings(s);
    if (page === "welcome") {
      const hero=el("section","",main,"hero")
      hero.append(main.querySelector("h1"))
      const art=el("img","",hero,"art");art.alt="";art.src="family.png"
      el("p",t.intro,hero,"lead")
      if(broken){para(t.fault,hero);link(t.repair,"settings.html",hero).className="primary"}
      else if(!s.on&&!finished){
        permission(hero,false)
        button(t.basic,()=>{finished=true;return render()},hero,"later")
      }else{el("strong",s.on?t.on:t.off,hero);para(t.done,hero)}
      para(t.basicNote,hero)
      const bar=el("nav","",main,"bar")
      link(broken?t.fault:basic,"settings.html",bar).className="basic"
      link(t.links,"links.html",bar).className="official"
      link(t.help,"help.html",bar).className="emergency"
      if(!active&&!s.count)para(t.empty)
      el("footer","SafeNOW "+version+" · "+t.free)
      para(t.late)
    }
    if(page==="popup"){
      const gear=link(t.settings,"settings.html",header);gear.className="gear"
      const badge=el("img","",main,"badge");badge.alt="";badge.src=broken||!active?"mark.svg":"shield.svg"
      title(broken?t.fault:s.on?t.on:!active&&!s.count?t.empty:t.off)
      const box=el("div","",main,"status")
      el("strong",t.base+" · "+active,box)
      el("span",basic,box)
      if(active<data.structuralRules.length)para(groups.filter(id=>!s.live.includes(id)).map(id=>t[id]).join(", ")+" · "+t.paused,box)
      link(t.count+" · "+s.count,"settings.html#block",box)
      const n=el("nav")
      link(t.links,"links.html",n)
      link(p.contacts.length?t.shortContact:t.addFamily,"settings.html#family",n)
      if(broken)link(t.repair,"settings.html").className="primary"
      else if(s.on)link(t.help,"help.html").className="primary"
      else permission(main,false)
      main.append(n)
      if(!s.on||broken)link(t.help,"help.html")
      const d=section("problem");para(t.trouble,d);link(t.settings,"settings.html",d)
      el("footer",t.localOnly+" · SafeNOW "+version)
    }
  }
  if (page === "exit") {
    para(t.after);
    link(t.steps, "help.html").className = "primary";
    nav("links");
  }
  if (page === "links") {
    for (const group of ["bank", "gov", "account", "life"]) {
      const d = section(group, group === "bank");
      for (const b of data.brands.filter((b) => b.group === group)) {
        const url = b.officialStarts[0].url;
        link(b.names[0] + " · " + new URL(url).hostname, url, d);
      }
    }
    if (p.personalLists.watch.length) el("h2", t.watch);
    for (const b of p.personalLists.watch)
      link(b.name + " · " + b.host, "https://" + b.host + "/");
  }
  if (page === "help") {
    el("strong", t.stop);
    para(t.notice);
    for (const i of [3, 4, 1, 2, 0, 5]) {
      const list = el("ol", "", section("h" + i));
      for (const step of t["a" + i].split(" / ")) el("li", step, list);
    }
    family();
    link(t.report, data.report);
    nav("links");
  }
  if(page==="settings"&&!open.length&&["#family","#block"].includes(location.hash)){
    const row=main.querySelectorAll("summary")[location.hash==="#family"?6:4]
    row?.focus()
  }
  if (open.length) {
    document.querySelectorAll("details").forEach((d, i) => (d.open = open[i]));
    scrollTo(0, scroll);
    if (previous?.matches("input[type=checkbox]")) {
      const matching = [...main.querySelectorAll("input[type=checkbox]")].find(
        (c) =>
          c.parentElement.textContent === previous.parentElement.textContent,
      );
      if (matching instanceof HTMLElement)
        matching.focus({ preventScroll: true });
    } else if (index >= 0 && previous?.closest("details")) {
      const section = previous
        .closest("details")
        .querySelector("summary").textContent;
      [...main.querySelectorAll("summary")]
        .find((x) => x.textContent === section)
        ?.focus({ preventScroll: true });
    }
  }
}
render().catch(fail);

function refreshAccess() {
  if (page === "warning") location.reload();
  if (["welcome", "popup", "settings"].includes(page)) {
    finished = true;
    render().catch(fail);
  }
}
chrome.permissions.onRemoved.addListener(refreshAccess);
chrome.permissions.onAdded.addListener(refreshAccess);
