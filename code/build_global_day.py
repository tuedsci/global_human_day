"""Transform the raw Global Human Day dataset into the tidy tables the story uses.

Run `python fetch_data.py` first to populate data/raw/GlobalHumanDay/, then this.

Inputs (data/raw/GlobalHumanDay/):
  outputData/global_human_day.csv   authoritative global day, 24 subcategories (h/day)
  outputData/all_countries.csv      per-country day (24 subcats) + population + region_code
  inputData/country_regions.csv     region_code -> region_name concordance
  inputData/demography.csv          UN population by country/year/age (world pop)
  inputData/gdp_per_capita.csv      IMF GDP per capita, Int'l$ (income gradient)

Outputs (data/):
  global_day.csv     subcategory, category, grand, hoursPerDay, uncertainty, share_pct
  categories.csv     category, grand, hoursPerDay, share_pct
  grand.csv          grand, hoursPerDay, share_pct
  regions_day.csv    continent, category, hoursPerDay   (population-weighted)
  income_gradient.csv income_group, category, hoursPerDay (population-weighted)
  variability.csv    subcategory, category, global_hours, min_cont, max_cont, range, cv
  kpis.csv           headline numbers
  summary.csv        derived metrics
"""

from pathlib import Path
import pandas as pd

HERE = Path(__file__).resolve().parents[1]
GHD = HERE / "data" / "raw" / "GlobalHumanDay"
OUT = HERE / "data"
HOURS = 24.0

# 8 categories -> 3 higher-order groupings (faithful to the paper's structure)
GRAND = {
    "Somatic maintenance": "Directed at ourselves",
    "Experience oriented": "Directed at ourselves",
    "Deliberate neural restructuring": "Directed at ourselves",
    "Organization": "Organization & movement",
    "Food provision": "Altering the external world",
    "Nonfood provision": "Altering the external world",
    "Technosphere modification": "Altering the external world",
    "Maintenance of surroundings": "Altering the external world",
}
CONTINENT = {"AF": "Africa", "AM": "Americas", "AS": "Asia", "EU": "Europe", "ANZ": "Oceania"}

# subcategories that are "work" (production/care), grouped into readable activities.
# Personal travel, leisure, sleep, meals, self-care and schooling are NOT work, so excluded.
WORK_MAP = {
    "Food growth & collection": "Farming & fishing",
    "Food processing": "Cooking & food prep",
    "Food preparation": "Cooking & food prep",
    "Inhabited environment": "Cleaning & home upkeep",
    "Waste management": "Cleaning & home upkeep",
    "Physical child care": "Caring for others",
    "Health care": "Caring for others",
    "Artifacts": "Making things",
    "Buildings": "Building & infrastructure",
    "Infrastructure": "Building & infrastructure",
    "Allocation": "Admin, commerce & finance",
    "Material transportation": "Moving goods",
    "Materials": "Energy & materials",
    "Energy": "Energy & materials",
}

# youth_model activity columns -> display groups (each youth row sums to 24h)
GROWUP_GROUPS = {
    "Sleep": ["sleep"],
    "School & study": ["education"],
    "Play, media & social": ["active_recreation", "social", "interactive", "passive", "religious"],
    "Eating & self-care": ["meals", "hygiene_grooming", "moving_people"],
    "Chores & work": ["growth_collection", "processing", "preparation", "material", "energy",
                      "things", "buildings", "infrastructure", "inhabited", "waste", "childcare",
                      "adultcare", "moving_things", "organization", "work_employed", "work_other", "unknown"],
}


def continent(region_code):
    if not isinstance(region_code, str):
        return None
    if region_code == "ANZ":
        return "Oceania"
    return CONTINENT.get(region_code.split("_")[0])


def load():
    ghd = pd.read_csv(GHD / "outputData" / "global_human_day.csv")
    ac = pd.read_csv(GHD / "outputData" / "all_countries.csv")
    ac["continent"] = ac["region_code"].map(continent)
    return ghd, ac


def sub2cat(ac):
    return ac[["Subcategory", "Category"]].drop_duplicates().set_index("Subcategory")["Category"]


