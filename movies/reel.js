"use strict";
// The "Your reel" tab: what you have seen, and a few things worth knowing about it.
function reel() {
  const box = $("reel"); box.textContent = "";
  const list = all(), seen = list.filter(seenOn), left = list.filter(m => !m.rewatch && !seenOn(m));
  const hours = ms => Math.round(ms.reduce((n, m) => n + (m.mins || 0), 0) / 60);
  const timed = seen.filter(m => m.mins);
  const head = t => box.append(el("h2", { textContent: t }));
  const note = t => box.append(el("p", { className: "note", textContent: t }));

  head("The numbers");
  const stat = (big, words) => el("div", {}, el("b", { textContent: big }), el("span", { textContent: words }));
  const longest = [...timed].sort((a, b) => b.mins - a.mins)[0];
  box.append(el("div", { className: "stats" },
    stat(seen.length, seen.length === 1 ? "movie seen" : "movies seen"),
    stat(hours(seen) + "h", "in the dark so far"),
    stat(timed.length ? showMins(Math.round(timed.reduce((n, m) => n + m.mins, 0) / timed.length)) : "0m", "average length"),
    stat(seen.filter(m => m.top).length + " of " + list.filter(m => m.top).length, "IMDb Top 250 picks"),
    stat(hours(left) + "h", "of movies still to enjoy")));
  if (longest) note(`Your longest so far is ${longest.title}, at ${showMins(longest.mins)}.`);

  head("Ticket stubs");
  if (!seen.length) note("Tear a ticket on the watchlist and it lands here.");
  else {
    const when = m => typeof seenOn(m) === "string" ? seenOn(m) : "";
    box.append(el("div", { className: "stubs" }, ...[...seen].sort((a, b) => when(b).localeCompare(when(a))).map(m => {
      const s = el("div", {}, el("b", { textContent: m.title }), el("span", { textContent: when(m) ? day(when(m)) : "Before opening night" }));
      s.style.setProperty("--c", `var(--${m.color})`); return s;
    })));
  }

  head("The film strip");
  note("One frame per movie, by decade. Frames light up as you watch. Tap one for its name.");
  const out = el("p", { className: "framename", textContent: "" }); out.setAttribute("aria-live", "polite");
  const decades = new Map();
  list.filter(m => m.year && !m.rewatch).sort((a, b) => a.year - b.year).forEach(m => {
    const d = Math.floor(m.year / 10) * 10; decades.set(d, [...(decades.get(d) || []), m]);
  });
  decades.forEach((ms, d) => box.append(el("div", { className: "decade" }, el("span", { textContent: d + "s" }),
    el("div", { className: "strip" }, ...ms.map(m => {
      const f = el("button", { type: "button", className: seenOn(m) ? "lit" : "",
        onclick: () => { out.textContent = `${m.title} (${m.year})${seenOn(m) ? ", seen" : ""}`; } });
      f.setAttribute("aria-label", m.title + (seenOn(m) ? ", seen" : ", not seen")); return f;
    })))));
  box.append(out);

  const meters = (title, words, key, min, max) => {
    const g = new Map();
    list.filter(m => !m.rewatch || seenOn(m)).forEach(m => { if (m[key]) g.set(m[key], [...(g.get(m[key]) || []), m]); });
    const rows = [...g].filter(([, ms]) => ms.length >= min)
      .map(([name, ms]) => ({ name, n: ms.length, got: ms.filter(seenOn).length, next: ms.filter(m => !seenOn(m)).sort(byRank)[0] }))
      .sort((a, b) => b.got - a.got || b.n - a.n || a.name.localeCompare(b.name)).slice(0, max);
    head(title); note(words);
    box.append(el("div", { className: "meters" }, ...rows.map(r => {
      const fill = el("i"); fill.style.width = 100 * r.got / r.n + "%";
      return el("div", {}, el("b", { textContent: r.name }), el("span", { textContent: `${r.got} of ${r.n}` }),
        el("div", { className: "meter" }, fill),
        el("small", { textContent: r.next ? "Next: " + r.next.title : "All seen" }));
    })));
  };
  meters("Your directors", "The names that come up most on your list.", "director", 3, 8);
  meters("Behind the camera", "Cinematographers you will start to recognize.", "camera", 3, 6);
  meters("Genres", "Where your watching leans.", "group", 1, 12);

  head("Double features");
  note("Each pair unlocks its story once you have seen both.");
  const find = t => list.find(m => m.title === t);
  const pairs = DOUBLE_FEATURES.map(([a, b, why]) => ({ ms: [find(a), find(b)], why })).filter(p => p.ms.every(Boolean))
    .map(p => ({ ...p, got: p.ms.filter(seenOn).length })).sort((a, b) => b.got - a.got);
  box.append(el("div", { className: "pairs" }, ...pairs.map(p =>
    el("div", { className: p.got === 2 ? "open" : "" },
      el("b", { textContent: `${p.ms[0].title} + ${p.ms[1].title}` }),
      el("span", { textContent: p.got === 2 ? p.why : p.got === 1 ? "Halfway. Watch " + p.ms.find(m => !seenOn(m)).title + " to unlock." : "Locked." })))));
}
