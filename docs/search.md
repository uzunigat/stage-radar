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
