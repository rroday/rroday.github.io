"use strict";
const $ = id => document.getElementById(id);
const KEY = "elora-sheet", SYNC = "elora-sync", FILE = "elora-adna.json";
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const copyOf = v => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- the saved sheet ---------- */
// Keeps only the parts that have the right shape, and fills the rest from rules.js.
function clean(d) {
  const out = copyOf(DEFAULTS);
  if (!isObj(d)) return out;
  // The first version of this page started her at level 5. Bring those copies up to 7.
  if (!(d.rev >= 2)) {
    d = { ...d, rev: 2 };
    if (d.level === 5) { const up = k => (Number.isFinite(d[k]) ? d[k] : 0); d.level = 7; d.hp = up("hp") + 14; d.hpMax = up("hpMax") + 14; d.ki = Math.min(7, up("ki") + 2); d.hd = Math.min(7, up("hd") + 2); }
  }
  for (const k of Object.keys(DEFAULTS)) {
    const v = d[k], def = DEFAULTS[k];
    if (k === "profs") { if (Array.isArray(v)) out.profs = v.filter(x => typeof x === "string"); }
    else if (k === "journal") { if (Array.isArray(v)) out.journal = v.filter(n => isObj(n) && typeof n.id === "string")
      .map(n => ({ id: n.id, date: String(n.date || ""), title: String(n.title || ""), text: String(n.text || "") })); }
    else if (k === "weapons") { if (Array.isArray(v)) out.weapons = v.filter(w => isObj(w) && typeof w.id === "string")
      .map(w => ({ id: w.id, name: String(w.name || ""), die: String(w.die || "monk"), bonus: Number(w.bonus) || 0, about: String(w.about || "") })); }
    else if (typeof v === typeof def && (typeof v !== "number" || Number.isFinite(v))) out[k] = v;
  }
  if (!(d.rev >= 3)) { out.rev = 3; if (out.bonds.startsWith("Lucy, short for Lucifer")) out.bonds = ""; }
  out.level = Math.min(20, Math.max(1, Math.round(out.level)));
  return out;
}
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
let canSave = true;
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); canSave = true; } catch (e) { canSave = false; } };
let S = clean(load(KEY));
let link = load(SYNC); if (!isObj(link) || !link.token) link = null;   // {token, gist, base}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

function save() { store(KEY, S); if (link) { status("Saving…"); clearTimeout(pushTimer); pushTimer = setTimeout(sync, 2500); } else status(); }
function set(changes) { Object.assign(S, changes); save(); draw(); }

/* ---------- syncing through a secret gist on Rachel's GitHub ---------- */
let pushTimer, busy = false, again = false;
function status(t) { $("syncLine").textContent = t || (!canSave ? "This browser is blocking storage, so changes will not be kept" : link ? "Synced" : "Saved on this device only. Set up syncing"); }

