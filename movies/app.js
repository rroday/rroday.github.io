"use strict";
const $ = id => document.getElementById(id);
const KEY = "kittiwake-picture-house";

/* ---------- saved on this device ---------- */
const blank = () => ({ seen: {}, notes: {}, added: [] });
let canSave = true, state = blank();
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);

// Keeps only the parts of saved data that have the right shape.
function clean(d) {
  const out = blank();
  if (!isObj(d)) return out;
  if (isObj(d.seen)) for (const [k, v] of Object.entries(d.seen))
    if (typeof v === "string" || typeof v === "boolean") out.seen[k] = v;
  if (isObj(d.notes)) for (const [k, v] of Object.entries(d.notes))
    if (typeof v === "string") out.notes[k] = v;
  if (Array.isArray(d.added)) out.added = d.added
    .filter(m => isObj(m) && typeof m.id === "string" && typeof m.title === "string" && Number.isFinite(m.year))
    .map(m => ({ id: m.id, title: m.title, year: m.year, mins: Number(m.mins) || 0, director: String(m.director || ""),
      camera: String(m.camera || ""), genre: String(m.genre || ""), scare: String(m.scare || "") }));
  return out;
}
try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* first visit */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); canSave = true; }
  catch (e) { canSave = false; }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- the list ---------- */
const toMins = s => { const m = s.match(/(?:(\d+)h)?\s*(?:(\d+)m)?/); return (+m[1] || 0) * 60 + (+m[2] || 0); };
const showMins = n => n ? [Math.floor(n / 60) && Math.floor(n / 60) + "h", n % 60 && n % 60 + "m"].filter(Boolean).join(" ") : "";
const BASE = [];
{
  let tier = "", group = "", color = "gold";
  for (const line of MOVIE_LIST.split("\n").map(l => l.trim()).filter(Boolean)) {
    if (line.startsWith("## ")) { tier = line.slice(3); continue; }
    if (line.startsWith("# ")) { [group, color] = line.slice(2).split("|").map(s => s.trim()); continue; }
    const [title, year, len, director, camera, look, stream, scare] = line.split("|").map(s => s.trim());
    BASE.push({ id: `${title} (${year})`, title, year: +year, mins: toMins(len), director, camera, look, stream, scare,
      tier, group, color, top: TOP250[title] || 0, rewatch: tier === "Worth a rewatch" });
  }
}
const all = () => BASE.concat(state.added.map(m => ({ camera: "", look: "", stream: "", scare: "", ...m,
  tier: "Added by you", group: m.genre || "Your additions", color: colorFor(m.genre), top: 0, rewatch: false, mine: true })));
const colorFor = genre => (BASE.find(b => b.group === genre) || { color: "salmon" }).color;
// Within a list: Top 250 rank first, then the order in movies.js.
const byRank = (a, b) => (a.top || 999) - (b.top || 999);
const seenOn = m => m.id in state.seen ? state.seen[m.id] : (!m.rewatch && ALREADY_SEEN.includes(m.title));

// A movie you added that has since joined the main list: keep one copy, with its checkmark and note.
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const same = (a, b) => norm(a.title) === norm(b.title) && Math.abs(a.year - b.year) <= 1;
function tidy() {
  const keep = state.added.filter(m => {
    const b = BASE.find(x => same(x, m));
    if (!b) return true;
    if (b.id !== m.id) {
      if (m.id in state.seen) state.seen[b.id] = state.seen[m.id];
      if (m.id in state.notes) state.notes[b.id] = state.notes[m.id];
      delete state.seen[m.id]; delete state.notes[m.id];
    }
    return false;
  });
  if (keep.length !== state.added.length) { state.added = keep; save(); }
}
tidy();

