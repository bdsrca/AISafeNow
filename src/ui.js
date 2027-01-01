import fr from "./fr.json" with { type: "json" };
import es from "./es.json" with { type: "json" };
import { scope, regional, available } from "./region.js";
import en from "./en.json" with { type: "json" };
import zh from "./zh.json" with { type: "json" };
import { previewLink } from "./link-preview.js";
import { briefing } from "./briefing.js";
import data from "./data.json" with { type: "json" };
import { defaults, migrate, host, suffix, validate, entry } from "./core.js";
const version = chrome.runtime.getManifest().version;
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
  let result;
  const write = ["save", "restore", "restoreGroups", "group", "clear"].includes(
    type,
  );
  if (write) saving = true;
  try {
    result = await chrome.runtime.sendMessage({ type, ...fields });
  } finally {
    if (write) saving = false;
  }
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
  b.setAttribute("aria-label", label);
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
  document.title = s + " · BlueWall";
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
function permission(parent, on) {
  const act = async () => {
    if (on) {
      if (!(await ask(t.disable + "?"))) return;
      await chrome.permissions.remove(access);
    } else {
      document.body.dataset.consent = "pending";
      try {
        await chrome.permissions.request(access);
      } finally {
        document.body.dataset.consent = "finished";
      }
    }
    finished = true;
    await render();
  };
  el("p", t.privacy, parent, "permission");
  button(on ? t.disable : t.recommend, act, parent, "primary");
}
function chooseLevel(s) {
  const dialog = el("dialog", "", main, "levelDialog");
  dialog.setAttribute("aria-label", t.chooseLevel);
  el("h2", t.chooseLevel, dialog);
  for (const id of ["Basic","Recommended","Advanced"]) {
    const key = "level" + id;
    const selected = s.level === key && (id !== "Basic" || !p.advanced);
    const b = button("", async () => {
      dialog.close();
      if (selected) return;
      const extra = id === "Advanced";
      if (extra && !s.live.length) {
        para(t.noGroup);
        return;
      }
      if (id === "Basic") {
        if (!(await ask(t.disable + "?"))) return;
        if (s.on) await chrome.permissions.remove(access);
        await send('basicChosen');
      } else if (!s.on) {
        document.body.dataset.consent = "pending";
        try {
          if (!(await chrome.permissions.request(access))) return;
        } finally {
          document.body.dataset.consent = "finished";
          await render();
        }
      }
      if (p.advanced !== extra) await change(n => (n.advanced = extra));
      else await render();
    }, dialog, "levelOption");
    b.dataset.level = id;
    b.setAttribute("aria-pressed", String(selected));
    b.removeAttribute("aria-label");
    el("strong", (selected ? "✓ " : "") + t[key], b);
    el("span", t["desc"+id], b);
  }
  para(t.privacy, dialog);
  button(t.cancel, () => dialog.close(), dialog, "levelCancel");
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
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
      a.download = "BlueWall-settings.json";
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
        ![2, 3].includes(raw.schemaVersion) ||
        "contacts" in raw ||
        !Array.isArray(raw.disabledBrandIds) ||
        raw.disabledBrandIds.length > 1000
      )
        throw Error();
      const next = migrate({ ...raw, contacts: p.contacts }, data, lang);
      next.useList = p.useList;
      next.disabledScenes = p.disabledScenes;
      next.regions = p.regions;
      next.advanced = p.advanced;
      const lists = next.personalLists;
      const selected = new Set();
      const ok = await ask(t.importInfo, (d) => {
        para(languages[next.locale], d);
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
        b.setAttribute("aria-label", b.textContent);
      },
      row,
    );
    if (edit) {
      button(
        t.edit,
        async () => {
          editing = i;
          await render();
          main.querySelector(".box")?.querySelector("input")?.focus();
        },
        row,
      );
      remove(row, (n) => n.contacts.splice(i, 1));
    }
  });
  if (edit) add("family", parent);
}
function remove(row, fn) {
  button(
    t.remove,
    async () => {
      if (await ask(t.removeInfo + " " + row.firstChild.textContent)) {
        editing = -1;
        return change(fn, true);
      }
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
  const edit = editing;
  if (edit < 0 && items.length >= (family ? 2 : 100)) return;
  function field(label) {
    const l = el("label", t[label], box),
      input = el("input", "", l);
    input.autocomplete = "off";
    input.maxLength = label === "host" ? 2048 : 40;
    return input;
  }
  const name = family || key === "watch" ? field("name") : null;
  const input = field(family ? "phone" : "host");
  if (edit >= 0 && items[edit]) {
    input.value = items[edit].phone || items[edit].host || items[edit];
    if (name) name.value = items[edit].name;
    button(
      t.cancel,
      () => {
        editing = -1;
        return render();
      },
      box,
    );
  }
  button(
    edit >= 0 ? t.apply : t.add,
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
      const fn = (n) => {
        const arr = family ? n.contacts : n.personalLists[key];
        if (edit >= 0) arr[edit] = item;
        else arr.push(item);
      };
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
      ) {
        editing = -1;
        return change(fn, true);
      }
    },
    box,
  );
}
let lastSection = "",
  editing = -1;
