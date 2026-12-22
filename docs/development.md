# Development

Start with the [installation instructions](../README.md#run-it). Run commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build the frontend and start the server |
| `npm run build` | Bundle React into the ignored file `frontend/app.js` |
| `npm start` | Serve the existing build |
| `npm test` | Run offline Python and JavaScript tests |

## Where to make changes

| Task | Files |
| --- | --- |
| Change the dashboard or filters | [App.jsx](../frontend/App.jsx) and [components](../frontend/components/) |
| Change sorting or visual styles | [sort.mjs](../frontend/sort.mjs) and [style.css](../frontend/style.css) |
| Change HTTP routes | [server.py](../server.py) |
| Add a board or tag a cybersecurity employer | [employers.py](../backend/employers.py) |
| Fetch or normalize job listings | [providers.py](../backend/providers.py), [discovery.py](../backend/discovery.py) |
| Read public posting pages | [web_jobs.py](../backend/web_jobs.py), [public_pages.py](../backend/public_pages.py) |
| Adjust duration, tags, start date or pay | [taxonomy.py](../backend/taxonomy.py) |
| Update tracked links or dated ratings | [leads.py](../backend/leads.py), [ratings.py](../backend/ratings.py) |
| Change saved favorites, notes or statuses | [tracking.py](../backend/tracking.py), [useTracking.js](../frontend/useTracking.js) |
| Change grouping, reminders or remembered filters | [triage.mjs](../frontend/triage.mjs), [settings.mjs](../frontend/settings.mjs) |
| Change caching or refresh logic | [repository.py](../backend/repository.py) |
| Add regression tests | [tests](../tests/) |

## Refresh flow

1. [useOffers.js](../frontend/useOffers.js) reads cached listings from `GET /api` when the page loads.
2. **Actualiser les offres** sends `POST /refresh`. The backend queries sources concurrently and streams one JSON line per completed source.
3. SQLite retains the last successful response for each source. The backend filters and deduplicates results, then sends a final JSON line with the dashboard data.
4. React filters and sorts that data locally. Saving an offer or a note sends `POST /tracking`, which writes to `tracking.db`. It is separate from `radar.db` because a refresh locks that file.

Use a temporary database in tests. Keep `radar.db`, `tracking.db`, credentials, generated files and personal notes out of commits.