def build_global(ghd, s2c):
    g = ghd.copy()
    g["category"] = g["Subcategory"].map(s2c)
    g["grand"] = g["category"].map(GRAND)
    g["share_pct"] = (g["hoursPerDay"] / HOURS * 100).round(2)
    g = g.sort_values("hoursPerDay", ascending=False)
    g.rename(columns={"Subcategory": "subcategory", "hoursPerDay": "hoursPerDay"}, inplace=True)
    g[["subcategory", "category", "grand", "hoursPerDay", "uncertainty", "share_pct"]].to_csv(
        OUT / "global_day.csv", index=False)

    cats = g.groupby(["category"], as_index=False)["hoursPerDay"].sum()
    cats["grand"] = cats["category"].map(GRAND)
    cats["share_pct"] = (cats["hoursPerDay"] / HOURS * 100).round(2)
    cats = cats.sort_values("hoursPerDay", ascending=False)
    cats[["category", "grand", "hoursPerDay", "share_pct"]].to_csv(OUT / "categories.csv", index=False)

    grand = cats.groupby("grand", as_index=False)["hoursPerDay"].sum()
    grand["share_pct"] = (grand["hoursPerDay"] / HOURS * 100).round(2)
    grand = grand.sort_values("hoursPerDay", ascending=False)
    grand.to_csv(OUT / "grand.csv", index=False)
    return g, cats, grand


def pop_weighted(ac, group_col, level_col):
    """Population-weighted hours per (group, level). Level = Category or Subcategory."""
    # per country per level hours + that country's population
    cc = ac.groupby(["countryISO3", group_col, level_col], as_index=False, observed=True).agg(
        hours=("hoursPerDayCombined", "sum"), pop=("population", "first"))
    cc["wh"] = cc["hours"] * cc["pop"]
    agg = cc.groupby([group_col, level_col], as_index=False, observed=True).agg(wh=("wh", "sum"), pop=("pop", "sum"))
    agg["hoursPerDay"] = (agg["wh"] / agg["pop"]).round(3)
    return agg[[group_col, level_col, "hoursPerDay"]]


def build_regions(ac):
    reg = pop_weighted(ac.dropna(subset=["continent"]), "continent", "Category")
    reg = reg.rename(columns={"Category": "category"})
    reg.to_csv(OUT / "regions_day.csv", index=False)
    return reg


def build_income(ac):
    gdp = pd.read_csv(GHD / "inputData" / "gdp_per_capita.csv", thousands=",")
    latest = gdp[["country_iso3", "2020"]].rename(columns={"country_iso3": "countryISO3", "2020": "gdp"})
    latest = latest.dropna(subset=["gdp"])
    df = ac.merge(latest, on="countryISO3", how="inner")
    # 4 income groups by GDP per capita (country-level quartiles)
    countries = df[["countryISO3", "gdp"]].drop_duplicates()
    countries["income_group"] = pd.qcut(
        countries["gdp"], 4,
        labels=["Low income", "Lower-middle", "Upper-middle", "High income"])
    df = df.merge(countries[["countryISO3", "income_group"]], on="countryISO3")
    df["income_group"] = df["income_group"].astype(str)
    inc = pop_weighted(df, "income_group", "Category").rename(columns={"Category": "category"})
    inc.to_csv(OUT / "income_gradient.csv", index=False)
    return inc, countries


def build_variability(ghd, ac, s2c):
    csub = pop_weighted(ac.dropna(subset=["continent"]), "continent", "Subcategory")
    piv = csub.pivot(index="Subcategory", columns="continent", values="hoursPerDay")
    g = ghd.set_index("Subcategory")["hoursPerDay"]
    rows = []
    for sub in piv.index:
        vals = piv.loc[sub].dropna()
        gh = g.get(sub, float("nan"))
        rng = vals.max() - vals.min()
        rows.append({
            "subcategory": sub, "category": s2c.get(sub),
            "global_hours": round(gh, 2),
            "min_cont": round(vals.min(), 2), "max_cont": round(vals.max(), 2),
            "range": round(rng, 2),
            "cv": round(vals.std(ddof=0) / vals.mean(), 3) if vals.mean() else 0,
        })
    var = pd.DataFrame(rows).sort_values("range", ascending=False)
    var.to_csv(OUT / "variability.csv", index=False)
    return var


