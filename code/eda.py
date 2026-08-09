"""Recompute the headline figures from data/*.csv into docs/eda_findings.md."""

from pathlib import Path
import pandas as pd

HERE = Path(__file__).resolve().parents[1]
D = HERE / "data"


def main():
    gday = pd.read_csv(D / "global_day.csv")
    cats = pd.read_csv(D / "categories.csv")
    grand = pd.read_csv(D / "grand.csv")
    regions = pd.read_csv(D / "regions_day.csv")
    income = pd.read_csv(D / "income_gradient.csv")
    var = pd.read_csv(D / "variability.csv")
    summ = pd.read_csv(D / "summary.csv").set_index("metric")["value"]

    L = []
    def w(*a): L.append(" ".join(str(x) for x in a))

    def s(m): return summ[m]

    w("# The Global Human Day - EDA findings")
    w("\nAll figures computed from the real transformed tables in `data/`, derived from "
      "*The Global Human Day* (Fajzel, Galbraith et al., PNAS 2023; Zenodo 8040631). "
      "The global day is population-weighted across 199 countries and sums to exactly 24 hours.")

    w("\n## 1. One day, shared by everyone (headline)")
    w(f"- Humanity spends about **{s('collective_hours_b'):.0f} billion hours every day** "
      f"({s('world_pop_b'):.2f} billion people x 24 hours).")
    w(f"- Averaged into a single day, **{s('self_pct'):.0f}%** of it ({s('self_hours'):.1f}h) is spent "
      f"directly on ourselves - sleeping, caring, eating, learning, and leisure.")
    w(f"- Only **{s('external_pct'):.0f}%** ({s('external_hours'):.1f}h) goes to altering the external "
      f"world, and **{s('organization_hours'):.1f}h** to organization and movement.")

    w("\n## 2. The day by category")
    for _, r in cats.iterrows():
        w(f"- {r['category']}: **{r['hoursPerDay']:.2f}h** ({r['share_pct']:.1f}%) - {r['grand']}")

    w("\n## 3. Sleep is the great constant")
    sleep = gday[gday.subcategory == "Sleep & bedrest"].iloc[0]
    w(f"- **Sleep & bedrest is the single largest activity: {sleep['hoursPerDay']:.2f}h** "
      f"({sleep['share_pct']:.0f}% of the day).")
    least = var.sort_values("cv").head(3)
    most = var.sort_values("cv", ascending=False).head(3)
    w(f"- It is also among the **most universal** activities on Earth: across continents its "
      f"coefficient of variation is just **{var.loc[var.subcategory=='Sleep & bedrest','cv'].iloc[0]:.3f}** "
      f"(range {var.loc[var.subcategory=='Sleep & bedrest','range'].iloc[0]:.2f}h). Whatever else divides "
      f"us, we all sleep about the same amount.")
    w("- Most **variable** activities across continents (range, hours):")
    for _, r in var.sort_values("range", ascending=False).head(4).iterrows():
        w(f"  - {r['subcategory']} ({r['category']}): {r['min_cont']:.2f}-{r['max_cont']:.2f}h "
          f"(range {r['range']:.2f})")

    w("\n## 4. The discovery: how little it takes to run the world")
    w(f"- Everything that physically **builds and powers the world** - technosphere modification "
      f"(buildings, infrastructure, artifacts) plus energy and materials - takes just "
      f"**{s('build_power_hours'):.2f}h, about {s('build_power_min'):.0f} minutes ({s('build_power_pct'):.1f}%)** "
      f"of the human day.")
    w(f"- All 'altering the external world' activity combined is **{s('external_hours'):.1f}h ({s('external_pct'):.0f}%)** - "
      f"less than we spend on meals and leisure alone.")

    w("\n## 5. The divergence: where the day changes by region")
    piv = regions.pivot(index="continent", columns="category", values="hoursPerDay")
    fp = piv["Food provision"].sort_values(ascending=False)
    w(f"- **Food provision** ranges from {fp.min():.2f}h ({fp.idxmin()}) to {fp.max():.2f}h ({fp.idxmax()}) "
      f"across continents - the clearest regional divide.")
    tm = piv["Technosphere modification"].sort_values(ascending=False)
    w(f"- **Technosphere modification** ranges {tm.min():.2f}-{tm.max():.2f}h "
      f"({tm.idxmin()} lowest, {tm.idxmax()} highest).")
    sm = piv["Somatic maintenance"]
    w(f"- **Somatic maintenance** stays nearly flat ({sm.min():.2f}-{sm.max():.2f}h) - the body's needs "
      f"don't care where you live.")

    w("\n## 6. The income gradient: how time changes with wealth")
    order = ["Low income", "Lower-middle", "Upper-middle", "High income"]
    ip = income.pivot(index="income_group", columns="category", values="hoursPerDay").reindex(order)
    for c in ["Food provision", "Technosphere modification", "Experience oriented"]:
        lo, hi = ip.loc["Low income", c], ip.loc["High income", c]
        arrow = "falls" if hi < lo else "rises"
        w(f"- **{c}** {arrow} from {lo:.2f}h (low income) to {hi:.2f}h (high income).")
    w("- As societies get richer, the hours freed from growing and preparing food move toward "
      "leisure, learning, and building the technosphere - not toward more rest.")

    w("\n## 7. Data & method notes")
    w("- Source: *The Global Human Day* (PNAS 2023), population-weighted composite of national "
      "time-use surveys, employment statistics, and a youth model.")
    w("- World figures use the published `global_human_day.csv`; regional and income breakdowns are "
      "population-weighted from the per-country `all_countries.csv`. Continents are grouped from the "
      "dataset's region codes; income groups are GDP-per-capita quartiles (IMF, Int'l$).")
    w("- The 8 categories are grouped into 3 higher-order groupings following the paper's structure.")

    (HERE / "docs").mkdir(exist_ok=True)
    (HERE / "docs" / "eda_findings.md").write_text("\n".join(L), encoding="utf-8")
    print("eda complete")


if __name__ == "__main__":
    main()
