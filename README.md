# The Global Human Day

If all of humanity, nearly 8 billion people, shared a single 24-hour day, how would we
spend it? This is a scroll-driven, interactive data story that answers that question, built
on published time-use research.

**Live demo:** https://your-username.github.io/global-human-day/

By **Tue Nguyen**. Made for the Amazon Analyticon Viz Contest 2026 (theme: "How the world
lives, thrives, and connects").

## Running it locally

It's a static site, but the charts load CSV files, so open it through a local server rather
than the filesystem:

```bash
python -m http.server 8150
# then visit http://localhost:8150/
```

## What's in here

- `index.html`, `web/` — the page: styling, D3 chart code, and the footer logos.
- `data/` — the CSV tables the charts read.
- `code/` — the Python scripts that build those tables from the source dataset.

To rebuild the data from scratch: `pip install -r requirements.txt` then
`python code/fetch_data.py && python code/build_global_day.py`.

## Data and sources

The core dataset is *The Global Human Day* (Fajzel, Galbraith et al., PNAS 2023),
[paper](https://doi.org/10.1073/pnas.2219564120) ·
[data on Zenodo](https://doi.org/10.5281/zenodo.8040631) (CC-BY-NC-ND).

A few scenes add context from other public sources, each cited on the page:

- Sleep: a [global wearables study](https://pubmed.ncbi.nlm.nih.gov/32886772/) (SLEEP, 2021)
- Travel: [Marchetti's constant](https://en.wikipedia.org/wiki/Marchetti%27s_constant)
- Gender: [ILO care-economy data](https://www.ilo.org/topics/care-economy) and the
  [OECD Time Use Database](https://www.oecd.org/en/data/datasets/time-use-database.html)
- Enjoyment: the [Day Reconstruction Method](https://www.science.org/doi/10.1126/science.1103572)
  (Kahneman et al., Science 2004)

## Built with

Python and pandas for the data, D3.js for the charts, plain HTML and CSS for everything else.

## License and attribution

The code here is free to reuse. The underlying data keeps its original licenses (see the
links above); the core dataset is CC-BY-NC-ND, so this is a non-commercial, attributed use.