const languages = {
  en: "English",
  zh: "简体中文",
  fr: "Français",
  es: "Español",
};
function picker(parent, label, choices, current, save, cls) {
  const row = el("label", label, parent, "pick");
  const field = el("select", "", row, cls);
  field.setAttribute("aria-label", label);
  for (const [id, name] of Object.entries(choices)) {
    const option = el("option", name, field);
    option.value = id;
  }
  field.value = current;
  field.onchange = async () => {
    const next = field.value;
    field.value = current;
    try {
      await save(next);
      field.ownerDocument
        .querySelector("select." + cls)
        ?.scrollIntoView({ block: "nearest" });
      const active = main.querySelector("select." + cls);
      if (active instanceof HTMLElement) active.focus({ preventScroll: true });
    } catch {
      fail();
    }
  };
  return field;
}
function language(parent) {
  picker(
    parent,
    t.language,
    languages,
    p.locale,
    (value) => change((n) => (n.locale = value)),
    "language",
  );
}
function panel(parent, label = "") {
  if (label) el("h2", label, parent);
  return el("div", "", parent, "card");
}
function toggle(parent, label, on, fn, note = "") {
  const b = button("", fn, parent, "choice");
  b.setAttribute("role", "switch");
  b.setAttribute("aria-checked", String(on));
  b.setAttribute("aria-label", label);
  const text = el("span", label, b);
  if (note) el("small", note, text);
  el("span", on ? t.yes : t.no, b, "yn");
  el("span", "", b, "switch");
  return b;
}
function days(parent, s) {
  const line = el("div", "", parent, "days");
  if (s.broken || invalid) {
    line.textContent = t.fault;
    return;
  }
  if (!s.active) line.before(el("strong", t.stopped, parent));
  const parts = (!s.active ? t.total : s.days === 1 ? t.day : t.days).split(
    "#",
  );
  line.append(parts[0]);
  el("em", String(s.days), line);
  line.append(parts[1] || "");
}
const parents = {
  groups: "advanced",
  advanced: "home",
  block: "advanced",
  trust: "advanced",
  family: "advanced",
  about: "home",
  demoRun: "home",
  clear: "about",
};
const offsets = {};
let returning = "";
let shieldPlayed = false;
function settings(s) {
  const key = Object.hasOwn(parents, location.hash.slice(1))
    ? location.hash.slice(1)
    : "home";
  const changed = key !== lastSection;
  if (changed) editing = -1;
  lastSection = key;
  const detail = el("section", "", main, "detail");
  detail.dataset.view = key;
  const remote = s.on && !p.disabledScenes.includes("REMOTE_SUPPORT");
  function route(parent, id, value = "") {
    const b = button(
      "",
      () => {
        offsets[key] = scrollY;
        history.pushState({ from: key }, "", "#" + id);
        return render();
      },
      parent,
      "menuItem",
    );
    b.dataset.route = id;
    b.setAttribute("aria-label", t[id] + (value ? " · " + value : ""));
    const icon = el("span", "", b, "symbol");
    const paths = {
      demoRun: "M12 3L3 7v5q0 6 9 10 9-4 9-10V7Z M8 12l3 3 5-6",
      groups: "M12 3L3 7v5q0 6 9 10 9-4 9-10V7Z M8 12l3 3 5-6",
      advanced: "M3 6h18M3 12h18M3 18h18M7 4v4m9 2v4m-7 2v4",
      block: "M5 5l14 14M12 2a10 10 0 1 0 .01 0",
      trust: "M5 12l5 5L20 6",
      family: "M4 21q0-8 8-8t8 8M12 3a4 4 0 1 0 .01 0",
      about: "M12 2a10 10 0 1 0 .01 0M12 11v6M12 7v.5",
      clear: "M4 7h16M9 4h6M6 7l1 14h10l1-14",
    };
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    path.setAttribute("d", paths[id]);
    svg.append(path);
    icon.append(svg);
    el("span", t[id], b);
    if (value) el("span", String(value), b, "val");
    el("span", "›", b, "chevron");
  }
  if (key !== "home") {
    button(
      "‹ " + t.back,
      () => {
        if (history.state?.from === parents[key]) history.back();
        else location.replace("#" + parents[key]);
      },
      detail,
      "back",
    );
  }
  const regionName = (ids) => ids.map((id) => t[id] || id).join(" + ");
  if (key === "home") {
    const top = el("div", "", detail, "card summary");
    top.setAttribute("role", "status");
    days(top, s);
    if (s.health && !s.broken) para(t[s.health], top);
    el(
      "small",
      [
        s.degraded
          ? t.degraded
          : s.live.length === 4
            ? t.basicOn
            : s.live.length
              ? t.partial
              : t.inactive,
        regionName(regional(data, p)),
        s.advanced ? t.strict : "",
      ]
        .filter(Boolean)
        .join(" · "),
      top,
    );
    if (
      ["failedList", "invalidList", "expiredList", "fallback"].includes(
        s.list.status,
      )
    )
      para(t[s.list.status], top);
    const protection = panel(detail, t.protection);
    const levels = button("", () => chooseLevel(s), protection, "access menuItem");
    levels.setAttribute("aria-label", t.level + " · " + t[s.level]);
    levels.dataset.current = s.level;
    el("span", t.level, levels);
    el("span", t[s.level], levels, "val");
    el("span", "›", levels, "chevron");
    const availableRegions = available(data);
    const options = availableRegions.map((id) => [id]);
    if (availableRegions.length === 2) options.unshift(availableRegions);
    const select = picker(
      protection,
      t.region,
      Object.fromEntries(
        options.map((ids) => [ids.join(","), regionName(ids)]),
      ),
      regional(data, p).join(","),
      (value) => change((n) => (n.regions = value.split(","))),
      "region",
    );
    select.disabled =
      options.length === 0 || (options.length === 1 && !!select.value);
    const updates = panel(detail, t.updates);
    if (s.list.configured) {
      toggle(updates, t.auto, s.list.online, async () => {
        if (!s.list.online && !(await ask(t.consent))) return;
        await send("online", { on: !s.list.online });
        await render();
      }).classList.add("auto");
      if (s.list.error) para(t.updateError, updates);
    } else {
      toggle(updates, t.bundled, p.useList, async () => {
        if (!p.useList || (await ask(t.pauseUpdates)))
          await change((n) => (n.useList = !n.useList));
      }).classList.add("auto");
    }
    const stamp = el("div", "", updates, "pick");
    el("span", t.last, stamp);
    el(
      "span",
      s.list.checked
        ? new Date(s.list.checked).toLocaleString(p.locale)
        : t.never,
      stamp,
      "val",
    );
    const tools = panel(detail);
    const shortcuts = el("nav", "", tools, "toolShortcuts");
    for (const name of ["linkcheck", "briefing"]) link(t[name], name + ".html", shortcuts);
    route(tools, "demoRun");
    route(tools, "advanced");
    route(el("footer", "", detail), "about");
  }
  if (key === "groups") {
    const card = panel(detail);
    for (const id of groups) {
      const on = s.live.includes(id);
      toggle(card, t[id], on, async () => {
        if (!on || (await ask(t.pauseInfo))) {
          await send("group", { before: s.paused, previous: p, id, pause: on });
          notice = "saved";
          await render();
        }
      }).classList.add("group");
    }
    para(t.default, detail);
    para(t.newGroup, detail);
  }
  if (key === "advanced") {
    const card = panel(detail);
    toggle(
      card,
      t.strict,
      !!s.advanced,
      async () => {
        if (!s.advanced && !s.live.length) {
          para(t.noGroup, detail);
          return;
        }
        if (s.advanced || (await ask(t.strictInfo)))
          await change((n) => (n.advanced = !s.advanced));
      },
      t.strictInfo,
    ).classList.add("strict");
    const modelSwitch = toggle(card,t.aiLabel,!!s.experiment,async()=>{
      if (!s.experiment && !(await ask(t.aiWarning))) return;
      await send("ai",{on:!s.experiment});
      await render();
    }, s.level==="levelAdvanced" ? t.aiHint : t.aiRequires);
    modelSwitch.classList.add("aiToggle");
    modelSwitch.disabled = s.level!=="levelAdvanced" || s.broken;
    route(card, "groups", s.live.length + " / 4");
    toggle(card, t.remoteHelp, remote, async () => {
      if (!s.on) {
        if (!(await ask(t.both + " " + t.privacy))) return;
        if (!(await chrome.permissions.request(access))) return;
      }
      if (remote && !(await ask(t.turnOff))) return;
      await change(
        (n) => (n.disabledScenes = remote ? ["REMOTE_SUPPORT"] : []),
      );
    }).classList.add("remoteSwitch");
    for (const id of ["block", "trust", "family"])
      route(
        card,
        id,
        String(
          id === "family" ? p.contacts.length : p.personalLists[id].length,
        ),
      );
  }
  if (["block", "trust"].includes(key)) {
    para(t.exact, detail);
    const card = panel(detail);
    p.personalLists[key].forEach((x, i) => {
      const row = el("div", "", card, "entry");
      el("bdi", x, row);
      button(
        t.edit,
        async () => {
          editing = i;
          await render();
          main.querySelector(".box")?.querySelector("input")?.focus();
        },
        row,
      );
      remove(row, (n) => n.personalLists[key].splice(i, 1));
    });
    add(key, detail);
  }
  if (key === "family") family(panel(detail), true);
  if (key === "clear") {
    para(t.clearInfo, detail);
    button(
      t.clear,
      async () => {
        if ((await ask(t.clearInfo)) && (await ask(t.clear + "?"))) {
          await send("clear");
          location.replace("settings.html");
        }
      },
      detail,
      "danger",
    );
  }
  if (key === "demoRun") {
    const about = panel(detail);
    const test = button(t.demoRun, async () => {
      test.disabled = true;
      result.textContent = t.checking;
      try {
        const rows = await send("selfTest");
        result.replaceChildren();
        for (const {name,status} of rows) {
          const row = el("div", "", result, "checkRow");
          row.dataset.status = status;
          el("span", t[name], row);
          el("strong", t[status], row);
        }
        if (rows.some(r=>r.status === "demoOff" || r.status === "demoSkipped"))
          para(t.demoHint, result);
        para(t.demoNote, result);
      } catch {
        result.textContent = t.demoFail;
      } finally {
        test.disabled = false;
      }
    }, about, "selfTest");
    const result = el("div", "", about, "selfResults");
    result.setAttribute("role", "status");
    result.setAttribute("aria-live", "polite");
    button(t.demoPulse, async () => {
      try { await send("previewShield"); } catch { result.textContent = t.demoFail; }
    }, about, "pulsePreview");
    test.click();
  }
  if (key === "about") {
    const about = panel(detail);
    para("BlueWall " + version + " · " + t.free, about);
    for (const text of [
      t.license,
      t.default,
      t.privacy,
      t.local,
      t.dayNote,
      t.countNote,
      t.limits,
      t.late,
      t.update,
      t[s.list.status],
      t.rulesDate + " · " + data.release.rulesPublishedAt,
      t.source,
    ])
      para(text, about);
    transfer(about);
    for (const [label, path] of [
      [t.code, ""],
      [t.changes, "/blob/main/CHANGELOG.md"],
      [t.correction, "/blob/main/SECURITY.md"],
    ])
      link(label, "https://github.com/bdsrca/AISafeNow" + path, about);
    route(panel(detail), "clear");
  }
  if (changed) {
    const back =
      Object.hasOwn(parents, returning) && parents[returning] === key;
    const target = back
      ? detail.querySelector('[data-route="' + returning + '"]')
      : main.querySelector("h1");
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    scrollTo(0, back ? offsets[key] || 0 : 0);
    returning = key;
  }
}
function brandLabel(brand) {
  return t["label_" + brand.id] || brand.names[0];
}
async function warning(attempt) {
  let r;
  try {
    r = await send("show");
  } catch {}
  if (attempt !== renderId) return;
  const pause = r?.action === "PAUSE";
  el("div", "⚠", main, "warningSign").setAttribute("aria-label", t.warning);
  const scene = ["PARCEL", "TAX", "TRANSFER", "UNSAFE_INSTALL", "VERIFY_ADDRESS", "PAYMENT_RISK"].includes(r?.reason);
  title(!r ? t.expired : pause || scene ? t[r.reason] : t.warn);
  if (r)
    para(
      scene
        ? t[r.reason + "_HELP"]
        : pause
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
  const sceneInfo = data.sensitive.find((item) => item.id === r.id);
  const microsoft = data.brands.find((b) => b.id === "microsoft");
  const official = (label, url) => {
    const a = link(t.officialOpen + " · " + label + " · " + new URL(url).hostname, url);
    a.target = "_self";
    a.className = "officialAction";
  };
  if (r.id === "government") {
    official(t.government, data.government.start);
    for (const id of data.government.members) {
      const b = data.brands.find((x) => x.id === id);
      official(brandLabel(b), b.officialStarts[0].url);
    }
  } else if (brand) {
    official(brandLabel(brand), brand.officialStarts[0].url);
  } else if (pause && sceneInfo?.category === "DEVICE_CODE" && microsoft) {
    official(brandLabel(microsoft), microsoft.officialStarts[0].url);
  } else if (pause && sceneInfo?.category === "REMOTE_SUPPORT") {
    official(t.REMOTE_SUPPORT, new URL(entry(sceneInfo)).origin + "/");
  } else if (!pause) {
    const b = p.personalLists.watch.find((x) => "user:" + x.host === r.id);
    if (b) para(t.watch + " · " + b.name + " · " + b.host);
    para(t.app);
    link(t.officialDirectory, "links.html");
  }
  if (r.advanced) para(t.callFirst).className = "callFirst";
  if (p.contacts.length) family(section("shortContact", !!r.advanced));
  else link(t.addFamily, "settings.html#family").className = "contact";

  if (pause) {
    const proceed = button(t.continue, () => send("continue"));
    function update() {
      if (!proceed.isConnected) return;
      const left = Math.ceil((r.readyAt - Date.now()) / 1000);
      proceed.disabled = left > 0;
      proceed.textContent = t.continue + (left > 0 ? " · " + left + " s" : "");
      if (left > 0) setTimeout(update, 250);
    }
    update();
  }
  // Only count a rendered, visible warning. The worker deduplicates reloads.
  function visible() {
    if (attempt !== renderId) {
      document.removeEventListener("visibilitychange", visible);
      return;
    }
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", visible);
    requestAnimationFrame(() => {
      if (attempt === renderId && document.visibilityState === "visible" && leave.isConnected)
        send("displayed").catch(() => {});
    });
  }
  document.addEventListener("visibilitychange", visible);
  visible();
  if (pause) para(t.restart);
  nav("help");
  const d = section("diagnostic");
  para(t.copy, d);
  el(
    "code",
    "SN " +
      version +
      " · " +
      {
        PARCEL: "P01",
        TAX: "T01",
        TRANSFER: "M01",
        UNSAFE_INSTALL: "A01",
        VERIFY_ADDRESS: "H03",
        PAYMENT_RISK: "P02",
        REMOTE_SUPPORT: "R01",
        DEVICE_CODE: "D01",
        DECEPTIVE_HOST: "H01",
        LOOKALIKE_WITH_LURE: "H02",
      }[r.reason],
    d,
  );
}
let renderId = 0;
async function render() {
  const attempt = ++renderId;
  const previous = document.activeElement;
  const index = [...main.querySelectorAll("button,input,summary")].findIndex(
    (x) => x === previous,
  );
  const open = [...document.querySelectorAll("details")].map((d) => d.open);
  const scroll = scrollY;
  try {
    const saved = await chrome.storage.local.get("prefs");
    if (renderId !== attempt) return;
    invalid = false;
    p = migrate(saved.prefs, data, lang);
  } catch {
    invalid = true;
    p = defaults(data, lang);
  }
  t = { en, zh, fr, es }[p.locale] || en;
  document.documentElement.lang = p.locale === "zh" ? "zh-CN" : p.locale;
  document.body.className = page;
  main.replaceChildren();
  const header = el("header");
  const logo = el("img", "", header);
  logo.src = "128.png";
  logo.alt = "";
  const brand = el("strong", "Blue", header);
  el("span", "Wall", brand, "wall");
  if (["welcome", "warning", "settings"].includes(page)) language(header);
  if (page === "warning") return warning(attempt);
  if (page !== "popup")
    title(
      t[
        page === "settings" && Object.hasOwn(parents, location.hash.slice(1))
          ? location.hash.slice(1)
          : page
      ],
    );
  if (
    page === "settings" &&
    lastSection !== (location.hash.slice(1) || "home")
  ) {
    notice = "";
    undo = null;
  }
  if (notice) {
    const toast = el("p", t[notice]);
    toast.setAttribute("role", "status");
    setTimeout(() => toast.remove(), 1800);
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
    const loading = page === "settings" ? para(t.checking) : null;
    const s = await send("state").catch(() => null);
    if (attempt !== renderId) return;
    loading?.remove();
    if (!Array.isArray(s?.live)) {
      title(t.fault);
      link(t.repair, "settings.html").className = "primary";
      return;
    }
    const broken = s.broken || invalid;
    const active = s.basic;
    const basic = !active
      ? t.inactive
      : s.live.length < groups.length
        ? t.partial
        : t.basicOn;

    if (page === "settings") {
      const prior = lastSection;
      settings(s);
      if (prior === lastSection) {
        scrollTo(0, scroll);
        if (previous instanceof HTMLElement) {
          const label = previous.getAttribute("aria-label");
          const match = [...main.querySelectorAll("button,input")].find(
            (b) => label && b.getAttribute("aria-label") === label,
          );
          if (match instanceof HTMLElement)
            match.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (page === "welcome") {
      const hero = el("section", "", main, "hero");
      hero.append(main.querySelector("h1"));
      const art = el("img", "", hero, "art");
      art.alt = "";
      art.src = "family.png";
      el("p", t.intro, hero, "lead");
      if (broken) {
        para(t.fault, hero);
        link(t.repair, "settings.html", hero).className = "primary";
      } else if (!s.on && !finished) {
        permission(hero, false);
        button(
          t.basic,
          () => {
            finished = true;
            return render();
          },
          hero,
          "later",
        );
      } else {
        el("strong", s.on ? t.on : t.off, hero);
        para(t.done, hero);
      }
      para(t.basicNote, hero);
      if (s.list.online) para(t.defaultUpdates, hero);
      const bar = el("nav", "", main, "bar");
      const basicReady =
        !broken && !s.degraded && active && s.live.length === groups.length;
      link(
        broken ? t.fault : s.degraded ? t.degraded : basic,
        "settings.html",
        bar,
      ).className = basicReady ? "basic basicOn" : "basic";
      link(t.website, "https://getbluewall.github.io/", bar).className =
        "official";
      link(t.help, "help.html", bar).className = "emergency";
      if (!active && !s.count) para(t.empty);
      el("footer", "BlueWall " + version + " · " + t.free);
      para(t.late);
    }
    if (page === "popup") {
      link(t.settings, "settings.html", header);
      const art = el("div", "", main, "shieldArt");
      art.setAttribute("aria-hidden","true");
      const shield = el("img", "", art);
      shield.src = "128.png";
      shield.alt = "";
      if (!shieldPlayed) art.classList.add("reveal");
      shieldPlayed = true;
      title(
        broken ? t.fault : s.on ? t.on : !active && !s.count && !s.list.count ? t.empty : t.off,
      );
      const box = el("div", "", main, "status");
      if (!broken) days(main, s);
      main.append(box);
      el("strong", t.level, box);
      el("span", t[s.level], box, "levelValue");
      const rules = el("div", "", box, "metric");
      el("span", t.rulesTotal, rules);
      el("span", broken ? "—" : String(s.rulesTotal ?? "—"), rules, "value");
      const totals = el("div", "", box, "metric totals");
      el("span", t.warningTotal, totals);
      el("span", String(s.warningTotal), totals, "value");
      if (s.health && !broken) link(t[s.health], "settings.html", box).className = "health";
      if (s.degraded) para(t.degraded, box);
      if (!broken && s.live.length < groups.length) para(basic, box);
      if (s.live.length < groups.length)
        para(
          groups
            .filter((id) => !s.live.includes(id))
            .map((id) => t[id])
            .join(", ") +
            " · " +
            t.paused,
          box,
        );
      const { status, count } = s.list;
      const summary =
        status === "unavailable"
          ? t.noBlocklist
          : status === "active"
            ? count || t.noSites
            : status === "fallback"
              ? t.fallback + " · " + count
              : t[status];
      const row = link("", "settings.html", box);
      row.className = "metric";
      el("span", t.blocklist, row);
      el("span", String(summary), row, "value");
      if (s.list.error) el("small", t.updateError, row);
      else if (!p.useList || (s.list.configured && !s.list.online && count))
        el("small", t.listPaused, row);
      else if (s.list.online && status === "active" && count)
        el("small", t.auto, row);

      if (broken) link(t.repair, "settings.html").className = "primary";
      else if (s.on) link(t.help, "help.html").className = "primary";
      else link(t.enable, "settings.html").className = "primary";
      if (!s.on || broken) link(t.help, "help.html");
      const tools = el("nav", "", main, "toolShortcuts");
      for (const name of ["linkcheck", "briefing"]) link(t[name], name + ".html", tools);
      el("footer", "BlueWall " + version + " · " + data.release.packagedAt);
    }
  }
  if (page === "linkcheck") {
    const box = el("section", "", main, "card linkPreview");
    para(t.previewNote, box);
    const label = el("label", t.previewInput, box);
    label.htmlFor = "checkAddress";
    const input = el("input", "", box);
    input.id = "checkAddress";
    input.type = "text";
    input.dir = "ltr";
    input.inputMode = "url";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.maxLength = 4096;
    input.placeholder = "https://example.org/";
    const actions = el("div", "", box, "previewActions");
    const result = el("div", "", box, "previewResult");
    result.setAttribute("role", "status");
    let generation = 0;
    input.oninput = () => { generation++; result.replaceChildren(); };
    const check = button(t.previewRun, async () => {
      const current = ++generation;
      const preview = await previewLink(input.value);
      if (current !== generation || !result.isConnected) return;
      result.replaceChildren();
      if (!preview) { para(t.previewInvalid, result); return; }
      const notes = [
        preview.offline && t.previewOffline, preview.signed && t.previewSigned,
        preview.reminder && t.previewReminder, preview.shortened && t.previewShort,
        preview.credentials && t.previewCredentials,
      ].filter(Boolean);
      el("strong", notes.length ? t.previewReview : t.previewQuiet, result);
      const actual = el("p", t.actual + " ", result);
      el("bdi", preview.hostname, actual).dir = "ltr";
      for (const note of notes) para(note, result);
      if (!preview.listAvailable) para(t.previewNoList, result);
    }, actions, "primary");
    button(t.previewClear, () => {
      generation++;
      input.value = "";
      result.replaceChildren();
      input.focus();
    }, actions);
    input.onkeydown = (event) => {
      if (event.key === "Enter") { event.preventDefault(); check.click(); }
    };
    nav("links", "help");
  }
  if (page === "briefing") {
    para(t.briefingNote);
    const controls = panel(main);
    const content = el("section", "", main);
    let interaction = 0;
    const draw = (state) => {
      if (attempt !== renderId || !content.isConnected) return;
      controls.replaceChildren();
      const setting = toggle(controls, t.briefingAuto, state.enabled, async () => {
        const version = ++interaction;
        setting.disabled = true;
        try {
          const next = await send("briefingToggle", { on: !state.enabled });
          if (version !== interaction) return;
          draw(next);
          if (next.enabled) await refresh(version);
        } finally {
          if (setting.isConnected) setting.disabled = false;
        }
      });
      setting.classList.add("briefingToggle");
      para(t.briefingDisclosure, controls);
      content.replaceChildren();
      const bundled = !state.edition;
      const date = bundled ? briefing.edition : new Date(state.edition.issued).toISOString().slice(0, 10);
      const label = state.error
        ? bundled ? t.briefingFailed : t.briefingFallback
        : bundled ? t.briefingBundled : t.briefingVerified;
      const status = para(label + " · " + t.edition + " " + date, content);
      status.setAttribute("role", "status");
      for (const story of state.edition?.stories ?? briefing.stories) {
        const article = el("article", "", content, "card briefStory");
        const heading = el("h2", story.title ?? t[story.key], article);
        if (story.title) heading.lang = "en";
        el("time", story.date, article).dateTime = story.date;
        if (story.kind) {
          const category = story.kind === "campaign" ? "briefingCampaign" : "briefingExploited";
          el("strong", t[category], article);
          para(t[category + "Help"], article);
        } else para(t[story.key + "Help"], article);
        link(t.sourceStory, story.url, article);
      }
    };
    async function refresh(version) {
      const updated = await send("briefingRefresh").catch(() => null);
      if (updated && version === interaction) draw(updated);
    }
    const state = await send("briefingState").catch(() => ({ enabled: false, edition: null }));
    draw(state);
    if (state.enabled && attempt === renderId) await refresh(interaction);
  }
  if (page === "exit") {
    para(t.after);
    link(t.steps, "help.html").className = "primary";
    nav("links");
  }
  if (page === "links") {
    for (const group of ["bank", "gov", "account", "life"]) {
      const d = section(group, group === "bank");
      for (const b of data.brands.filter(
        (b) =>
          b.group === group &&
          (scope(b) === "global" || regional(data, p).includes(b.region)),
      )) {
        const url = b.officialStarts[0].url;
        link(brandLabel(b) + " · " + new URL(url).hostname, url, d);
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
    if (regional(data, p).includes("CA")) link(t.report, data.report);
    if (regional(data, p).includes("US"))
      link(t.usReport, "https://reportfraud.ftc.gov/");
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
let saving = false;
if (page === "settings")
  window.addEventListener("hashchange", () => render().catch(fail));
chrome.storage.onChanged.addListener((changes, area) => {
  const next = /** @type {{locale?: string} | undefined} */ (
    changes.prefs?.newValue
  );
  if (
    area === "local" &&
    !saving &&
    (changes.prefs || changes.paused || changes.warningTotal || changes.listChecked || changes.listError) &&
    (["settings", "popup", "welcome"].includes(page) ||
      (changes.prefs && (next?.locale ?? "en") !== p?.locale))
  ) {
    editing = -1;
    undo = null;
    notice = "";
    render().catch(fail);
  }
});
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