def build_paid_unpaid(ghd):
    """Split each 'work' activity into paid (economic) vs unpaid (total - economic)."""
    econ = pd.read_csv(GHD / "outputData" / "global_economic_activity.csv").set_index("Subcategory")["hoursPerDay"]
    tot = ghd.set_index("Subcategory")["hoursPerDay"]
    agg = {}
    for sub, label in WORK_MAP.items():
        r = agg.setdefault(label, {"paid": 0.0, "total": 0.0})
        r["paid"] += float(econ.get(sub, 0.0))
        r["total"] += float(tot.get(sub, 0.0))
    rows = []
    for label, v in agg.items():
        unpaid = max(0.0, v["total"] - v["paid"])
        rows.append({"activity": label, "paid": round(v["paid"], 3), "unpaid": round(unpaid, 3),
                     "total": round(v["total"], 3),
                     "unpaid_share": round(unpaid / v["total"] * 100, 1) if v["total"] else 0})
    df = pd.DataFrame(rows).sort_values("unpaid_share", ascending=False)
    df.to_csv(OUT / "paid_unpaid.csv", index=False)
    return df


def build_growing_up():
    """Global day at each age 0-17, population-weighting the youth model across countries."""
    ym = pd.read_csv(GHD / "inputData" / "youth_model.csv")
    idcol = ym.columns[0]
    parsed = ym[idcol].str.extract(r"\('([A-Za-z]{3})',\s*(\d+)\)")
    ym["iso"] = parsed[0]
    ym = ym.dropna(subset=["iso"])
    ym["age"] = parsed[1].astype(int)
    ym = ym[ym["age"] <= 17]
    actcols = [c for c in ym.columns if c not in (idcol, "iso", "age")]
    ym[actcols] = ym[actcols].fillna(0.0)

    demo = pd.read_csv(GHD / "inputData" / "demography.csv")
    demo = demo[demo["year"] == 2020]

    rows = []
    for a in range(18):
        popmap = demo.set_index("countryISO3")[str(a)]
        sub = ym[ym["age"] == a].copy()
        sub["pop"] = sub["iso"].map(popmap).fillna(0.0)
        totpop = sub["pop"].sum()
        if totpop <= 0:
            continue
        for grp, cols in GROWUP_GROUPS.items():
            gh = sub[[c for c in cols if c in sub.columns]].sum(axis=1)
            wmean = float((gh * sub["pop"]).sum() / totpop)
            rows.append({"age": a, "group": grp, "hours": round(wmean, 3)})
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "growing_up.csv", index=False)
    return df


def build_country_income(ac):
    """Per-country table for the income scatter: continent, GDP (2020), population, category hours."""
    cc = ac.dropna(subset=["continent"]).groupby(
        ["countryISO3", "continent", "Category"], as_index=False, observed=True).agg(
        hours=("hoursPerDayCombined", "sum"), pop=("population", "first"))
    gdp = pd.read_csv(GHD / "inputData" / "gdp_per_capita.csv", thousands=",")
    gdp = gdp[["country_iso3", "2020"]].rename(columns={"country_iso3": "countryISO3", "2020": "gdp"}).dropna()
    reg = pd.read_csv(GHD / "inputData" / "country_regions.csv")
    names = (reg[["country_iso3", "country_name"]].drop_duplicates()
             .rename(columns={"country_iso3": "countryISO3", "country_name": "country"}))
    df = cc.merge(gdp, on="countryISO3").merge(names, on="countryISO3", how="left")
    df["country"] = df["country"].fillna(df["countryISO3"])
    df["gdp"] = df["gdp"].round(0)
    df["hours"] = df["hours"].round(2)
    df["pop"] = df["pop"].round(0)
    df = df.rename(columns={"Category": "category"})
    df[["countryISO3", "country", "continent", "gdp", "pop", "category", "hours"]].to_csv(
        OUT / "country_income.csv", index=False)
    return df


def world_population(ac):
    demo = pd.read_csv(GHD / "inputData" / "demography.csv")
    d2020 = demo[demo["year"] == 2020]
    age_cols = [c for c in demo.columns if c.isdigit()]
    # demography counts are in persons
    return float(d2020[age_cols].to_numpy().sum())


