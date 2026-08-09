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
document.querySelectorAll(".scene").forEach(s => io.observe(s));

/* ---------- chapter scroll-spy nav ---------- */
const CHAPTER_OF = {
  "hero": 0, "kpis": 0, "whole": 0, "grand-scene": 0,
  "universal-scene": 1, "sleep-scene": 1, "marchetti-scene": 1,
  "divergence-scene": 2, "income-scene": 2, "gender-scene": 2,
  "enjoyment-scene": 3, "discovery": 3, "wrap": 3,
  "method-scene": 4,
};
const navLinks = Array.from(document.querySelectorAll("#chapter-nav a"));
function setChapter(ch) {
  navLinks.forEach(a => a.classList.toggle("active", +a.dataset.ch === ch));
}
const spy = new IntersectionObserver(es => {
  es.forEach(e => {
    if (e.isIntersecting && e.target.id in CHAPTER_OF) setChapter(CHAPTER_OF[e.target.id]);
  });
}, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
document.querySelectorAll(".scene").forEach(s => spy.observe(s));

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
  d3.csv("data/income_gradient.csv", d => ({ income: d.income_group, category: d.category, hours: +d.hoursPerDay })),
  d3.csv("data/variability.csv", d => ({ subcategory: d.subcategory, category: d.category, global: +d.global_hours, min: +d.min_cont, max: +d.max_cont, range: +d.range, cv: +d.cv })),
  d3.csv("data/summary.csv", d => ({ metric: d.metric, value: +d.value })),
  d3.csv("data/gender_day.csv", d => ({ worktype: d.worktype, men: +d.men, women: +d.women })),
  d3.csv("data/sleep_compare.csv", d => ({ source: d.source, label: d.label, hours: +d.hours, note: d.note })),
  d3.csv("data/enjoyment.csv", d => ({ rank: +d.rank, activity: d.activity, category: d.category })),
]).then(([kpis, gday, cats, grand, regions, income, variability, summary,
          gender, sleepCompare, enjoyment]) => {
  drawKPIs(kpis);
  drawClock(cats);
  drawGrand(grand);
  drawUniversal(gday, variability);
  drawDivergence(regions);
  drawIncome(income);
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
  const size = 500, r = size / 2, rInner = 120, rOuter = 205;
  const svg = mkSvg("#clock", size, size + 30);
  const g = svg.append("g").attr("transform", `translate(${r},${r + 15})`);

  const pie = d3.pie().value(d => d.hours).sort(null).startAngle(0).endAngle(2 * Math.PI);
  const arcs = pie(data);
  const arc = d3.arc().innerRadius(rInner).outerRadius(rOuter).padAngle(0.006).cornerRadius(2);

  // hour ticks
  const ticks = g.append("g");
  ticks.selectAll("line").data(d3.range(24)).join("line")
    .attr("transform", h => `rotate(${h / 24 * 360})`)
    .attr("y1", -(rOuter + 4)).attr("y2", -(rOuter + 10)).attr("stroke", "#263140");
  ticks.selectAll("text").data([0, 6, 12, 18]).join("text")
    .attr("transform", h => { const a = h / 24 * 2 * Math.PI, rr = rOuter + 24; return `translate(${Math.sin(a) * rr},${-Math.cos(a) * rr})`; })
    .attr("text-anchor", "middle").attr("dy", "0.35em").attr("fill", "#97a3b4").attr("font-size", 11).text(h => `${h}:00`);

  const slices = g.selectAll("path.slice").data(arcs).join("path").attr("class", "slice")
    .attr("fill", d => catColor(d.data.category)).attr("stroke", "#0c1018").attr("stroke-width", 1)
    .attr("d", d3.arc().innerRadius(rInner).outerRadius(rInner))
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.data.category}</div><div class="t-val">${d.data.hours.toFixed(2)} h</div><div>${d.data.share.toFixed(0)}% of the day</div>`, e))
    .on("mouseout", hideTip);
  slices.transition().duration(1100).delay((d, i) => i * 90)
    .attrTween("d", d => { const i = d3.interpolate(rInner, rOuter); return t => d3.arc().innerRadius(rInner).outerRadius(i(t)).padAngle(0.006).cornerRadius(2)(d); });

  // labels for the larger slices
  const labelArc = d3.arc().innerRadius(rOuter + 12).outerRadius(rOuter + 12);
  const lab = g.selectAll("g.arc-label").data(arcs.filter(d => d.data.hours >= 1)).join("g").attr("class", "arc-label")
    .attr("transform", d => `translate(${labelArc.centroid(d)})`).attr("opacity", 0);
  lab.transition().delay(800).duration(500).attr("opacity", 1);
  const right = d => labelArc.centroid(d)[0] >= 0;
  lab.append("text").attr("text-anchor", d => right(d) ? "start" : "end")
    .call(t => t.append("tspan").attr("class", "name").attr("fill", d => catColor(d.data.category)).text(d => d.data.category))
    .call(t => t.append("tspan").attr("x", 0).attr("dy", "1.2em").attr("fill", "#97a3b4").text(d => `${d.data.hours.toFixed(1)} h`));

  g.append("text").attr("class", "center-num").attr("text-anchor", "middle").attr("dy", "-0.05em").attr("fill", ACCENT).text("24 h");
  g.append("text").attr("class", "center-sub").attr("text-anchor", "middle").attr("dy", "1.7em").text("one human day");
}

/* ---------- Scene: three grand groupings ---------- */
function drawGrand(grand) {
  const order = ["Directed at ourselves", "Organization & movement", "Altering the external world"];
  const data = order.map(gname => grand.find(x => x.grand === gname)).filter(Boolean);
  const m = { l: 8, r: 8 }, w = 760, h = 96;
  const svg = mkSvg("#grand", w, h);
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

  g.selectAll("text.lab").data(segs).join("text").attr("class", "lab")
    .attr("x", d => x(d.x0)).attr("y", 12).attr("fill", d => GRAND_COLOR[d.grand]).attr("font-size", 12.5).attr("font-weight", 600)
    .text(d => `${d.grand} - ${d.hours.toFixed(1)}h`);
}

/* ---------- Scene: the universal (ranked subcategories + variability) ---------- */
function drawUniversal(gday, variability) {
  const rows = gday.slice().sort((a, b) => b.hours - a.hours);
  const m = { top: 6, right: 54, bottom: 24, left: 168 }, w = 760, barH = 25;
  const h = rows.length * barH + m.top + m.bottom;
  const svg = mkSvg("#universal", w, h);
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
  const conts = Array.from(new Set(regions.map(d => d.continent)));
  const controls = d3.select("#divergence-controls");
  const readout = d3.select("#divergence-readout");
  const m = { top: 10, right: 16, bottom: 34, left: 12 }, w = 760, h = 150;
  const svg = mkSvg("#divergence", w, h);
  const g = svg.append("g");
  const x = d3.scaleLinear().domain([0, 24]).range([m.left, w - m.right]);
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`)
    .call(d3.axisBottom(x).tickValues([0, 6, 12, 18, 24]).tickFormat(d => `${d}h`));
  const barY = 30, barH = 60;

  controls.selectAll("button").data(conts).join("button").text(d => d)
    .on("click", (e, c) => select(c));

  function dayFor(cont) {
    const rows = CAT_ORDER.map(cat => {
      const rec = regions.find(r => r.continent === cont && r.category === cat);
      return { category: cat, hours: rec ? rec.hours : 0 };
    });
    let acc = 0;
    return rows.map(r => { const s = { ...r, x0: acc, x1: acc + r.hours }; acc += r.hours; return s; });
  }

  function select(cont) {
    controls.selectAll("button").classed("active", d => d === cont)
      .style("background", d => d === cont ? ACCENT : null);
    const segs = dayFor(cont);
    const bars = g.selectAll("rect.seg").data(segs, d => d.category);
    bars.join(
      enter => enter.append("rect").attr("class", "seg").attr("y", barY).attr("height", barH).attr("rx", 2)
        .attr("x", d => x(d.x0)).attr("width", d => x(d.x1) - x(d.x0)),
      up => up, ex => ex.remove())
      .attr("fill", d => catColor(d.category))
      .on("mousemove", (e, d) => showTip(`<div class="t-title">${cont} - ${d.category}</div><div class="t-val">${d.hours.toFixed(2)} h</div>`, e))
      .on("mouseout", hideTip)
      .transition().duration(700).attr("x", d => x(d.x0)).attr("width", d => Math.max(0, x(d.x1) - x(d.x0) - 1));

    const food = segs.find(s => s.category === "Food provision").hours;
    const tech = segs.find(s => s.category === "Technosphere modification").hours;
    readout.html(`In <strong>${cont}</strong>, food provision takes <strong>${food.toFixed(2)}h</strong> and building the technosphere <strong>${tech.toFixed(2)}h</strong> a day.`);
  }
  select("Africa");
}