// For each part: if only one side changed since the last sync, take that side. If both did, this device wins,
// except journal entries and weapons, which are merged one by one so that none is lost.
function merge(base, mine, theirs) {
  const out = {};
  const list = (b, m, t) => {
    const by = l => new Map(l.map(x => [x.id, x])), B = by(b), M = by(m), T = by(t);
    return [...new Set([...m, ...t].map(x => x.id))].map(id => {
      const x = M.get(id), y = T.get(id), z = B.get(id);
      if (!x) return z && same(y, z) ? null : y;      // deleted here, unless edited there
      if (!y) return z && same(x, z) ? null : x;
      return z && same(x, z) ? y : x;
    }).filter(Boolean);
  };
  for (const k of Object.keys(DEFAULTS)) {
    if (k === "journal" || k === "weapons") out[k] = list(base ? base[k] : [], mine[k], theirs[k]);
    else out[k] = base && same(mine[k], base[k]) ? theirs[k] : mine[k];
  }
  out.journal.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  return out;
}
async function gh(token, path, method = "GET", body) {
  const r = await fetch("https://api.github.com" + path, { method, cache: "no-store", signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token }, body: body && JSON.stringify(body) });
  if (!r.ok) { const e = new Error("GitHub said " + r.status); e.code = r.status; throw e; }
  return r.json();
}
async function readGist(token, id) {
  const f = (await gh(token, "/gists/" + encodeURIComponent(id))).files[FILE];
  if (!f || f.truncated) throw new Error("The saved sheet could not be read");
  return clean(JSON.parse(f.content));
}
const pack = s => ({ files: { [FILE]: { content: JSON.stringify(s, null, 1) } } });
async function sync() {
  if (!link) return;
  if (busy) { again = true; return; }
  busy = true; clearTimeout(pushTimer);
  const now = link;
  try {
    const theirs = await readGist(now.token, now.gist);
    if (link !== now) return;
    const merged = clean(merge(now.base && clean(now.base), S, theirs));
    const changedHere = !same(merged, S);
    S = merged; store(KEY, S);
    if (changedHere) draw(true);
    const sent = copyOf(S);
    if (!same(sent, theirs)) await gh(now.token, "/gists/" + now.gist, "PATCH", pack(sent));
    if (link !== now) return;
    now.base = sent; store(SYNC, now); status("Synced " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
  } catch (e) {
    status(e.code === 401 ? "The sync key has expired. Make a new one" : e.code === 404 ? "The synced copy is missing. Set up syncing again" : "Offline. Saved here, and will sync later");
  } finally { busy = false; if (again) { again = false; sync(); } }
}
async function connect(text) {
  let [token, gist] = text.trim().split("#");
  if (!gist) {
    for (let page = 1; page <= 10 && !gist; page++) {
      const l = await gh(token, `/gists?per_page=100&page=${page}`), hit = l.find(g => g.files && g.files[FILE]);
      if (hit) gist = hit.id;
      if (l.length < 100) break;
    }
  }
  if (gist) {
    const theirs = await readGist(token, gist);
    const untouched = same(S, clean(null));
    if (!untouched && !same(S, theirs) && !confirm("There is already a synced Elora. Replace the sheet on this device with it?")) return false;
    S = theirs;
  } else gist = (await gh(token, "/gists", "POST", { description: "Elora Adna, character sheet", public: false, ...pack(S) })).id;
  link = { token, gist, base: copyOf(S) }; store(KEY, S); store(SYNC, link); return true;
}
addEventListener("visibilitychange", () => { if (link) sync(); });
addEventListener("online", () => { if (link) sync(); });

/* ---------- worked-out numbers ---------- */
function calc() {
  const c = { level: S.level, prof: RULES.prof(S.level), die: RULES.die(S.level), fast: RULES.fast(S.level) };
  for (const [k] of ABILITIES) c[k] = RULES.mod(S[k]);
  c.dc = 8 + c.prof + c.wis; c.ac = 10 + c.dex + c.wis + S.acBonus; c.speed = 30 + c.fast + S.speedBonus;
  c.kiMax = S.level >= 2 ? S.level : 0; c.hit = c.dex + c.prof + S.attackBonus;
  const armed = k => k === "str" && S.arms ? Math.max(c.str, c.wis) : c[k];
  c.check = (k, skill) => armed(k) + (skill && S.profs.includes(skill) ? c.prof : 0);
  c.save = k => armed(k) + (k === "str" || k === "dex" || S.level >= 14 ? c.prof : 0) + S.saveBonus;
  c.passive = 10 + c.check("wis", "Perception");
  return c;
}
const sg = n => (n < 0 ? "−" : "+") + Math.abs(n);

/* ---------- dice ---------- */
let edge = 0;   // -1 disadvantage, 1 advantage. Goes back to normal after a roll.
const d = n => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n + 1; };
const plain = n => n ? (n < 0 ? "-" : "+") + Math.abs(n) : "";
function show(total, what, how, cmd) {
  $("tray").hidden = false; $("total").textContent = total; $("what").textContent = what; $("how").textContent = how;
  $("copyRoll").hidden = !cmd; $("copyRoll").textContent = "Copy /roll"; $("copyRoll").onclick = async () => {
    try { await navigator.clipboard.writeText("/roll " + cmd); $("copyRoll").textContent = "Copied"; } catch (e) { $("copyRoll").textContent = "/roll " + cmd; } };
}
$("trayX").onclick = () => { $("tray").hidden = true; };
function d20(what, mod, kind) {
  const a = d(20), b = d(20), used = edge > 0 ? Math.max(a, b) : edge < 0 ? Math.min(a, b) : a;
  const bl = S.bless && kind !== "check" ? d(4) : 0;
  const how = [edge ? `d20: ${a} and ${b}, ${edge > 0 ? "advantage" : "disadvantage"}` : `d20: ${a}`, mod ? sg(mod) : "", bl ? `Bless ${bl}` : ""].filter(Boolean).join(", ");
  const crit = kind === "hit" && used === 20 ? "Critical hit! Roll the damage dice twice. " : kind === "hit" && used === 1 ? "Natural 1, a miss. " : "";
  show(used + mod + bl, what, crit + how, (edge ? `2d20k${edge > 0 ? "h" : "l"}1` : "1d20") + (bl ? "+1d4" : "") + plain(mod));
  if (edge) { edge = 0; draw(); }
}
function dice(what, text, mod) {
  const m = /^\s*(\d*)d(\d+)\s*([+-]\s*\d+)?\s*$/i.exec(text);
  if (!m) { show("?", what, `"${text}" is not a dice roll. Write it like 1d6 or 2d8+1.`); return 0; }
  const n = Math.min(+m[1] || 1, 50), size = Math.max(2, +m[2]), plus = mod + (m[3] ? +m[3].replace(/\s/g, "") : 0);
  const r = Array.from({ length: n }, () => d(size)), total = r.reduce((a, b) => a + b, 0) + plus;
  show(total, what, `${n}d${size}: ${r.join(", ")}${plus ? ", " + sg(plus) : ""}`, `${n}d${size}${plain(plus)}`);
  return total;
}

