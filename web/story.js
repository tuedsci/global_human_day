/* The Global Human Day - chart rendering and scroll interactions (D3). */

const CAT_COLOR = {
  "Somatic maintenance": "#0072B2",
  "Experience oriented": "#56B4E9",
  "Deliberate neural restructuring": "#9AD0F0",
  "Food provision": "#E69F00",
  "Maintenance of surroundings": "#009E73",
  "Technosphere modification": "#D55E00",
  "Nonfood provision": "#F0E442",
  "Organization": "#CC79A7",
};
const GRAND_COLOR = {
  "Directed at ourselves": "#38bdf8",
  "Altering the external world": "#E69F00",
  "Organization & movement": "#CC79A7",
};
const ACCENT = "#fbbf24";
// display order for the day (kept stable across scenes)
const CAT_ORDER = [
  "Somatic maintenance", "Experience oriented", "Deliberate neural restructuring",
  "Organization", "Food provision", "Maintenance of surroundings",
  "Technosphere modification", "Nonfood provision",
];

/* ---------- shared UI ---------- */
const progress = document.getElementById("progress");
const topbar = document.getElementById("topbar");
window.addEventListener("scroll", () => {
  const h = document.documentElement;
  progress.style.width = `${(h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100}%`;
  if (topbar) topbar.classList.toggle("scrolled", h.scrollTop > 8);
}, { passive: true });

const io = new IntersectionObserver(
  es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add("visible"); }),
  { threshold: 0.15 });
document.querySelectorAll(".scene, .chapter-break").forEach(s => io.observe(s));

