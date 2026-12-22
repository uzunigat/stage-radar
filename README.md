# StageRadar

A French-language dashboard for finding cybersecurity, software and AI internships across France. Search employer sites on demand, compare offers side by side and keep track of applications on your computer.

## Quick start

Install Node.js 20 or newer with npm, and Python 3.10 or newer available as `python3`. The backend uses the Python standard library.

```sh
git clone https://github.com/uzunigat/stage-radar.git
cd stage-radar
npm ci
npm run dev
```

Open [StageRadar](http://127.0.0.1:5173) and click **Actualiser les offres**. The first search can take a few minutes. The progress panel reports completed sources and failures. Stop the server with Ctrl+C.

No account or API key is required for the default sources. Keep the server on localhost. It has no login or multi-user access controls.

## Find a stage

- **Duration** — Four-month matches appear first, including ranges such as four to six months. Offers without a detected duration appear separately in the ranking. Use the duration filter to see either group. Explicitly incompatible durations are excluded.
- **Cybersecurity** — The recommended order prioritizes security specialists within each duration group, then cyber roles elsewhere. Select **Cybersécurité** for roles or **Employeurs spécialisés en cyber uniquement** for employers.
- **Compare** — Filter by location, keywords and education level. Select a result to see the description, skills, pay, start date and original listing.
- **Track** — Save favorites, hide irrelevant offers, record applications and write personal notes. **Nouveautés** shows offers first seen on the latest successful refresh.

## Search coverage

| Source | What StageRadar checks |
| --- | --- |
| Ashby, Greenhouse, Lever and SmartRecruiters | Configured employer boards and supported boards discovered through aggregators |
| [JobShift](https://github.com/Jobshift/Alternances-Stages-France-2026) and [Arbeitnow](https://www.arbeitnow.com/blog/job-board-api) | French internships and recent job listings across employers |
| HelloWork and Welcome to the Jungle | A limited sample of public cybersecurity listings with readable structured data |
| Tracked listings | Duration evidence for selected leads in `leads.py` |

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

The SQLite file `radar.db` stores listings, source status and discovery history. Favorites, notes and application status live in browser local storage. Use the same browser profile and localhost address to retain them. Clearing site data removes those records.

Refreshes contact external recruitment sites. Company icons may load from employer domains when you browse results. External search links send the displayed search terms to the selected provider when opened.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build the React interface and start the Python server |
| `npm run build` | Bundle the interface into `app.js` |
| `npm start` | Serve an existing build |
| `npm test` | Run Python and Node tests with offline fixtures |

Edit `employers.py` to extend the board list, `taxonomy.py` to adjust classification and `sort.mjs` to change ranking. Restart with `npm run dev` after edits.

Maintained by [@uzunigat](https://github.com/uzunigat).