/* ---------- Scene: income gradient (interactive category select) ---------- */
function drawIncome(income) {
  const order = ["Low income", "Lower-middle", "Upper-middle", "High income"];
  const categories = CAT_ORDER.filter(c => income.some(d => d.category === c));
  const controls = d3.select("#income-controls");
  const m = { top: 20, right: 90, bottom: 40, left: 50 }, w = 760, h = 320;
  const svg = mkSvg("#income", w, h);
  const g = svg.append("g");
  const x = d3.scalePoint().domain(order).range([m.left, w - m.right]).padding(0.3);
  const y = d3.scaleLinear().domain([0, d3.max(income, d => d.hours) * 1.1]).range([h - m.bottom, m.top]);
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.bottom})`).call(d3.axisBottom(x));
  const yAxis = g.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d => `${d}h`));
  const lineG = g.append("g");

  const defaults = new Set(["Food provision", "Experience oriented", "Technosphere modification"]);
  const active = new Set(defaults);

  controls.selectAll("button").data(categories).join("button").text(d => d)
    .style("border-color", d => catColor(d))
    .classed("active", d => active.has(d))
    .style("background", d => active.has(d) ? catColor(d) : null)
    .style("color", d => active.has(d) ? "#0c1018" : null)
    .on("click", function (e, c) {
      if (active.has(c)) active.delete(c); else active.add(c);
      d3.select(this).classed("active", active.has(c))
        .style("background", active.has(c) ? catColor(c) : null)
        .style("color", active.has(c) ? "#0c1018" : null);
      render();
    });

  const line = d3.line().x(d => x(d.income)).y(d => y(d.hours));
  function render() {
    const series = categories.filter(c => active.has(c)).map(c => ({
      category: c, values: order.map(g_ => ({ income: g_, hours: (income.find(d => d.category === c && d.income === g_) || {}).hours || 0 })),
    }));
    const paths = lineG.selectAll("path.grad").data(series, d => d.category);
    paths.join(
      enter => enter.append("path").attr("class", "grad").attr("fill", "none").attr("stroke-width", 2.5)
        .attr("stroke", d => catColor(d.category)).attr("d", d => line(d.values)).attr("opacity", 0)
        .call(s => s.transition().duration(500).attr("opacity", 1)),
      up => up.call(s => s.transition().duration(500).attr("d", d => line(d.values))),
      ex => ex.remove());

    const labels = lineG.selectAll("text.end").data(series, d => d.category);
    labels.join(
      enter => enter.append("text").attr("class", "end").attr("font-size", 12).attr("font-weight", 600)
        .attr("fill", d => catColor(d.category)).attr("x", w - m.right + 6)
        .attr("y", d => y(d.values[d.values.length - 1].hours)).attr("dy", "0.35em").text(d => d.category).attr("opacity", 0)
        .call(s => s.transition().duration(500).attr("opacity", 1)),
      up => up.call(s => s.transition().duration(500).attr("y", d => y(d.values[d.values.length - 1].hours))),
      ex => ex.remove());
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
  const svg = mkSvg("#sleep-compare", w, h);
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
  const svg = mkSvg("#marchetti", w, h);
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
  // rows: worktype (Unpaid work / Paid work), women & men in minutes/day
  const m = { top: 26, right: 20, bottom: 30, left: 20 }, w = 760, rowH = 62;
  const h = rows.length * rowH + m.top + m.bottom;
  const svg = mkSvg("#gender", w, h);
  const g = svg.append("g");
  const maxV = d3.max(rows, d => Math.max(d.men, d.women));
  const mid = w / 2, half = (w / 2) - 96;
  const x = d3.scaleLinear().domain([0, maxV]).range([0, half]);
  const y = d3.scaleBand().domain(rows.map(d => d.worktype)).range([m.top, h - m.bottom]).padding(0.32);
  const MEN = "#38bdf8", WOMEN = "#f472b6";
  const hrs = v => `${Math.floor(v / 60)}h${String(Math.round(v % 60)).padStart(2, "0")}`;

  g.append("text").attr("x", mid - half).attr("y", 12).attr("fill", MEN).attr("font-size", 13).attr("font-weight", 700).text("◀ men");
  g.append("text").attr("x", mid + half).attr("y", 12).attr("text-anchor", "end").attr("fill", WOMEN).attr("font-size", 13).attr("font-weight", 700).text("women ▶");
  g.append("line").attr("x1", mid).attr("x2", mid).attr("y1", m.top - 4).attr("y2", h - m.bottom).attr("stroke", "#263140");

  const tip = (d) => `<div class="t-title">${d.worktype}</div><div>women <span class="t-val">${hrs(d.women)}</span> · men <span class="t-val">${hrs(d.men)}</span></div><div style="color:#97a3b4">OECD average, per day</div>`;

  g.selectAll("rect.men").data(rows).join("rect").attr("class", "men")
    .attr("y", d => y(d.worktype)).attr("height", y.bandwidth()).attr("rx", 3).attr("fill", MEN)
    .attr("x", mid).attr("width", 0)
    .on("mousemove", (e, d) => showTip(tip(d), e)).on("mouseout", hideTip)
    .transition().duration(950).delay((d, i) => i * 140)
    .attr("x", d => mid - x(d.men)).attr("width", d => x(d.men));
  g.selectAll("rect.women").data(rows).join("rect").attr("class", "women")
    .attr("y", d => y(d.worktype)).attr("height", y.bandwidth()).attr("rx", 3).attr("fill", WOMEN)
    .attr("x", mid).attr("width", 0)
    .on("mousemove", (e, d) => showTip(tip(d), e)).on("mouseout", hideTip)
    .transition().duration(950).delay((d, i) => i * 140).attr("width", d => x(d.women));

  // value labels at bar ends
  g.selectAll("text.mv").data(rows).join("text").attr("class", "mv")
    .attr("x", d => mid - x(d.men) - 8).attr("y", d => y(d.worktype) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#cfe8fb").attr("font-size", 12.5).attr("font-weight", 600).attr("opacity", 0)
    .text(d => hrs(d.men)).transition().delay(700).duration(500).attr("opacity", 1);
  g.selectAll("text.wv").data(rows).join("text").attr("class", "wv")
    .attr("x", d => mid + x(d.women) + 8).attr("y", d => y(d.worktype) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#fbcfe8").attr("font-size", 12.5).attr("font-weight", 600).attr("opacity", 0)
    .text(d => hrs(d.women)).transition().delay(700).duration(500).attr("opacity", 1);

  // worktype label above the centre line
  g.selectAll("text.wt").data(rows).join("text").attr("class", "wt")
    .attr("x", mid).attr("y", d => y(d.worktype) - 5).attr("text-anchor", "middle")
    .attr("fill", "#f2f5fa").attr("font-size", 13).attr("font-weight", 600).text(d => d.worktype);

  const unpaid = rows.find(r => r.worktype === "Unpaid work") || { women: 0, men: 0 };
  const wTot = d3.sum(rows, r => r.women), mTot = d3.sum(rows, r => r.men);
  d3.select("#gender-readout").html(
    `Women do about <strong>${hrs(unpaid.women - unpaid.men)} more unpaid work</strong> a day than men &mdash; `
    + `and end up working <strong>${Math.round(wTot - mTot)} minutes more in total</strong> (${hrs(wTot)} vs ${hrs(mTot)}).`);
}

/* ---------- Scene: enjoyment ranking ---------- */
function drawEnjoyment(rows) {
  const data = rows.slice().sort((a, b) => a.rank - b.rank);
  const n = data.length;
  const m = { top: 6, right: 40, bottom: 24, left: 160 }, w = 760, barH = 30;
  const h = n * barH + m.top + m.bottom;
  const svg = mkSvg("#enjoyment", w, h);
  const g = svg.append("g");
  // ordinal "feels-good" score: best rank -> longest bar
  const score = d => (n - d.rank + 1);
  const x = d3.scaleLinear().domain([0, n]).range([m.left, w - m.right]);
  const y = d3.scaleBand().domain(data.map(d => d.activity)).range([m.top, h - m.bottom]).padding(0.22);

  g.selectAll("rect").data(data).join("rect")
    .attr("x", m.left).attr("y", d => y(d.activity)).attr("height", y.bandwidth()).attr("rx", 2)
    .attr("fill", d => catColor(d.category)).attr("width", 0)
    .on("mousemove", (e, d) => showTip(`<div class="t-title">${d.activity}</div><div>ranked #${d.rank} of ${n} for how it feels</div><div style="color:#97a3b4">${d.category}</div>`, e))
    .on("mouseout", hideTip)
    .transition().duration(800).delay((d, i) => i * 55).attr("width", d => x(score(d)) - m.left);

  g.selectAll("text.lbl").data(data).join("text").attr("class", "lbl")
    .attr("x", m.left - 8).attr("y", d => y(d.activity) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", "#c9d3e0").attr("font-size", 12).text(d => d.activity);

  // "feels best / worst" anchors
  g.append("text").attr("x", w - m.right).attr("y", y(data[0].activity) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("text-anchor", "end").attr("fill", ACCENT).attr("font-size", 11.5).attr("font-weight", 700).text("feels best ↑");
  g.append("text").attr("x", m.left + 8).attr("y", y(data[n - 1].activity) + y.bandwidth() / 2).attr("dy", "0.35em")
    .attr("fill", "#97a3b4").attr("font-size", 11.5).text("feels worst");
}

/* ---------- helper ---------- */
function mkSvg(sel, w, h) {
  return d3.select(sel).append("svg")
    .attr("viewBox", `0 0 ${w} ${h}`).attr("width", "100%").attr("height", h)
    .attr("preserveAspectRatio", "xMidYMid meet").attr("role", "img");
}