/* ---------- chapter scroll-spy nav ---------- */
const CHAPTER_OF = {
  "hero": 0, "kpis": 0, "whole": 0, "grand-scene": 0,
  "universal-scene": 1, "sleep-scene": 1, "marchetti-scene": 1,
  "divergence-scene": 2, "income-scatter-scene": 2, "growingup-scene": 2, "paidunpaid-scene": 2, "gender-scene": 2,
  "enjoyment-scene": 3, "discovery": 3, "wrap": 3,
  "method-scene": 4,
};
const navLinks = Array.from(document.querySelectorAll("#chapter-nav a"));
function setChapter(ch) {
  navLinks.forEach(a => a.classList.toggle("active", +a.dataset.ch === ch));
}
const spy = new IntersectionObserver(es => {
  es.forEach(e => {
    if (!e.isIntersecting) return;
    const ch = e.target.dataset.ch !== undefined ? +e.target.dataset.ch : CHAPTER_OF[e.target.id];
    if (ch !== undefined) setChapter(ch);
  });
}, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
document.querySelectorAll(".scene, .chapter-break").forEach(s => spy.observe(s));

/* mobile hamburger toggle */
const navToggle = document.getElementById("nav-toggle");
const chapterNav = document.getElementById("chapter-nav");
function closeMenu() {
  if (!chapterNav) return;
  chapterNav.classList.remove("open");
  if (navToggle) navToggle.setAttribute("aria-expanded", "false");
}
if (navToggle && chapterNav) {
  navToggle.addEventListener("click", e => {
    e.stopPropagation();
    const open = chapterNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  navLinks.forEach(a => a.addEventListener("click", closeMenu));
  document.addEventListener("click", e => {
    if (chapterNav.classList.contains("open") && !e.target.closest("#topbar")) closeMenu();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
}

function observeOnce(el, cb, threshold = 0.4) {
  const o = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { cb(); o.disconnect(); }
  }), { threshold });
  o.observe(el);
}

const tip = document.getElementById("tooltip");
function showTip(html, e) { tip.innerHTML = html; tip.style.opacity = 1; moveTip(e); }
function moveTip(e) {
  const pad = 14; let x = e.clientX + pad, y = e.clientY + pad;
  const r = tip.getBoundingClientRect();
  if (x + r.width > innerWidth) x = e.clientX - r.width - pad;
  if (y + r.height > innerHeight) y = e.clientY - r.height - pad;
  tip.style.left = `${x}px`; tip.style.top = `${y}px`;
}
function hideTip() { tip.style.opacity = 0; }

/* ---------- load data ---------- */
Promise.all([
  d3.csv("data/kpis.csv", d => ({ order: +d.order, value: +d.value, suffix: d.suffix, label: d.label, note: d.note })),
  d3.csv("data/global_day.csv", d => ({ subcategory: d.subcategory, category: d.category, grand: d.grand, hours: +d.hoursPerDay, share: +d.share_pct })),
  d3.csv("data/categories.csv", d => ({ category: d.category, grand: d.grand, hours: +d.hoursPerDay, share: +d.share_pct })),
  d3.csv("data/grand.csv", d => ({ grand: d.grand, hours: +d.hoursPerDay, share: +d.share_pct })),
  d3.csv("data/regions_day.csv", d => ({ continent: d.continent, category: d.category, hours: +d.hoursPerDay })),
  d3.csv("data/variability.csv", d => ({ subcategory: d.subcategory, category: d.category, global: +d.global_hours, min: +d.min_cont, max: +d.max_cont, range: +d.range, cv: +d.cv })),
  d3.csv("data/summary.csv", d => ({ metric: d.metric, value: +d.value })),
  d3.csv("data/gender_day.csv", d => ({ worktype: d.worktype, men: +d.men, women: +d.women })),
  d3.csv("data/sleep_compare.csv", d => ({ source: d.source, label: d.label, hours: +d.hours, note: d.note })),
  d3.csv("data/enjoyment.csv", d => ({ rank: +d.rank, activity: d.activity, category: d.category, hours: +d.hours })),
  d3.csv("data/paid_unpaid.csv", d => ({ activity: d.activity, paid: +d.paid, unpaid: +d.unpaid, total: +d.total, unpaidShare: +d.unpaid_share })),
  d3.csv("data/growing_up.csv", d => ({ age: +d.age, group: d.group, hours: +d.hours })),
  d3.csv("data/country_income.csv", d => ({ iso: d.countryISO3, country: d.country, continent: d.continent, gdp: +d.gdp, pop: +d.pop, category: d.category, hours: +d.hours })),
]).then(([kpis, gday, cats, grand, regions, variability, summary,
          gender, sleepCompare, enjoyment, paidUnpaid, growingUp, countryIncome]) => {
  drawKPIs(kpis);
  drawClock(cats);
  drawGrand(grand);
  drawUniversal(gday, variability);
  drawDivergence(regions);
  drawIncomeScatter(countryIncome);
  drawGrowingUp(growingUp);
  drawPaidUnpaid(paidUnpaid);
  drawDiscovery(summary);
  drawSleepCompare(sleepCompare);
  drawMarchetti(variability);
  drawGender(gender);
  drawEnjoyment(enjoyment);
}).catch(err => {
  console.error("Data load failed:", err);
  const fileProto = location.protocol === "file:";
  const msg = fileProto
    ? "This page was opened directly from disk (file://), so the browser blocks loading the data files. Run a local server instead: open a terminal in THIS folder and run  python -m http.server 8150  then visit http://localhost:8150/"
    : "Could not load the data/*.csv files. Make sure the server's root is THIS project folder (the one containing index.html and the data/ folder). Current page URL: " + location.href;
  document.querySelectorAll(".chart").forEach(c => {
    c.innerHTML = '<div style="max-width:36em;color:#f87171;font-size:14px;text-align:center;line-height:1.5">'
      + msg + "</div>";
  });
});

function catColor(c) { return CAT_COLOR[c] || "#888"; }

/* ---------- KPI band ---------- */
function drawKPIs(kpis) {
  const grid = d3.select("#kpi-grid");
  const cards = grid.selectAll("div.kpi").data(kpis.sort((a, b) => a.order - b.order)).join("div").attr("class", "kpi");
  cards.append("div").attr("class", "num").text("0");
  cards.append("div").attr("class", "lab").text(d => d.label);
  cards.append("div").attr("class", "note").text(d => d.note);
  observeOnce(document.getElementById("kpis"), () => {
    grid.selectAll(".num").each(function (d) {
      const node = d3.select(this), dec = d.value % 1 !== 0 ? 1 : 0;
      node.transition().duration(1400).tween("t", () => {
        const i = d3.interpolateNumber(0, d.value);
        return t => node.text(`${i(t).toFixed(dec)}${d.suffix || ""}`);
      });
    });
  });
}

/* ---------- Scene: 24-hour radial clock by category ---------- */
function drawClock(cats) {
  const data = CAT_ORDER.map(c => cats.find(x => x.category === c)).filter(Boolean);
  const W = 880, H = 540, cx = W / 2, cy = H / 2, rInner = 118, rOuter = 200;
  const svg = mkSvg("#clock", W, H, "Donut chart: the average global day split into eight activity categories, from somatic maintenance (largest) to nonfood provision.");
  const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

  const pie = d3.pie().value(d => d.hours).sort(null).startAngle(0).endAngle(2 * Math.PI);
  const arcs = pie(data);

  const slices = g.selectAll("path.slice").data(arcs).join("path").attr("class", "slice")
    .attr("fill", d => catColor(d.data.category)).attr("stroke", "#0c1018").attr("stroke-width", 1)
    .attr("d", d3.arc().innerRadius(rInner).outerRadius(rInner))
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.data.category}</div><div class="t-val">${d.data.hours.toFixed(2)} h</div><div>${d.data.share.toFixed(0)}% of the day</div>`, e))
    .on("mouseout", hideTip);
  slices.transition().duration(1100).delay((d, i) => i * 90)
    .attrTween("d", d => { const i = d3.interpolate(rInner, rOuter); return t => d3.arc().innerRadius(rInner).outerRadius(i(t)).padAngle(0.006).cornerRadius(2)(d); });

  // outside labels for EVERY category, with leader lines + vertical de-collision
  const labelX = rOuter + 34, blockH = 30, maxY = H / 2 - 16;
  const items = arcs.map(d => {
    const a = (d.startAngle + d.endAngle) / 2;
    return { d, a, side: Math.sin(a) >= 0 ? 1 : -1, cy0: -Math.cos(a) * (rOuter + 14) };
  });
  [1, -1].forEach(side => {
    const grp = items.filter(it => it.side === side).sort((p, q) => p.cy0 - q.cy0);
    grp.forEach((it, i) => { it.ly = i === 0 ? it.cy0 : Math.max(it.cy0, grp[i - 1].ly + blockH); });
    const over = grp.length ? grp[grp.length - 1].ly - maxY : 0;
    if (over > 0) grp.forEach(it => { it.ly -= over; });
    grp.forEach(it => { it.lx = it.side * labelX; });
  });

  const lab = g.selectAll("g.arc-label").data(items).join("g").attr("class", "arc-label").attr("opacity", 0);
  lab.transition().delay(850).duration(500).attr("opacity", 1);
  lab.append("polyline").attr("fill", "none").attr("stroke", "#3a4553").attr("stroke-width", 1)
    .attr("points", it => {
      const p0 = [Math.sin(it.a) * (rOuter + 2), -Math.cos(it.a) * (rOuter + 2)];
      const p1 = [it.side * (rOuter + 22), it.ly];
      const p2 = [it.lx - it.side * 6, it.ly];
      return [p0, p1, p2].map(p => p.join(",")).join(" ");
    });
  const txt = lab.append("text").attr("text-anchor", it => it.side === 1 ? "start" : "end")
    .attr("transform", it => `translate(${it.lx},${it.ly})`);
  txt.append("tspan").attr("class", "name").attr("x", 0).attr("dy", "-0.1em")
    .attr("fill", it => catColor(it.d.data.category)).text(it => it.d.data.category);
  txt.append("tspan").attr("x", 0).attr("dy", "1.2em").attr("fill", "#97a3b4")
    .text(it => `${it.d.data.hours.toFixed(1)} h`);

  g.append("text").attr("class", "center-num").attr("text-anchor", "middle").attr("dy", "-0.05em").attr("fill", ACCENT).text("24 h");
  g.append("text").attr("class", "center-sub").attr("text-anchor", "middle").attr("dy", "1.7em").text("one human day");
}

/* ---------- Scene: three grand groupings ---------- */
function drawGrand(grand) {
  const order = ["Directed at ourselves", "Organization & movement", "Altering the external world"];
  const data = order.map(gname => grand.find(x => x.grand === gname)).filter(Boolean);
  const m = { l: 8, r: 8 }, w = 760, h = 96;
  const svg = mkSvg("#grand", w, h, "Stacked bar: the day in three groups - 77% directed at ourselves, 14% altering the external world, 9% organization and movement.");
  const total = d3.sum(data, d => d.hours);
  const x = d3.scaleLinear().domain([0, total]).range([m.l, w - m.r]);
  let acc = 0; const segs = data.map(d => { const s = { ...d, x0: acc, x1: acc + d.hours }; acc += d.hours; return s; });

  const g = svg.append("g");
  g.selectAll("rect").data(segs).join("rect")
    .attr("y", 20).attr("height", 44).attr("rx", 4)
    .attr("x", d => x(d.x0)).attr("fill", d => GRAND_COLOR[d.grand]).attr("width", 0)
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.grand}</div><div class="t-val">${d.hours.toFixed(2)} h</div><div>${d.share.toFixed(0)}% of the day</div>`, e))
    .on("mouseout", hideTip)
    .transition().duration(1000).delay((d, i) => i * 160).attr("width", d => x(d.x1) - x(d.x0) - 3);

  g.selectAll("text.pct").data(segs).join("text").attr("class", "pct")
    .attr("x", d => (x(d.x0) + x(d.x1)) / 2).attr("y", 46).attr("dy", "0.35em").attr("text-anchor", "middle")
    .attr("fill", "#0c1018").attr("font-weight", 800).attr("font-size", 16).attr("opacity", 0).text(d => `${d.share.toFixed(0)}%`)
    .transition().delay(700).duration(500).attr("opacity", d => x(d.x1) - x(d.x0) > 40 ? 1 : 0);

  // labels alternate above / below the bar for consecutive segments so narrow
  // neighbors don't overlap; right-hand segments anchor to their right edge
  const rightSide = d => x(d.x0) > w * 0.55;
  g.selectAll("text.lab").data(segs).join("text").attr("class", "lab")
    .attr("text-anchor", d => rightSide(d) ? "end" : "start")
    .attr("x", d => rightSide(d) ? x(d.x1) - 3 : x(d.x0))
    .attr("y", (d, i) => i % 2 === 0 ? 12 : 84)
    .attr("fill", d => GRAND_COLOR[d.grand]).attr("font-size", 12.5).attr("font-weight", 600)
    .text(d => `${d.grand} - ${d.hours.toFixed(1)}h`);
}