/* ---------- drawing ---------- */
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const day = iso => new Date(iso + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const stubText = m => { const s = seenOn(m); return !s ? (m.rewatch ? "Rewatch" : "Admit one") : typeof s === "string" ? "Seen " + day(s) : "Seen"; };

function fit(p, text) {
  p.textContent = text; p.style.fontSize = "";
  const box = p.clientWidth;
  if (p.scrollWidth > box) p.style.fontSize = 2.5 * box / p.scrollWidth * .97 + "rem";
}
function marquee() {
  const main = all().filter(m => !m.rewatch), seen = main.filter(seenOn);
  const last = all().filter(m => typeof seenOn(m) === "string")
    .sort((a, b) => seenOn(a) < seenOn(b) ? 1 : -1)[0];
  const latest = all().find(m => m.id === lastTap && seenOn(m)) || last;
  fit($("line1"), "Now showing");
  fit($("line2"), `${seen.length} of ${main.length} seen`);
  fit($("line3"), latest ? "Latest: " + latest.title : "Doors open 2027");
}
let lastTap = null;

const meta = m => [m.year, showMins(m.mins), m.group !== "Your additions" && m.group].filter(Boolean).join(", ") + (m.director ? ". " + m.director : "");

function ticket(m) {
  const li = el("li", { className: "ticket" + (seenOn(m) ? " done" : "") });
  li.style.setProperty("--c", `var(--${m.color})`);
  const face = el("button", { className: "face", type: "button" },
    el("b", { textContent: m.title }),
    el("span", { textContent: meta(m) }));
  if (m.scare) face.append(el("span", { className: "scare", textContent: "Not alone at night" }));
  const more = el("div", { className: "more", hidden: true });
  face.setAttribute("aria-expanded", "false");
  face.onclick = () => {
    if (!more.childNodes.length) fill(more, m);
    more.hidden = !more.hidden;
    face.setAttribute("aria-expanded", String(!more.hidden));
  };
  const box = el("input", { type: "checkbox", checked: !!seenOn(m) });
  box.setAttribute("aria-label", `Seen ${m.title}`);
  const word = el("span", { textContent: stubText(m) });
  box.onchange = () => {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    state.seen[m.id] = box.checked ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : false;
    save();
    li.classList.toggle("done", box.checked);
    word.textContent = stubText(m);
    lastTap = box.checked ? m.id : null;
    marquee(); counts(); warn(); if (!$("reel").hidden) reel();
    if (box.checked) { const q = $("marquee"); q.classList.remove("lit"); void q.offsetWidth; q.classList.add("lit"); }
  };
  li.append(el("div", { className: "body" }, face, more), el("label", { className: "stub" }, box, word));
  return li;
}
function fill(more, m) {
  if (m.look) more.append(el("p", { textContent: m.look }));
  if (m.camera) more.append(el("p", { textContent: "Shot by " + m.camera + "." }));
  if (m.scare) more.append(el("p", { textContent: "Heads up: " + m.scare.charAt(0).toLowerCase() + m.scare.slice(1) + "." }));
  if (m.top) more.append(el("p", { textContent: `Number ${m.top} on the IMDb Top 250.` }));
  if (m.stream) more.append(el("p", { textContent: "Might be on " + m.stream + " in Norway. Check first." }));
  const note = el("textarea", { rows: 2, value: state.notes[m.id] || "" });
  note.oninput = () => { if (note.value) state.notes[m.id] = note.value; else delete state.notes[m.id]; save(); warn(); };
  more.append(el("label", {}, "What I noticed", note));
  if (m.mine) more.append(el("button", { className: "rm", type: "button", textContent: "Remove this movie", onclick: () => {
    if (!confirm(`Remove ${m.title} from the list?`)) return;
    state.added = state.added.filter(a => a.id !== m.id); delete state.seen[m.id]; delete state.notes[m.id]; save(); draw();
  } }));
}

let sections = [], only = "";
// The color key. Tapping a genre shows only that genre; tapping it again shows everything.
function legend() {
  const genres = [...new Map(BASE.map(b => [b.group, b.color]))].sort((a, b) => a[0].localeCompare(b[0]));
  $("legend").textContent = "";
  $("legend").append(...genres.map(([name, color]) => {
    const b = el("button", { type: "button", textContent: name, onclick: () => {
      only = only === name ? "" : name; legend(); draw();
      $("legend").querySelector('[aria-pressed="true"]')?.focus();
    } });
    b.style.setProperty("--c", `var(--${color})`); b.setAttribute("aria-pressed", String(only === name)); return b;
  }));
}
function counts() { for (const s of sections) s.out.textContent = `${s.movies.filter(seenOn).length} of ${s.movies.length}`; }
function draw() {
  const view = $("view").value, show = $("show").value;
  const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = fold($("q").value.trim());
  const movies = all().filter(m => (show === "all" || (show === "seen") === !!seenOn(m)) &&
    (!q || fold(`${m.title} ${m.director} ${m.camera}`).includes(q)) && (!only || m.group === only));
  const list = $("list"); list.textContent = ""; sections = [];
  const section = (name, ms) => {
    const out = el("small"); sections.push({ out, movies: ms });
    list.append(el("h3", {}, name, out), el("ul", {}, ...ms.map(ticket)));
  };
  const byKey = f => movies.reduce((g, m) => { const k = f(m); if (!g.has(k)) g.set(k, []); g.get(k).push(m); return g; }, new Map());
  if (view === "priority") {
    for (const [tier, ms] of byKey(m => m.tier)) {
      list.append(el("h2", { textContent: tier }));
      section(tier === "Worth a rewatch" ? "Not counted on the marquee" : "Best ranked first", [...ms].sort(byRank));
    }
  } else if (view === "genre") {
    [...byKey(m => m.group)].sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([k, ms]) => section(k, ms.sort(byRank)));
  } else if (view === "decade") {
    [...byKey(m => Math.floor(m.year / 10) * 10)].sort((a, b) => a[0] - b[0])
      .forEach(([d, ms]) => section(d + "s", ms.sort((a, b) => a.year - b.year)));
  } else {
    const f = view === "director" ? "director" : "camera", one = [];
    [...byKey(m => m[f] || "Not listed")].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .forEach(([k, ms]) => ms.length > 1 ? section(k, ms.sort((a, b) => a.year - b.year)) : one.push(...ms));
    if (one.length) section("One movie each", one.sort((a, b) => a.title.localeCompare(b.title)));
  }
  if (!movies.length) {
    list.append(el("p", { className: "empty", textContent: q ? "That is not on your list." : "Nothing here yet. Tear a ticket and it will show up." }));
    if (q) list.append(el("button", { className: "brass", type: "button", textContent: "Look it up and add it", onclick: () => {
      const text = $("q").value.trim(); $("addBox").open = true; $("findQ").value = text; lookUp(text);
      $("addBox").scrollIntoView();
    } }));
  }
  counts(); marquee();
}