def build_kpis_summary(cats, grand, ghd, world_pop):
    def cat(name):
        return float(cats.loc[cats["category"] == name, "hoursPerDay"].iloc[0])
    def grand_h(name):
        return float(grand.loc[grand["grand"] == name, "hoursPerDay"].iloc[0])

    sleep = float(ghd.loc[ghd["Subcategory"] == "Sleep & bedrest", "hoursPerDay"].iloc[0])
    self_h = grand_h("Directed at ourselves")
    external_h = grand_h("Altering the external world")
    build_power = cat("Technosphere modification") + cat("Nonfood provision")
    collective_hours_b = world_pop * 24 / 1e9

    kpis = [
        (1, round(collective_hours_b), "B", "hours a day", f"{world_pop / 1e9:.2f} billion people x 24 hours"),
        (2, sleep, "h", "asleep", "the single largest human activity"),
        (3, round(self_h / 24 * 100), "%", "on ourselves", "sleep, care, meals, leisure, learning"),
        (4, round(external_h / 24 * 100), "%", "reshaping the world", "food, energy, building, upkeep"),
        (5, round(build_power * 60), "min", "building & powering", "the entire physical/industrial world"),
        (6, 24, "h", "shared by everyone", "the one thing we all have equally"),
    ]
    pd.DataFrame(kpis, columns=["order", "value", "suffix", "label", "note"]).to_csv(OUT / "kpis.csv", index=False)

    summary = [
        ("total_hours", 24.0),
        ("world_pop_b", round(world_pop / 1e9, 2)),
        ("collective_hours_b", round(collective_hours_b, 1)),
        ("sleep_hours", round(sleep, 2)),
        ("self_hours", round(self_h, 2)),
        ("self_pct", round(self_h / 24 * 100, 1)),
        ("external_hours", round(external_h, 2)),
        ("external_pct", round(external_h / 24 * 100, 1)),
        ("organization_hours", round(grand_h("Organization & movement"), 2)),
        ("build_power_hours", round(build_power, 2)),
        ("build_power_min", round(build_power * 60)),
        ("build_power_pct", round(build_power / 24 * 100, 1)),
        ("food_provision_hours", round(cat("Food provision"), 2)),
    ]
    pd.DataFrame(summary, columns=["metric", "value"]).to_csv(OUT / "summary.csv", index=False)
    return build_power, collective_hours_b


def main():
    ghd, ac = load()
    s2c = sub2cat(ac)
    g, cats, grand = build_global(ghd, s2c)
    reg = build_regions(ac)
    inc, countries = build_income(ac)
    var = build_variability(ghd, ac, s2c)
    paid_unpaid = build_paid_unpaid(ghd)
    growing_up = build_growing_up()
    country_income = build_country_income(ac)
    world_pop = world_population(ac)
    build_power, collb = build_kpis_summary(cats, grand, ghd, world_pop)

    report = []
    report.append(f"global day sum: {g['hoursPerDay'].sum():.2f} h")
    report.append(f"world pop 2020: {world_pop/1e9:.2f} B -> {collb:.0f} B hours/day")
    report.append("categories:\n" + cats.to_string(index=False))
    report.append("grand:\n" + grand.to_string(index=False))
    report.append(f"build & power physical world: {build_power:.2f} h = {build_power*60:.0f} min")
    report.append("regions (continent x category head):\n" + reg.head(16).to_string(index=False))
    report.append("income gradient head:\n" + inc.head(16).to_string(index=False))
    report.append("most variable subcategories:\n" + var.head(8).to_string(index=False))
    report.append("most universal subcategories:\n" + var.tail(6).to_string(index=False))
    report.append(f"paid vs unpaid work: paid={paid_unpaid['paid'].sum():.2f}h  unpaid={paid_unpaid['unpaid'].sum():.2f}h\n"
                  + paid_unpaid.to_string(index=False))
    gu = growing_up.pivot(index="age", columns="group", values="hours")
    report.append("growing up (day by age 0-17):\n" + gu.round(2).to_string())
    nc = country_income["countryISO3"].nunique()
    report.append(f"country income scatter: {nc} countries with GDP; "
                  f"GDP range ${country_income['gdp'].min():,.0f}-${country_income['gdp'].max():,.0f}")
    (HERE / "docs").mkdir(exist_ok=True)
    (HERE / "docs" / "_build_report.txt").write_text("\n\n".join(report), encoding="utf-8")
    print("build complete")


if __name__ == "__main__":
    main()