/* ---------- Scene: the universal (ranked subcategories + variability) ---------- */
function drawUniversal(gday, variability) {
  const rows = gday.slice().sort((a, b) => b.hours - a.hours);
  const m = { top: 6, right: 54, bottom: 24, left: 168 }, w = 760, barH = 25;
  const h = rows.length * barH + m.top + m.bottom;
  const svg = mkSvg("#universal", w, h, "Ranked bar chart of the 24 activity subcategories by hours per day; sleep and bedrest is by far the largest.");
  const x = d3.scaleLinear().domain([0, d3.max(rows, d => d.hours)]).range([m.left, w - m.right]);
  const y = d3.scaleBand().domain(rows.map(d => d.subcategory)).range([m.top, h - m.bottom]).padding(0.22);
  const cv = new Map(variability.map(v => [v.subcategory, v]));
  const g = svg.append("g");

  g.selectAll("rect").data(rows).join("rect")
    .attr("x", m.left).attr("y", d => y(d.subcategory)).attr("height", y.bandwidth())
    .attr("fill", d => catColor(d.category)).attr("width", 0)
    .on("mousemove", (e, d) => { const v = cv.get(d.subcategory);
      showTip(`<div class="t-title">${d.subcategory}</div><div class="t-val">${d.hours.toFixed(2)} h</div>${v ? `<div>across continents: ${v.min.toFixed(2)}-${v.max.toFixed(2)}h</div>` : ""}`, e); })
    .on("mouseout", hideTip)
    .transition().duration(800).delay((d, i) => i * 30).attr("width", d => x(d.hours) - m.left);

  g.selectAll("text.lbl").data(rows).join("text").attr("class", "lbl")
    .attr("x", m.left - 8).attr("y", d => y(d.subcategory) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#97a3b4").attr("font-size", 11.5).text(d => d.subcategory);
  g.selectAll("text.val").data(rows).join("text").attr("class", "val")
    .attr("x", d => x(d.hours) + 6).attr("y", d => y(d.subcategory) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#f2f5fa").attr("font-size", 11.5).attr("opacity", 0).text(d => `${d.hours.toFixed(2)}h`)
    .transition().duration(500).delay((d, i) => 300 + i * 30).attr("opacity", 1);
}

/* ---------- Scene: regional divergence (interactive) ---------- */
function drawDivergence(regions) {
  const ORDER = ["Africa", "Americas", "Asia", "Europe", "Oceania"];
  const conts = ORDER.filter(c => regions.some(r => r.continent === c));
  const controls = d3.select("#divergence-controls");
  const readout = d3.select("#divergence-readout");
  const active = new Set(conts);               // start with all continents selected
  const w = 760, m = { top: 12, right: 18, bottom: 30, left: 86 }, rowStep = 54;

  controls.selectAll("button").data(conts).join("button").text(d => d)
    .classed("active", d => active.has(d))
    .style("background", d => active.has(d) ? ACCENT : null)
    .style("color", d => active.has(d) ? "#0c1018" : null)
    .on("click", function (e, c) {
      if (active.has(c) && active.size === 1) return;   // keep at least one
      if (active.has(c)) active.delete(c); else active.add(c);
      d3.select(this).classed("active", active.has(c))
        .style("background", active.has(c) ? ACCENT : null)
        .style("color", active.has(c) ? "#0c1018" : null);
      render();
    });

  function textColor(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return lum > 150 ? "#12161c" : "#fff";
  }
  function dayFor(cont) {
    let acc = 0;
    return CAT_ORDER.map(cat => {
      const rec = regions.find(r => r.continent === cont && r.category === cat);
      const hours = rec ? rec.hours : 0;
      const s = { category: cat, hours, x0: acc, x1: acc + hours };
      acc += hours;
      return s;
    });
  }

  function render() {
    const sel = conts.filter(c => active.has(c));
    d3.select("#divergence").selectAll("*").remove();
    const h = m.top + sel.length * rowStep + m.bottom;
    const svg = mkSvg("#divergence", w, h, "Stacked bars comparing the 24-hour day across the selected continents by activity category.");
    const g = svg.append("g");
    const x = d3.scaleLinear().domain([0, 24]).range([m.left, w - m.right]);
    const y = d3.scaleBand().domain(sel).range([m.top, m.top + sel.length * rowStep]).padding(0.3);
    const barH = y.bandwidth();
    const axisY = m.top + sel.length * rowStep;

    g.append("g").attr("class", "axis").attr("transform", `translate(0,${axisY})`)
      .call(d3.axisBottom(x).tickValues([0, 6, 12, 18, 24]).tickFormat(d => `${d}h`));

    sel.forEach(cont => {
      const segs = dayFor(cont);
      const row = g.append("g");
      // region label
      g.append("text").attr("x", m.left - 12).attr("y", y(cont) + barH / 2).attr("dy", "0.35em")
        .attr("text-anchor", "end").attr("fill", "#e7ecf3").attr("font-size", 13).attr("font-weight", 600)
        .text(cont);
      // stacked segments
      row.selectAll("rect").data(segs).join("rect")
        .attr("y", y(cont)).attr("height", barH).attr("rx", 2)
        .attr("x", d => x(d.x0)).attr("width", 0).attr("fill", d => catColor(d.category))
        .on("mousemove", (e, d) => showTip(`<div class="t-title">${cont} &middot; ${d.category}</div><div class="t-val">${d.hours.toFixed(2)} h</div>`, e))
        .on("mouseout", hideTip)
        .transition().duration(650).attr("width", d => Math.max(0, x(d.x1) - x(d.x0) - 1));
      // in-segment data labels where wide enough
      row.selectAll("text.dl").data(segs.filter(d => x(d.x1) - x(d.x0) > 30)).join("text")
        .attr("class", "dl").attr("x", d => (x(d.x0) + x(d.x1)) / 2).attr("y", y(cont) + barH / 2)
        .attr("dy", "0.35em").attr("text-anchor", "middle").attr("pointer-events", "none")
        .attr("font-size", 11).attr("font-weight", 600).attr("fill", d => textColor(catColor(d.category)))
        .attr("opacity", 0).text(d => d.hours.toFixed(1))
        .transition().delay(450).duration(300).attr("opacity", 1);
    });

    // comparative readout
    const foods = sel.map(c => ({ c, h: dayFor(c).find(s => s.category === "Food provision").hours }));
    if (sel.length >= 2) {
      const lo = foods.reduce((a, b) => b.h < a.h ? b : a);
      const hi = foods.reduce((a, b) => b.h > a.h ? b : a);
      readout.html(`Food provision runs from <strong>${lo.h.toFixed(2)}h</strong> in ${lo.c} to <strong>${hi.h.toFixed(2)}h</strong> in ${hi.c} &mdash; while somatic maintenance barely moves.`);
    } else {
      const c = sel[0], segs = dayFor(c);
      const food = segs.find(s => s.category === "Food provision").hours;
      const tech = segs.find(s => s.category === "Technosphere modification").hours;
      readout.html(`In <strong>${c}</strong>, food provision takes <strong>${food.toFixed(2)}h</strong> and building the technosphere <strong>${tech.toFixed(2)}h</strong> a day.`);
    }
  }
  render();
}

/* ---------- Scene: discovery ---------- */
function drawDiscovery(summary) {
  const S = new Map(summary.map(d => [d.metric, d.value]));
  const mins = S.get("build_power_min"), hrs = S.get("build_power_hours"), pct = S.get("build_power_pct");
  const el = d3.select("#discovery-stat");
  const num = el.select(".stat");
  observeOnce(document.getElementById("discovery"), () => {
    num.transition().duration(1500).tween("t", () => {
      const i = d3.interpolateNumber(0, mins);
      return t => num.text(`${Math.round(i(t))} min`);
    });
  });
  el.select(".stat-sub").html(`is all humanity spends, per person per day, <strong>building and powering the entire physical world</strong> - just ${hrs.toFixed(1)} hours (${pct.toFixed(1)}%) on technosphere, energy and materials combined.`);
}

/* ---------- Scene: sleep survey vs wearable ---------- */
function drawSleepCompare(rows) {
  const m = { top: 16, right: 60, bottom: 28, left: 150 }, w = 720, h = 150;
  const svg = mkSvg("#sleep-compare", w, h, "Bar comparison: self-reported sleep about 9.1 hours versus wearable-measured sleep about 7.5 hours.");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, 10]).range([m.left, w - m.right]);
  const y = d3.scaleBand().domain(rows.map(d => d.label)).range([m.top, h - m.bottom]).padding(0.35);
  const color = d => d.source === "survey" ? "#56B4E9" : ACCENT;
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).tickValues([0, 2, 4, 6, 8, 10]).tickFormat(d => `${d}h`));

  g.selectAll("rect").data(rows).join("rect")
    .attr("x", m.left).attr("y", d => y(d.label)).attr("height", y.bandwidth()).attr("rx", 3)
    .attr("fill", color).attr("width", 0)
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.label}</div><div class="t-val">${d.hours.toFixed(1)} h</div><div>${d.note}</div>`, e))
    .on("mouseout", hideTip)
    .transition().duration(900).delay((d, i) => i * 200).attr("width", d => x(d.hours) - m.left);

  g.selectAll("text.lbl").data(rows).join("text").attr("class", "lbl")
    .attr("x", m.left - 10).attr("y", d => y(d.label) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#97a3b4").attr("font-size", 12).text(d => d.label);
  g.selectAll("text.val").data(rows).join("text").attr("class", "val")
    .attr("x", d => x(d.hours) + 8).attr("y", d => y(d.label) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#f2f5fa").attr("font-size", 14).attr("font-weight", 700).attr("opacity", 0)
    .text(d => `${d.hours.toFixed(1)} h`).transition().delay(600).duration(500).attr("opacity", 1);

  const gap = (rows.find(d => d.source === "survey").hours - rows.find(d => d.source === "wearable").hours);
  g.append("text").attr("x", (m.left + x(9)) / 2 + m.left / 2).attr("y", h - 6)
    .attr("text-anchor", "middle").attr("fill", ACCENT).attr("font-size", 12.5)
    .text(`a ${gap.toFixed(1)}-hour gap`);
}

/* ---------- Scene: Marchetti travel-time budget ---------- */
function drawMarchetti(variability) {
  const rec = variability.find(v => v.subcategory === "Human transportation");
  const ours = rec ? rec.global : 0.9;
  const m = { top: 30, right: 24, bottom: 34, left: 24 }, w = 720, h = 170;
  const svg = mkSvg("#marchetti", w, h, "Number line showing human-transportation time near 0.9 hours, landing on the roughly one-hour travel-time budget.");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, 2]).range([m.left, w - m.right]);
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).tickValues([0, 0.5, 1, 1.5, 2]).tickFormat(d => `${d}h`));

  // the ~1h constant band (0.9-1.1h)
  g.append("rect").attr("x", x(0.9)).attr("width", x(1.1) - x(0.9))
    .attr("y", m.top).attr("height", h - m.bottom - m.top).attr("fill", ACCENT).attr("opacity", 0.14);
  g.append("line").attr("x1", x(1)).attr("x2", x(1)).attr("y1", m.top).attr("y2", h - m.bottom)
    .attr("stroke", ACCENT).attr("stroke-dasharray", "4 3").attr("stroke-width", 1.5);
  g.append("text").attr("x", x(1)).attr("y", m.top - 10).attr("text-anchor", "middle")
    .attr("fill", ACCENT).attr("font-size", 12.5).attr("font-weight", 700).text("Marchetti's constant ≈ 1 h");

  // our transportation value as a dot that animates in
  const cy = (m.top + h - m.bottom) / 2;
  const dot = g.append("circle").attr("cx", x(0)).attr("cy", cy).attr("r", 9)
    .attr("fill", "#CC79A7").attr("stroke", "#0c1018").attr("stroke-width", 2)
    .on("mousemove", (e) => showTip(`<div class="t-title">Human transportation</div><div class="t-val">${ours.toFixed(2)} h/day</div><div>global human day</div>`, e))
    .on("mouseout", hideTip);
  dot.transition().duration(1200).attr("cx", x(ours));
  g.append("text").attr("x", x(ours)).attr("y", cy + 28).attr("text-anchor", "middle")
    .attr("fill", "#f2f5fa").attr("font-size", 12.5).attr("opacity", 0)
    .text(`our day: ${ours.toFixed(2)} h`).transition().delay(1000).duration(500).attr("opacity", 1);
}

/* ---------- Scene: gender - paid vs unpaid work (diverging) ---------- */
function drawGender(rows) {
  // rows[0]: worldwide unpaid care & domestic work, women & men in minutes/day
  const r0 = rows[0];
  const hrs = v => `${Math.floor(v / 60)}h${String(Math.round(v % 60)).padStart(2, "0")}`;
  const data = [
    { who: "Women", min: r0.women, color: "#f472b6" },
    { who: "Men", min: r0.men, color: "#38bdf8" },
  ];
  const m = { top: 24, right: 96, bottom: 30, left: 84 }, w = 760, barH = 66, gap = 26;
  const h = data.length * barH + (data.length - 1) * gap + m.top + m.bottom;
  const svg = mkSvg("#gender", w, h, "Bar chart: worldwide unpaid care and domestic work - women about 4h25 a day versus men about 1h23, roughly three times as much.");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, d3.max(data, d => d.min) * 1.14]).range([m.left, w - m.right]);
  const y = d3.scaleBand().domain(data.map(d => d.who)).range([m.top, h - m.bottom]).padding(0.32);

  g.selectAll("rect").data(data).join("rect")
    .attr("x", m.left).attr("y", d => y(d.who)).attr("height", y.bandwidth()).attr("rx", 4)
    .attr("fill", d => d.color).attr("width", 0)
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.who}</div><div class="t-val">${hrs(d.min)} / day</div><div style="color:#97a3b4">unpaid care & domestic work, worldwide</div>`, e))
    .on("mouseout", hideTip)
    .transition().duration(950).delay((d, i) => i * 200).attr("width", d => x(d.min) - m.left);

  g.selectAll("text.who").data(data).join("text").attr("class", "who")
    .attr("x", m.left - 12).attr("y", d => y(d.who) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#e7ecf3").attr("font-size", 15).attr("font-weight", 700).text(d => d.who);
  g.selectAll("text.val").data(data).join("text").attr("class", "val")
    .attr("x", d => x(d.min) + 10).attr("y", d => y(d.who) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#f2f5fa").attr("font-size", 17).attr("font-weight", 800).attr("opacity", 0)
    .text(d => hrs(d.min)).transition().delay(750).duration(400).attr("opacity", 1);

  const ratio = Math.round(r0.women / r0.men);
  d3.select("#gender-readout").html(
    `Worldwide, women do about <strong>${ratio}&times;</strong> as much unpaid care and domestic work as men `
    + `&mdash; <strong>${hrs(r0.women)}</strong> a day versus <strong>${hrs(r0.men)}</strong>.`);
}

/* ---------- Scene: enjoyment ranking ---------- */
function drawEnjoyment(rows) {
  const N = rows.length;
  // x = how it feels (0 = worst ... 100 = best), from the DRM rank; y = hours/day
  const data = rows.map(d => ({ ...d, feels: (N - d.rank) / (N - 1) * 100 }));
  const m = { top: 34, right: 28, bottom: 46, left: 58 }, w = 760, h = 430;
  const svg = mkSvg("#enjoyment", w, h, "Scatter plot of everyday activities: how good each feels (horizontal) versus hours per day (vertical).");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([-8, 108]).range([m.left, w - m.right]);
  const maxH = d3.max(data, d => d.hours);
  const y = d3.scaleLinear().domain([0, maxH * 1.2]).range([h - m.bottom, m.top]);

  // shaded "feels worst" zone on the left
  g.append("rect").attr("x", x(-8)).attr("width", x(45) - x(-8))
    .attr("y", m.top).attr("height", h - m.bottom - m.top).attr("fill", "#c0392b").attr("opacity", 0.07);

  // axes
  g.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(d => `${d}h`));
  g.append("line").attr("x1", m.left).attr("x2", w - m.right).attr("y1", h - m.bottom).attr("y2", h - m.bottom).attr("stroke", "#263140");
  g.append("text").attr("x", m.left).attr("y", h - 12).attr("fill", "#97a3b4").attr("font-size", 12).text("← feels worse");
  g.append("text").attr("x", w - m.right).attr("y", h - 12).attr("text-anchor", "end").attr("fill", "#97a3b4").attr("font-size", 12).text("feels better →");
  g.append("text").attr("transform", `translate(16,${(m.top + h - m.bottom) / 2}) rotate(-90)`)
    .attr("text-anchor", "middle").attr("fill", "#97a3b4").attr("font-size", 12).text("hours per day");

  const pts = g.selectAll("g.pt").data(data).join("g").attr("class", "pt")
    .attr("transform", d => `translate(${x(d.feels)},${y(d.hours)})`).attr("opacity", 0)
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.activity}</div><div class="t-val">${d.hours.toFixed(2)} h/day</div><div>ranks #${d.rank} of ${N} for how it feels</div>`, e))
    .on("mouseout", hideTip);
  pts.transition().duration(500).delay((d, i) => i * 70).attr("opacity", 1);
  pts.append("circle").attr("r", 8).attr("fill", d => catColor(d.category)).attr("stroke", "#0c1018").attr("stroke-width", 1.5);
  pts.append("text")
    .attr("text-anchor", d => d.feels > 80 ? "end" : d.feels < 20 ? "start" : "middle")
    .attr("x", d => d.feels > 80 ? -11 : d.feels < 20 ? 11 : 0)
    .attr("y", d => d.hours > maxH * 0.78 ? 22 : -13)
    .attr("fill", "#e7ecf3").attr("font-size", 11.5).attr("font-weight", 600).text(d => d.activity);
}