/* ---------- pick for me ---------- */
let lastPick = null;
function pick() {
  const max = +$("maxT").value, out = $("pick"); out.textContent = "";
  const pool = all().filter(m => !m.rewatch && !seenOn(m) && (m.mins || 0) <= max && !($("noScare").checked && m.scare));
  const fresh = pool.filter(m => m.id !== lastPick), from = fresh.length ? fresh : pool;
  if (!from.length) { out.append(el("p", { textContent: "Nothing left that fits. Give yourself more time or allow the scary ones." })); return; }
  const m = from[Math.floor(Math.random() * from.length)]; lastPick = m.id;
  const card = el("div", { className: "card" }, el("b", { textContent: m.title }),
    el("p", { textContent: [m.year, showMins(m.mins)].filter(Boolean).join(", ") + (m.director ? ". " + m.director : "") }));
  if (m.look) card.append(el("p", { textContent: m.look }));
  if (m.scare) card.append(el("p", { textContent: "Heads up: " + m.scare.charAt(0).toLowerCase() + m.scare.slice(1) + "." }));
  card.style.setProperty("--c", `var(--${m.color})`);
  out.append(card);
}
$("pickBtn").onclick = () => { pick(); $("picker").showModal(); };
$("again").onclick = $("maxT").onchange = $("noScare").onchange = pick;
$("close").onclick = () => $("picker").close();
$("picker").onclick = e => { if (e.target === $("picker")) $("picker").close(); };