/* ---------- drawing ---------- */
const el = (tag, props = {}, ...kids) => { const { style, ...p } = props || {}; const n = Object.assign(document.createElement(tag), p); if (style) n.style.cssText = style; n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const btn = (textContent, onclick, className = "btn", more = {}) => el("button", { type: "button", textContent, onclick, className, ...more });
const pressed = (b, on) => { b.setAttribute("aria-pressed", String(!!on)); return b; };
const section = (title, ...kids) => el("section", {}, title && el("h2", { textContent: title }), ...kids);
const para = (textContent, className = "") => el("p", { textContent, className });
const rollBtn = (text, label, f) => { const b = btn(text, f, "roll"); b.setAttribute("aria-label", label); return b; };
const TABS = [["play", "Play"], ["skills", "Skills"], ["features", "Features"], ["notes", "Notes"], ["edit", "Edit"]];
let tab = TABS.some(t => "#" + t[0] === location.hash) ? location.hash.slice(1) : "play";

function spend(n, then = {}) {
  if (S.ki < n) { show(S.ki, "Not enough ki", "It comes back after a short or long rest."); return false; }
  set({ ki: S.ki - n, ...then }); return true;
}
// A flower in a color that is not on the staff yet.
function grow() {
  const n = S.staff - 1; if (n < 0) return;
  const old = S.flowers.split(";").filter(Boolean), used = old.map(f => f.split(",")[0]);
  const free = Elora.colors.filter(c => !used.includes(c)), color = (free.length ? free : Elora.colors)[d(free.length || Elora.colors.length) - 1];
  set({ staff: n, flowers: [...old, color + "," + (d(3) - 1)].slice(-10).join(";") }); toStage(); Elora.bloom();
  if (n) show(n, `A ${color} flower blooms`, `${n} staff charges left`); else { const r = d(20); show(r, `A ${color} flower, and the last charge`, r === 1 ? "The staff turns into petals and is gone." : "The staff survives."); }
}
const toStage = () => { if (innerWidth < 960) $("stage").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
function burst() { const c = calc(); dice(`Force, DC ${c.dc} Dexterity save`, `2d${c.die}`, 0); }

function head() {
  const c = calc();
  $("name").textContent = S.name; $("sub").textContent = `${S.kin} monk, level ${S.level}. Way of the Astral Self`; document.title = S.name;
  Elora.set({ arms: S.arms, flowers: S.flowers });
  $("beads").textContent = "";
  for (let i = 0; i < c.kiMax; i++) {
    const lit = i < S.ki, a = c.kiMax < 2 ? 0 : -118 + 236 * i / (c.kiMax - 1), r = a * Math.PI / 180;
    const b = btn("", () => { const n = i < S.ki ? S.ki - 1 : S.ki + 1; set({ ki: n }); $("beads").children[Math.min(i, c.kiMax - 1)].focus({ preventScroll: true }); }, lit ? "lit" : "");
    b.setAttribute("aria-label", lit ? "Spend 1 ki" : "Get 1 ki back");
    b.style.cssText = `left:${(200 + 172 * Math.sin(r)) / 4}%;top:${(200 - 172 * Math.cos(r)) / 4.7}%;--b:${c.kiMax > 12 ? 1.15 : 1.7}rem` + (c.kiMax > 12 ? ";width:2rem;margin-left:-1rem" : "");
    $("beads").append(b);
  }
  $("kiNow").textContent = `${S.ki} of ${c.kiMax} ki, ${S.staff} of 10 staff charges`;
  $("armsBtn").hidden = S.level < 3;
  $("armsBtn").textContent = S.arms ? "Dismiss her arms" : "Summon arms (1 ki)"; pressed($("armsBtn"), S.arms);
  $("armsBtn").onclick = () => { if (S.arms) set({ arms: false }); else if (spend(1, { arms: true })) { toStage(); Elora.swoop(); burst(); } };
  $("flowerBtn").textContent = "Grow a flower"; $("flowerBtn").disabled = S.staff < 1; $("flowerBtn").onclick = grow;
  $("vitals").textContent = "";
  for (const [k, v] of [["Hit points", S.hp + (S.temp ? "+" + S.temp : "")], ["Armor class", c.ac], ["Speed", c.speed], ["Ki save DC", c.dc]])
    $("vitals").append(el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v })));
  $("tabs").textContent = "";
  for (const [id, label] of TABS) {
    const b = btn(label, () => { tab = id; history.replaceState(null, "", "#" + id); draw(); if (innerWidth < 960) $("view").scrollIntoView(); }, "");
    if (id === tab) b.setAttribute("aria-current", "true"); $("tabs").append(b);
  }
}