/* ---------- Scene: paid vs unpaid work ---------- */
function drawPaidUnpaid(rows) {
  const PAID = "#56B4E9", UNPAID = "#CC79A7";
  const m = { top: 36, right: 56, bottom: 26, left: 176 }, w = 760, barH = 30;
  const h = rows.length * barH + m.top + m.bottom;
  const svg = mkSvg("#paidunpaid", w, h, "Stacked bars: each work activity split into paid and unpaid hours; cooking, cleaning and care are almost entirely unpaid, while farming, making and admin are mostly paid.");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, d3.max(rows, d => d.total) * 1.05]).range([m.left, w - m.right]);
  const y = d3.scaleBand().domain(rows.map(d => d.activity)).range([m.top, h - m.bottom]).padding(0.26);

  const lg = g.append("g").attr("transform", `translate(${m.left},14)`);
  [["Paid (market)", PAID], ["Unpaid", UNPAID]].forEach((d, i) => {
    const gx = lg.append("g").attr("transform", `translate(${i * 130},0)`);
    gx.append("rect").attr("width", 12).attr("height", 12).attr("y", -10).attr("rx", 2).attr("fill", d[1]);
    gx.append("text").attr("x", 18).attr("fill", "#c9d3e0").attr("font-size", 12).text(d[1] === PAID ? "Paid (market)" : "Unpaid");
  });
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat(d => `${d}h`));

  const tip = d => `<div class="t-title">${d.activity}</div><div>paid <span class="t-val">${Math.round(d.paid * 60)} min</span> &middot; unpaid <span class="t-val">${Math.round(d.unpaid * 60)} min</span></div><div style="color:#97a3b4">${d.unpaidShare}% unpaid</div>`;
  const row = g.selectAll("g.row").data(rows).join("g").attr("class", "row")
    .on("mousemove", (e, d) => showTip(tip(d), e)).on("mouseout", hideTip);
  row.append("rect").attr("x", m.left).attr("y", d => y(d.activity)).attr("height", y.bandwidth()).attr("rx", 2)
    .attr("fill", PAID).attr("width", 0)
    .transition().duration(800).delay((d, i) => i * 50).attr("width", d => x(d.paid) - m.left);
  row.append("rect").attr("y", d => y(d.activity)).attr("height", y.bandwidth()).attr("rx", 2)
    .attr("fill", UNPAID).attr("x", d => x(d.paid)).attr("width", 0)
    .transition().duration(800).delay((d, i) => i * 50).attr("width", d => x(d.total) - x(d.paid));

  g.selectAll("text.lbl").data(rows).join("text").attr("class", "lbl")
    .attr("x", m.left - 10).attr("y", d => y(d.activity) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#c9d3e0").attr("font-size", 12).text(d => d.activity);
  g.selectAll("text.pct").data(rows).join("text").attr("class", "pct")
    .attr("x", d => x(d.total) + 6).attr("y", d => y(d.activity) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#97a3b4").attr("font-size", 11).attr("opacity", 0).text(d => `${Math.round(d.unpaidShare)}% unpaid`)
    .transition().delay(650).duration(400).attr("opacity", 1);

  const paid = d3.sum(rows, d => d.paid), unpaid = d3.sum(rows, d => d.unpaid);
  d3.select("#paidunpaid-readout").html(
    `Averaged across everyone, the day holds about <strong>${unpaid.toFixed(1)}h of unpaid work</strong> &mdash; `
    + `a little more than the <strong>${paid.toFixed(1)}h of paid work</strong> &mdash; and the unpaid half is overwhelmingly cooking, cleaning, and care.`);
}

/* ---------- Scene: income scatter (country by country) ---------- */
function drawIncomeScatter(rows) {
  const CATS = ["Food provision", "Experience oriented", "Technosphere modification",
    "Deliberate neural restructuring", "Somatic maintenance"].filter(c => rows.some(r => r.category === c));
  const CONT = { Africa: "#E69F00", Americas: "#56B4E9", Asia: "#CC79A7", Europe: "#009E73", Oceania: "#D55E00" };
  const MEANING = {
    "Food provision": "growing and preparing food",
    "Experience oriented": "leisure, media and socializing",
    "Technosphere modification": "building and maintaining the made world",
    "Deliberate neural restructuring": "schooling, study and worship",
    "Somatic maintenance": "sleep, hygiene and self-care",
  };
  const controls = d3.select("#income-scatter-controls");
  const m = { top: 16, right: 20, bottom: 46, left: 54 }, w = 780, h = 440;
  const svg = mkSvg("#income-scatter", w, h, "Scatter: each country by GDP per capita (log scale) versus hours per day on the selected activity; dot size is population, color is continent.");
  const g = svg.append("g");
  const gx = rows.map(r => r.gdp);
  const x = d3.scaleLog().domain([d3.min(gx) * 0.9, d3.max(gx) * 1.1]).range([m.left, w - m.right]);
  const y = d3.scaleLinear().range([h - m.bottom, m.top]);
  const rad = d3.scaleSqrt().domain([0, d3.max(rows, d => d.pop)]).range([2, 24]);

  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).tickValues([1000, 3000, 10000, 30000, 100000]).tickFormat(d => "$" + d3.format(",")(d)));
  g.append("text").attr("x", (m.left + w - m.right) / 2).attr("y", h - 8).attr("text-anchor", "middle")
    .attr("fill", "#97a3b4").attr("font-size", 12).text("GDP per capita (log scale) \u2192");
  const yAxisG = g.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`);
  const yLab = g.append("text").attr("transform", `translate(15,${(m.top + h - m.bottom) / 2}) rotate(-90)`)
    .attr("text-anchor", "middle").attr("fill", "#97a3b4").attr("font-size", 12);
  const trend = g.append("line").attr("stroke", ACCENT).attr("stroke-width", 2).attr("stroke-dasharray", "5 4").attr("opacity", 0.85);
  const plot = g.append("g");

  const lg = g.append("g").attr("transform", `translate(${m.left + 8},${m.top})`);
  Object.entries(CONT).forEach(([k, c], i) => {
    const rr = lg.append("g").attr("transform", `translate(0,${i * 16})`);
    rr.append("circle").attr("r", 5).attr("cx", 5).attr("fill", c);
    rr.append("text").attr("x", 15).attr("dy", "0.32em").attr("fill", "#c9d3e0").attr("font-size", 11).text(k);
  });

  let sel = CATS.includes("Food provision") ? "Food provision" : CATS[0];
  controls.selectAll("button").data(CATS).join("button").text(d => d)
    .classed("active", d => d === sel).style("border-color", d => catColor(d))
    .style("background", d => d === sel ? catColor(d) : null).style("color", d => d === sel ? "#0c1018" : null)
    .on("click", function (e, c) {
      sel = c;
      controls.selectAll("button").classed("active", d => d === sel)
        .style("background", d => d === sel ? catColor(d) : null).style("color", d => d === sel ? "#0c1018" : null);
      render();
    });

  function render() {
    const data = rows.filter(r => r.category === sel);
    y.domain([0, d3.max(data, d => d.hours) * 1.1]);
    yAxisG.transition().duration(500).call(d3.axisLeft(y).ticks(5).tickFormat(d => `${d}h`));
    yLab.text(`hours/day: ${sel}`);

    plot.selectAll("circle").data(data, d => d.iso).join(
      enter => enter.append("circle").attr("cx", d => x(d.gdp)).attr("cy", d => y(d.hours)).attr("r", 0)
        .attr("fill", d => CONT[d.continent] || "#888").attr("opacity", 0.66)
        .attr("stroke", "#0c1018").attr("stroke-width", 0.5)
        .call(s => s.transition().duration(600).attr("r", d => rad(d.pop))),
      up => up.call(s => s.transition().duration(600).attr("cy", d => y(d.hours)).attr("r", d => rad(d.pop))),
      ex => ex.remove())
      .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.country}</div><div class="t-val">${d.hours.toFixed(2)} h/day</div><div style="color:#97a3b4">$${d3.format(",")(d.gdp)} &middot; ${d.continent}</div>`, e))
      .on("mouseout", hideTip);

    // linear fit of hours on log10(GDP) -> trend line + Pearson r
    const p = data.map(d => ({ x: Math.log10(d.gdp), y: d.hours }));
    const n = p.length, sx = d3.sum(p, d => d.x), sy = d3.sum(p, d => d.y);
    const sxx = d3.sum(p, d => d.x * d.x), sxy = d3.sum(p, d => d.x * d.y);
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
    const mn = d3.min(gx), mx = d3.max(gx);
    trend.transition().duration(500)
      .attr("x1", x(mn)).attr("y1", y(a + b * Math.log10(mn)))
      .attr("x2", x(mx)).attr("y2", y(a + b * Math.log10(mx)));
    const mxb = sx / n, myb = sy / n;
    const cov = d3.sum(p, d => (d.x - mxb) * (d.y - myb));
    const vx = d3.sum(p, d => (d.x - mxb) ** 2), vy = d3.sum(p, d => (d.y - myb) ** 2);
    const r = cov / Math.sqrt(vx * vy);
    const meaning = MEANING[sel] || sel.toLowerCase();
    // Judge the qualifier by practical effect size, not correlation strength alone.
    // r only says how tightly the dots hug the line; a huge, near-constant activity like
    // somatic maintenance can have a real but tiny slope. So we scale the change predicted
    // across the income span by the activity's own average, and use |r| only as a noise gate.
    const delta = b * (Math.log10(mx) - Math.log10(mn));   // predicted change, low -> high income
    const rel = Math.abs(delta) / myb;                     // as a share of the activity's average
    let msg;
    if (Math.abs(r) < 0.12 || rel < 0.06) {
      msg = `Time spent on <strong>${meaning}</strong> hardly changes with income &mdash; rich or poor, it stays about the same.`;
    } else {
      const strength = rel < 0.20 ? "a little" : rel < 0.45 ? "noticeably" : "far";
      const dir = delta < 0 ? "less" : "more";
      msg = `As countries grow richer, they spend <strong>${strength} ${dir}</strong> time on <strong>${meaning}</strong>.`;
    }
    d3.select("#income-scatter-readout").html(msg);
  }
  render();
}

