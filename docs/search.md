# Search and privacy

[Back to setup](../README.md)

## Search coverage

| Source | What StageRadar checks |
| --- | --- |
| Ashby, Greenhouse, Lever and SmartRecruiters | Configured employer boards and supported boards discovered through aggregators |
| [JobShift](https://github.com/Jobshift/Alternances-Stages-France-2026) and [Arbeitnow](https://www.arbeitnow.com/blog/job-board-api) | French internships and recent job listings across employers |
| HelloWork and Welcome to the Jungle | A limited sample of public cybersecurity listings with readable structured data |
| Tracked listings | Duration evidence for selected leads in [`backend/leads.py`](../backend/leads.py) |

Searches run when you click refresh. Other search shortcuts open external sites. The **Entreprises** and **Sources de recrutement** panels show which boards responded. A failed source can leave cached offers visible.

Coverage is incomplete. Sites can change, block requests or require JavaScript. Duration, location, skills and pay are inferred from listing text. Ratings are dated employee-review snapshots. Check the original listing for availability and requirements before applying.

### Optional sources

Set these environment variables in the shell that starts StageRadar. Restart the server after changing them.

| Integration | Variables |
| --- | --- |
| France Travail job offers API | `FT_CLIENT_ID` and `FT_CLIENT_SECRET` |
| [Google Jobs via SerpApi](https://serpapi.com/google-jobs-api) | `SERPAPI_KEY` |

SerpApi uses three searches per refresh and may incur charges. Keep credentials out of source files. StageRadar does not load a .env file automatically.

## Privacy

The SQLite file `radar.db` stores listings, source status and discovery history. Favorites, notes and application status live in `tracking.db`. Both stay on your computer and are ignored by Git. The browser only keeps display settings and filters, plus the original copy of any favorites imported from an older version.

Refreshes contact external recruitment sites. Company icons may load from employer domains when you browse results. External search links send the displayed search terms to the selected provider when opened.

## City map

**Carte** displays counts for the active tab and filters across metropolitan France, including Corsica. The location selection narrows the results while keeping other cities selectable. The map counts individual offers before employer grouping. Marker opacity and size use a logarithmic scale relative to the busiest city. Zoom with the + and − controls or pinch to distinguish nearby cities.

Coordinates are resolved locally. For multi-location labels the first recognised commune is used. A department in parentheses disambiguates names, otherwise the most populous metropolitan match is used. La Défense has its own approximate point. Listings without a recognised location remain available in the results.

Data retrieved 22 December 2026 under the [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence-2-0/).

- [API Géo communes](https://geo.api.gouv.fr/communes?fields=nom,centre,population,codeDepartement) supplies metropolitan names, departments and centres in population order in backend/communes.tsv.
- [IGN Admin Express via Grégoire David](https://github.com/gregoiredavid/france-geojson) supplies simplified department geometries rounded to three decimal places in frontend/departments.json.
- [Leaflet](https://leafletjs.com/) renders both layers locally. No tile requests or external geocoding are needed.