const VIEWS = {
  play() {
    const c = calc(), total = Math.max(S.hpMax, S.hp + S.temp, 1);
    const amt = el("input", { className: "n", type: "number", inputMode: "numeric", min: 0, placeholder: "0" }); amt.setAttribute("aria-label", "Amount");
    const use = f => () => { const n = Math.max(0, Math.round(+amt.value || 0)); if (n) f(n); else amt.focus(); };
    const hp = section("Hit points",
      el("div", { className: "num hp" }, String(S.hp), el("small", { textContent: `of ${S.hpMax}${S.temp ? `, plus ${S.temp} temporary` : ""}` })),
      el("div", { className: "bar", ariaHidden: "true" }, el("i", { style: `width:${100 * S.hp / total}%` }), el("i", { style: `width:${100 * S.temp / total}%` })),
      el("div", { className: "row" }, amt,
        btn("Damage", use(n => { const t = Math.min(S.temp, n); set({ temp: S.temp - t, hp: Math.max(0, S.hp - (n - t)) }); })),
        btn("Heal", use(n => set({ hp: Math.min(S.hpMax, S.hp + n), deathS: 0, deathF: 0 })), "btn quiet"),
        btn("Temporary", use(n => set({ temp: Math.max(S.temp, n) })), "btn quiet")));
    if (S.hp === 0) {
      const pips = (k, label) => el("div", { className: "row" }, el("span", { textContent: `${label}: ${S[k]} of 3` }), btn("+1", () => set({ [k]: Math.min(3, S[k] + 1) }), "btn quiet"), btn("Clear", () => set({ [k]: 0 }), "btn quiet"));
      hp.append(el("div", { className: "note", style: "margin-top:1rem" }, el("h3", { textContent: "Death saves" }), pips("deathS", "Successes"), el("div", { style: "height:.5rem" }), pips("deathF", "Failures"),
        el("div", { style: "height:.5rem" }), btn("Roll a death save", () => d20("Death save, 10 or higher succeeds", S.saveBonus, "save"))));
    }
    const seg = el("div", { className: "seg", role: "group" }, ...[["Disadvantage", -1], ["Normal", 0], ["Advantage", 1]].map(([t, v]) => pressed(btn(t, () => { edge = v; draw(); }, ""), edge === v)));
    seg.setAttribute("aria-label", "Next d20 roll");
    const tick = (k, label) => el("label", { className: "check" }, el("input", { type: "checkbox", checked: S[k], onchange: e => set({ [k]: e.target.checked }) }), el("span", { textContent: label }));
    const attack = (name, hit, die, mod, about) => el("li", {}, el("div", { className: "split" },
      el("div", {}, el("h3", { textContent: name }), about && para(about, "dim")),
      rollBtn(sg(hit), `Roll to hit with ${name}`, () => d20(`${name}, to hit`, hit, "hit")),
      rollBtn((/d/i.test(die) ? die : "1" + die) + plain(mod), `Roll damage for ${name}`, () => dice(`${name}, damage`, die, mod))));
    const astral = S.arms ? Math.max(c.dex, c.wis) : c.dex;
    const move = (lvl, name, cost, text, extra = {}) => S.level >= lvl && el("li", {}, el("div", { className: "split" },
      el("div", {}, el("h3", { textContent: name }), para(text, "dim")), btn(`${cost} ki`, () => { if (spend(cost, extra)) show(S.ki, name, `${S.ki} ki left`); }, "btn", { disabled: S.ki < cost })));
    return [hp,
      section("Rolls", seg, tick("bless", "Bless: add a d4 to attacks and saves"), tick("inspired", "Has inspiration"),
        el("ul", { className: "list" }, el("li", {}, el("div", { className: "split" }, el("h3", { textContent: "Initiative" }), rollBtn(sg(c.dex), "Roll initiative", () => d20("Initiative", c.dex, "check")))))),
      section("Attacks", S.level >= 5 && para("Two attacks with the Attack action, then one unarmed strike as a bonus action."),
        el("ul", { className: "list" },
          attack("Unarmed strike", astral + c.prof + S.attackBonus, `1d${c.die}`, astral, S.arms ? "Astral arms: force damage, 10 ft reach" : "Bludgeoning"),
          ...S.weapons.map(w => attack(w.name || "Unnamed", c.hit + w.bonus, w.die === "monk" ? `1d${c.die}` : w.die, c.dex + w.bonus, w.about)))),
      S.level >= 2 && section("Ki moves", el("ul", { className: "list" }, ...[
        move(2, "Flurry of Blows", 1, "After the Attack action, two unarmed strikes as a bonus action."),
        move(2, "Patient Defense", 1, "Dodge as a bonus action."),
        move(2, "Step of the Wind", 1, "Dash or disengage as a bonus action, and jump twice as far."),
        move(5, "Stunning Strike", 1, `On a melee hit: DC ${c.dc} Constitution save or stunned until the end of her next turn.`),
        move(6, "Visage of the Astral Self", 1, "120 ft darkness sight, and advantage on Insight and Intimidation, for 10 minutes.")].filter(Boolean))),
      section("Reactions", el("ul", { className: "list" },
        S.level >= 3 && el("li", {}, el("div", { className: "split" }, el("div", {}, el("h3", { textContent: "Deflect Missiles" }), para("Take this much off a ranged weapon hit.", "dim")), rollBtn("1d10" + plain(c.dex + S.level), "Roll Deflect Missiles", () => dice("Damage deflected", "1d10", c.dex + S.level)))),
        S.level >= 4 && el("li", {}, el("h3", { textContent: "Slow Fall" }), para(`Take ${S.level * 5} less falling damage.`, "dim")))),
      section("Staff of Flowers", para(`${S.staff} of 10 charges. Use an action to grow a flower of any kind.`),
        el("div", { className: "row" }, btn("Grow a flower", grow, "btn", { disabled: S.staff < 1 }),
          btn("Dawn recharge", () => { const r = d(6) + 4, n = Math.min(10, S.staff + r); set({ staff: n, flowers: n === 10 ? "" : S.flowers.split(";").slice(-(10 - n)).join(";") }); show(n, "Staff of Flowers recharged", `1d6+4 gave ${r} charges`); }, "btn quiet"))),
      section("Rest", para(`${S.hd} of ${S.level} hit dice left.`), el("div", { className: "row" },
        btn("Spend a hit die", () => { const r = Math.max(0, dice("Hit points healed", "1d8", c.con)); set({ hd: S.hd - 1, hp: Math.min(S.hpMax, S.hp + r) }); }, "btn quiet", { disabled: S.hd < 1 }),
        btn("Short rest", () => { set({ ki: c.kiMax, arms: false }); show(c.kiMax, "Short rest", "All ki is back."); }, "btn quiet"),
        btn("Long rest", () => { if (!confirm("Take a long rest? This refills hit points and ki, and clears temporary hit points.")) return;
          set({ hp: S.hpMax, temp: 0, ki: c.kiMax, hd: Math.min(S.level, S.hd + Math.max(1, Math.floor(S.level / 2))), arms: false, bless: false, deathS: 0, deathF: 0 }); show(S.hpMax, "Long rest", "Hit points and ki are full. Half her hit dice came back."); }))) ];
  },
  skills() {
    const c = calc();
    return [section("Skills and saves", para(`Tap anything to roll it. Proficiency bonus ${sg(c.prof)}, passive Perception ${c.passive}.`),
      ...ABILITIES.map(([k, name, skills]) => {
        const line = (label, n, p, kind) => { const b = el("button", { type: "button", className: "skill" + (p ? " p" : ""), onclick: () => d20(label === "Saving throw" ? `${name} save` : label, n, kind) }, el("span", { textContent: label }), el("b", { textContent: sg(n) })); return b; };
        return el("div", { className: "abil" },
          el("div", {}, rollBtn(sg(c.check(k)), `Roll a ${name} check`, () => d20(`${name} check`, c.check(k), "check")), el("p", { className: "score", textContent: `Score ${S[k]}` })),
          el("div", {}, el("h3", { textContent: name }), line("Saving throw", c.save(k), k === "str" || k === "dex" || S.level >= 14, "save"), ...skills.map(s => line(s, c.check(k, s), S.profs.includes(s), "check"))));
      }))];
  },
  features() {
    const c = calc(), li = ([l, n, f]) => el("li", {}, el("h3", { textContent: n }), para(f(c), "dim"));
    const next = FEATURES.filter(f => f[0] === S.level + 1);
    return [section("What she can do", el("ul", { className: "list" }, ...FEATURES.filter(f => f[0] <= S.level).reverse().map(li))),
      S.extra && section("Feats and boons", el("p", { textContent: S.extra, style: "white-space:pre-wrap" })),
      S.level < 20 && section(`At level ${S.level + 1}`, next.length ? el("ul", { className: "list" }, ...next.map(li)) : para("More hit points and ki, and bigger numbers in places."),
        el("p", { style: "margin-top:1rem" }, btn(`Level up to ${S.level + 1}`, levelUp)))];
  },
  notes() {
    const p = n => String(n).padStart(2, "0"), t = new Date(), today = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
    const edit = (n, k) => e => { n = S.journal.find(x => x.id === n.id) || n; n[k] = e.target.value; save(); };
    const entry = (n, i) => el("li", {}, el("details", { open: i === 0 },
      el("summary", { textContent: [n.date, n.title || "Untitled session"].filter(Boolean).join(", ") }),
      el("label", { className: "field" }, el("span", { textContent: "Title" }), el("input", { value: n.title, oninput: edit(n, "title") })),
      el("label", { className: "field" }, el("span", { textContent: "Date" }), el("input", { type: "date", value: n.date, onchange: edit(n, "date") })),
      el("label", { className: "field" }, el("span", { textContent: "What happened" }), el("textarea", { rows: 7, value: n.text, oninput: edit(n, "text") })),
      btn("Delete this entry", () => { if (confirm("Delete this journal entry?")) set({ journal: S.journal.filter(x => x.id !== n.id) }); }, "btn quiet")));
    return [section("Journal", el("p", {}, btn("Add a session", () => { set({ journal: [{ id: newId(), date: today, title: "", text: "" }, ...S.journal] }); $("view").querySelector("details input").focus(); })),
        S.journal.length ? el("ul", { className: "list" }, ...S.journal.map(entry)) : para("No entries yet. If the old notes turn up, paste them into one.", "dim")),
      section("Pack", el("div", { className: "grid" }, text("gold", "Gold"), text("valuables", "Valuables")), area("pack", "Items", 6)),
      section("People", area("party", "The party", 5), area("people", "Friends and enemies", 4)),
      section("Elora", area("personality", "Personality", 2), area("ideals", "Ideals", 1), area("bonds", "Bonds", 2), area("flaws", "Flaws", 2), area("fears", "Fears", 2), area("goals", "Goals", 3), area("looks", "Looks", 4), area("story", "Backstory", 6), text("languages", "Languages"))];
  },
  edit() {
    const weapon = w => { const f = (k, label, type = "text") => el("label", { className: "field" }, el("span", { textContent: label }), el("input", { type, value: w[k], onchange: e => set({ weapons: S.weapons.map(x => x.id === w.id ? { ...x, [k]: type === "number" ? +e.target.value || 0 : e.target.value.trim() } : x) }) }));
      return el("li", {}, el("details", {}, el("summary", { textContent: w.name || "New attack" }), el("div", { className: "grid" }, f("name", "Name"), f("die", "Damage dice"), f("bonus", "Magic bonus", "number")), f("about", "Notes"),
        btn("Remove", () => { if (confirm(`Remove ${w.name || "this attack"}?`)) set({ weapons: S.weapons.filter(x => x.id !== w.id) }); }, "btn quiet"))); };
    return [syncBox(),
      section("Level and hit points", S.level < 20 && el("p", {}, btn(`Level up to ${S.level + 1}`, levelUp)),
        el("div", { className: "grid" }, num("level", "Level", 1, 20), num("hpMax", "Maximum hit points", 1), num("hp", "Hit points now", 0), num("temp", "Temporary", 0), num("hd", "Hit dice left", 0, 20))),
      section("Ability scores", el("div", { className: "grid" }, ...ABILITIES.map(([k, n]) => num(k, n, 1, 30)))),
      section("Magic item bonuses", para("For anything that changes these for good, such as a ring of protection.", "dim"), el("div", { className: "grid" }, num("acBonus", "Armor class"), num("attackBonus", "All attacks"), num("saveBonus", "All saves"), num("speedBonus", "Speed"))),
      section("Skill proficiencies", para("A half-elf monk with a background usually has six. The old sheet marks four, so two may be missing.", "note"),
        el("div", { className: "grid" }, ...ABILITIES.flatMap(a => a[2]).sort().map(s => el("label", { className: "check" }, el("input", { type: "checkbox", checked: S.profs.includes(s), onchange: e => set({ profs: e.target.checked ? [...S.profs, s] : S.profs.filter(x => x !== s) }) }), el("span", { textContent: s }))))),
      section("Attacks", para("Write \"monk\" as the damage dice to use her martial arts die.", "dim"), el("ul", { className: "list" }, ...S.weapons.map(weapon)), el("p", { style: "margin-top:1rem" }, btn("Add an attack", () => set({ weapons: [...S.weapons, { id: newId(), name: "", die: "monk", bonus: 0, about: "" }] }), "btn quiet"))),
      section("Everything else", text("name", "Name"), text("kin", "Kin"), area("extra", "Feats and boons", 4)),
      section("Backup", para("A backup is the whole sheet as text. Keep one in your notes app."), backupBox())];
  }
};
// Text boxes save as you type, without redrawing the page.
const text = (k, label) => el("label", { className: "field" }, el("span", { textContent: label }), el("input", { value: S[k], oninput: e => { S[k] = e.target.value; save(); }, onchange: head }));
const area = (k, label, rows) => el("label", { className: "field" }, el("span", { textContent: label }), el("textarea", { rows, value: S[k], oninput: e => { S[k] = e.target.value; save(); } }));
const num = (k, label, min = -20, max = 999) => el("label", { className: "field" }, el("span", { textContent: label }), el("input", { type: "number", inputMode: min < 0 ? "text" : "numeric", min, max, value: S[k],
  onchange: e => { const v = Math.round(+e.target.value); const ch = { [k]: e.target.value === "" || !Number.isFinite(v) ? S[k] : Math.min(max, Math.max(min, v)) };
    if (k === "level") { ch.ki = ch.level >= 2 ? ch.level : 0; ch.hd = ch.level; } set(ch); } }));