/* ---------- Scene: growing up (the day by age 0-17) ---------- */
function drawGrowingUp(rows) {
  const ORDER = ["Sleep", "Eating & self-care", "School & study", "Play, media & social", "Chores & work"];
  const COLORS = { "Sleep": "#0072B2", "Eating & self-care": "#E69F00", "School & study": "#56B4E9", "Play, media & social": "#009E73", "Chores & work": "#D55E00" };
  const ages = Array.from(new Set(rows.map(d => d.age))).sort((a, b) => a - b);
  const byAge = ages.map(a => {
    const o = { age: a };
    ORDER.forEach(grp => { o[grp] = (rows.find(r => r.age === a && r.group === grp) || {}).hours || 0; });
    return o;
  });
  const m = { top: 16, right: 158, bottom: 40, left: 46 }, w = 780, h = 380;
  const svg = mkSvg("#growingup", w, h, "Stacked area of the average day from age 0 to 17: sleep shrinks from about 13 to 7.5 hours while chores and work grow from nothing to nearly 3 hours.");
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, 17]).range([m.left, w - m.right]);
  const y = d3.scaleLinear().domain([0, 24]).range([h - m.bottom, m.top]);
  const stacked = d3.stack().keys(ORDER)(byAge);
  const area = d3.area().x(d => x(d.data.age)).y0(d => y(d[0])).y1(d => y(d[1])).curve(d3.curveMonotoneX);

  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).tickValues([0, 3, 6, 9, 12, 15, 17]).tickFormat(d => `age ${d}`));
  g.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`)
    .call(d3.axisLeft(y).tickValues([0, 6, 12, 18, 24]).tickFormat(d => `${d}h`));

  g.selectAll("path.band").data(stacked).join("path").attr("class", "band")
    .attr("fill", s => COLORS[s.key]).attr("opacity", 0.92).attr("d", area)
    .on("mousemove", (e, s) => {
      const mx = d3.pointer(e, g.node())[0];
      const a = Math.max(0, Math.min(17, Math.round(x.invert(mx))));
      const val = (byAge.find(d => d.age === a) || {})[s.key] || 0;
      showTip(`<div class="t-title">${s.key}</div><div class="t-val">${val.toFixed(1)} h</div><div style="color:#97a3b4">at age ${a}</div>`, e);
    })
    .on("mouseout", hideTip);

  const last = stacked.map(s => ({ key: s.key, mid: (s[s.length - 1][0] + s[s.length - 1][1]) / 2 }));
  g.selectAll("text.bl").data(last).join("text").attr("class", "bl")
    .attr("x", w - m.right + 10).attr("y", d => y(d.mid)).attr("dy", "0.35em")
    .attr("fill", d => COLORS[d.key]).attr("font-size", 11.5).attr("font-weight", 600).text(d => d.key);
}

/* ---------- helper ---------- */
function mkSvg(sel, w, h, label) {
  const svg = d3.select(sel).append("svg")
    .attr("viewBox", `0 0 ${w} ${h}`).attr("width", "100%").attr("height", h)
    .attr("preserveAspectRatio", "xMidYMid meet").attr("role", "img");
  // aria-label keeps the chart accessible to screen readers; we intentionally do NOT add an
  // SVG <title> element, since that triggers a native browser tooltip on hover that clutters
  // the interactive D3 tooltips.
  if (label) svg.attr("aria-label", label);
  return svg;
}