/* ---------- box office ---------- */
const say = t => { $("msg").textContent = t; };
function warn() { if (!canSave) say("This browser is blocking storage, so checkmarks will not be kept. Turn off private browsing and reload."); }
/* Movie lookup: Wikidata is free, needs no account, and allows requests straight from a web page. */
const WD = "https://www.wikidata.org/w/api.php?format=json&origin=*&";
async function wd(params) {
  const r = await fetch(WD + new URLSearchParams(params), { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(r.status);
  const d = await r.json(); if (d.error) throw new Error(d.error.code); return d;
}
const vals = (e, p) => {
  const c = (e.claims && e.claims[p]) || [], best = c.filter(x => x.rank === "preferred");
  return (best.length ? best : c.filter(x => x.rank !== "deprecated")).map(x => x.mainsnak.datavalue && x.mainsnak.datavalue.value).filter(Boolean);
};
const label = e => e && e.labels ? ((e.labels.en || e.labels.mul || {}).value || "") : "";
const GENRE_TESTS = [["Musicals", /musical/], ["Sci-fi", /science fiction|cyberpunk|dystopia/], ["War and history", /war film|historical|biograph|epic film/],
  ["Crime", /crime|gangster|heist|mafia/], ["Action and adventure", /action|adventure|western|martial|superhero|spy/],
  ["Comedy", /comedy|parody|satir|mockumentary/], ["Romance", /romance|romantic/], ["Mystery and suspense", /thriller|mystery|suspense|noir/], ["Drama", /drama/]];

async function findMovies(text) {
  const films = ["Q11424", "Q24869", "Q202866", "Q29168811"].map(q => "P31=" + q).join("|");
  // Ask twice (best text match, and most linked-to) so that well-known films are not missed.
  const searches = await Promise.all(["relevance", "incoming_links_desc"].map(srsort =>
    wd({ action: "query", list: "search", srsearch: `${text} haswbstatement:${films}`, srlimit: "15", srsort })));
  const ids = [...new Set(searches.flatMap(s => s.query.search.map(x => x.title)))];
  if (!ids.length) return [];
  // Exact title first, then whichever film has the most Wikipedia articles.
  const bare = t => norm(t.replace(/^(the|a) /i, ""));
  const brief = (await wd({ action: "wbgetentities", ids: ids.join("|"), props: "labels|sitelinks", languages: "en|mul" })).entities;
  const exact = e => (bare(label(e)) === bare(text) ? 1 : 0);
  const fame = e => Object.keys(e.sitelinks || {}).length;
  const best = ids.filter(i => brief[i] && label(brief[i]))
    .sort((a, b) => exact(brief[b]) - exact(brief[a]) || fame(brief[b]) - fame(brief[a])).slice(0, 5);
  if (!best.length) return [];
  const got = (await wd({ action: "wbgetentities", ids: best.join("|"), props: "labels|claims", languages: "en|mul" })).entities;
  const films2 = best.map(i => got[i]);
  const refs = [...new Set(films2.flatMap(e => ["P57", "P344", "P136"].flatMap(p => vals(e, p).map(v => v.id))))].slice(0, 50);
  const names = refs.length ? (await wd({ action: "wbgetentities", ids: refs.join("|"), props: "labels", languages: "en|mul" })).entities : {};
  const named = (e, p) => vals(e, p).map(v => label(names[v.id])).filter(Boolean);
  return films2.map(e => {
    const years = vals(e, "P577").map(v => +v.time.slice(1, 5)).filter(Boolean);
    const time = vals(e, "P2047").find(v => v.unit.endsWith("/Q7727"));
    const genres = named(e, "P136").join(", ").toLowerCase();
    const hit = GENRE_TESTS.find(([, re]) => re.test(genres));
    return { title: label(e), year: years.length ? Math.min(...years) : 0, mins: time ? Math.round(+time.amount) : 0,
      director: named(e, "P57").slice(0, 2).join(" and "), camera: named(e, "P344").slice(0, 2).join(" and "),
      genre: hit ? hit[0] : "", scare: /horror|slasher/.test(genres) ? "Listed as horror" : "", porn: /porn/.test(genres) };
  }).filter(m => m.year && !m.porn);
}

function addMovie(found) {
  const { porn, ...m } = found;
  const there = all().find(x => same(x, m));
  if (there) { $("found").textContent = `${there.title} is already on your list.`; return; }
  state.added.push({ id: `${m.title} (${m.year || "no year"})`, ...m });
  save(); $("findForm").reset(); $("q").value = ""; $("show").value = "all"; only = ""; legend(); draw(); warn();
  $("found").textContent = `Added ${m.title}${m.scare ? ". Heads up, it is listed as horror" : ""}. It is under "Added by you".`;
}

let searchNo = 0;
async function lookUp(text) {
  const out = $("found"), mine = ++searchNo;
  out.textContent = "Looking it up…";
  let hits;
  try { hits = await findMovies(text); }
  catch (e) { hits = null; }
  if (mine !== searchNo) return;
  out.textContent = "";
  if (!hits || !hits.length) {
    out.append(el("p", { textContent: hits ? "No film found with that name. Check the spelling, or add just the title." : "The lookup is not answering. Try again in a minute, or add just the title." }),
      el("button", { className: "brass", type: "button", textContent: "Add just the title", onclick: () =>
        addMovie({ title: text, year: 0, mins: 0, director: "", camera: "", genre: "", scare: "" }) }));
    return;
  }
  out.append(el("p", { textContent: "Tap the one you mean." }), ...hits.map(m =>
    el("button", { className: "hit", type: "button", onclick: () => addMovie(m) },
      el("b", { textContent: m.title }), el("span", { textContent: [m.year, showMins(m.mins), m.director].filter(Boolean).join(", ") }))));
}
$("findForm").onsubmit = e => { e.preventDefault(); const t = $("findQ").value.trim(); if (t) lookUp(t); };

$("copy").onclick = async () => {
  const text = JSON.stringify(state);
  try { await navigator.clipboard.writeText(text); say("Backup copied. Paste it somewhere safe, like your notes app."); }
  catch (e) { $("paste").value = text; $("paste").select(); say("Copy the text in the box above."); }
};
$("restore").onclick = () => {
  let d; try { d = JSON.parse($("paste").value); } catch (e) { d = null; }
  if (!isObj(d) || !isObj(d.seen)) { say("That is not a complete backup. Copy it again and paste all of it."); return; }
  if (!confirm("Replace the checkmarks and notes on this device with the backup?")) return;
  state = clean(d); tidy(); save(); lastTap = null; $("paste").value = ""; draw(); tab(); say("Backup restored."); warn();
};

let timer; $("q").oninput = () => { clearTimeout(timer); timer = setTimeout(draw, 120); };
$("view").onchange = $("show").onchange = draw;

/* ---------- tabs ---------- */
function tab() {
  const onReel = location.hash === "#reel";
  $("watch").hidden = onReel; $("reel").hidden = !onReel;
  $("tabReel").toggleAttribute("aria-current", onReel); $("tabList").toggleAttribute("aria-current", !onReel);
  onReel ? reel() : draw();
}
for (const [id, hash] of [["tabList", ""], ["tabReel", "#reel"]])
  $(id).onclick = e => { e.preventDefault(); history.replaceState(null, "", hash || location.pathname); tab(); };
addEventListener("hashchange", tab);
addEventListener("resize", marquee);
legend();
draw();
tab();
if (document.fonts) document.fonts.ready.then(marquee);