function levelUp() {
  const up = 5 + RULES.mod(S.con), next = S.level + 1, news = FEATURES.filter(f => f[0] === next).map(f => f[1]);
  if (!confirm(`Level up to ${next}? Adds ${up} hit points (the average)${news.length ? ", and " + news.join(", ") : ""}. You can change the hit points under Edit.`)) return;
  set({ level: next, hpMax: S.hpMax + up, hp: S.hp + up, ki: Math.min(next, S.ki + 1), hd: S.hd + 1 }); show(next, "Level up!", news.length ? "New: " + news.join(", ") : `${up} more hit points`);
}
function syncBox() {
  const msg = el("p", { role: "status" });
  if (link) return section("Syncing", para("This device syncs with your GitHub. Changes save a few seconds after you make them, and load when you open the page."),
    el("div", { className: "row" }, btn("Sync now", sync), btn("Copy key for another device", async () => { try { await navigator.clipboard.writeText(link.token + "#" + link.gist); msg.textContent = "Copied. Keep it in your password manager, and paste it on this page on the other device."; } catch (e) { msg.textContent = "This browser would not copy the key."; } }, "btn quiet"),
      btn("Stop syncing here", () => { if (confirm("Stop syncing on this device? The sheet stays here and on GitHub.")) { link = null; try { localStorage.removeItem(SYNC); } catch (e) { /* storage blocked */ } status(); draw(); } }, "btn quiet")), msg);
  const key = el("input", { type: "password", autocomplete: "off", placeholder: "github_pat_…" });
  const go = btn("Start syncing", async () => {
    if (!key.value.trim()) { key.focus(); return; }
    go.disabled = true; msg.textContent = "Connecting…";
    try { if (await connect(key.value)) { status("Synced"); draw(); return; } msg.textContent = "Nothing changed."; }
    catch (e) { msg.textContent = e.code === 401 ? "GitHub does not accept that key. Copy it again, all of it." : e.code === 403 || e.code === 404 ? "That key cannot use gists. Make one with Gists set to read and write." : "Could not reach GitHub. Check the connection and try again."; }
    go.disabled = false;
  });
  return section("Sync across devices", para("Right now this sheet lives on this device only. A key lets it save to a private file on your GitHub, so every device shows the same Elora."),
    el("ol", {}, el("li", {}, el("a", { href: "https://github.com/settings/personal-access-tokens/new?name=Elora+sheet&description=Saves+my+character+sheet&expires_in=366&gists=write", target: "_blank", rel: "noopener", textContent: "Make a key on GitHub" }), ". It opens filled in and can only touch gists, not your website."),
      el("li", { textContent: "Press Generate token at the bottom, then copy the key." }), el("li", { textContent: "Paste it here. Keep a copy in your password manager for your other devices." })),
    el("label", { className: "field" }, el("span", { textContent: "Key" }), key), go, msg, para("Only do this on devices you trust. The key lasts a year.", "dim"));
}
function backupBox() {
  const box = el("textarea", { rows: 3 }), msg = el("p", { role: "status" });
  return el("div", {}, el("p", {}, btn("Copy backup", async () => { const t = JSON.stringify(S); try { await navigator.clipboard.writeText(t); msg.textContent = "Backup copied."; } catch (e) { box.value = t; box.select(); msg.textContent = "Copy the text in the box."; } }, "btn quiet")),
    el("label", { className: "field" }, el("span", { textContent: "Paste a backup" }), box),
    btn("Restore backup", () => { let v; try { v = JSON.parse(box.value); } catch (e) { v = null; } if (!isObj(v) || !v.name || !v.level) { msg.textContent = "That is not a complete backup. Copy it again and paste all of it."; return; }
      if (confirm("Replace this sheet with the backup?")) set(clean(v)); }, "btn quiet"), msg);
}
let stale = false;
function draw(fromSync) {
  head();
  // A sync must not wipe a box she is typing in: redraw when she leaves it.
  if (fromSync === true && $("view").contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) { stale = true; return; }
  stale = false; $("view").replaceChildren(...VIEWS[tab]().filter(Boolean));
}
$("view").addEventListener("focusout", () => setTimeout(() => { if (stale) draw(true); }, 0));
$("syncLine").onclick = () => { if (link) sync(); else { tab = "edit"; draw(); $("view").scrollIntoView(); } };
draw(); status(); if (link) sync();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
