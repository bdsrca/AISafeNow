import en from "./en.json" with { type: "json" };
import zh from "./zh.json" with { type: "json" };
import data from "./data.json" with { type: "json" };
import { defaults, migrate, host, suffix, rules, validate } from "./core.js";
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
  para(t.privacy, parent);
  button(
    on ? t.disable : t.enable,
    async () => {
      if (on) {
        if (!(await ask(t.disable + "?"))) return;
        await chrome.permissions.remove(access);
      } else await chrome.permissions.request(access);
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
  const protection = section("protection");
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
    const d = section(k, false, protection);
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
  family(section("family"), true);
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
  para("SafeNOW " + data.version + " · " + t.free, about);
  para(t.trouble, about);
  nav("help", "links");
}
async function warning() {
  let r;
  try {
    r = await send("show");
  } catch {}
  const pause = r?.action === "PAUSE";
  el("strong", "⚠ " + t.warning, main, "risk");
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
  family(section("contact"));
  nav("help");
  if (pause) {
    para(t.restart);
    const proceed = () => send("continue");
    button(t.continue, () => {
      if (!p.largeText) return proceed();
      return ask(t.sure).then((ok) => (ok ? proceed() : undefined));
    });
  }
  const d = section("diagnostic");
  para(t.copy, d);
  el(
    "code",
    "SN " +
      data.version +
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
  logo.src = "48.png";
  logo.alt = "";
  el("strong", "SafeNOW", header);
  if (["welcome", "settings"].includes(page)) controls(header);
  if (page === "warning") return warning();
  title(t[page]);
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
    const s = await send("state");
    if (!Array.isArray(s.live)) throw Error();
    if (page === "settings") settings(s);
    if (page === "welcome") {
      const art = el("img", "", main, "art");
      art.src = "shield.svg";
      art.alt = "";
      para(t.intro);
      para(t.free);
      state(s, main);
      para(t.default);
      if (!s.on && !finished && !s.broken && !invalid) {
        permission(main, false);
        button(t.basic, () => {
          finished = true;
          return render();
        });
      } else para(t.done);
      nav("help", "links", "settings");
      para(t.late);
    }
    if (page === "popup") {
      state(s, main);
      para(t.free);
      if (s.broken || invalid)
        link(t.repair, "settings.html").className = "primary";
      else if (s.on) link(t.help, "help.html").className = "primary";
      else permission(main, false);
      nav(...(s.on && !s.broken ? [] : ["help"]), "links", "settings");
      const d = section("problem");
      para(t.trouble, d);
      link(t.settings, "settings.html", d);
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
