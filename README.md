# StageRadar

Find cybersecurity, software and AI internships across France. Compare listings, save favorites and track applications in a local, French-language dashboard.

![StageRadar dashboard showing cybersecurity internships and details for a selected SOC analyst role](docs/stage-radar.png)

## Run it

You need **Node.js 20+** with npm and **Python 3.10+** available as `python3`. The default search works without API keys.

```sh
git clone https://github.com/uzunigat/stage-radar.git
cd stage-radar
npm ci
npm run dev
```

Open **[StageRadar](http://127.0.0.1:5173)** and click **Actualiser les offres**. The first search can take a few minutes. The progress panel shows which sources responded.

**Updating an existing installation?** Run `npm ci` after pulling these changes to install Leaflet. The map data is included. You need internet access to refresh listings.

**Next time**, run `npm run dev` from the project folder. Press Ctrl+C to stop the server. Keep it on localhost because it has no login.

## Find a match

| To… | Use… |
| --- | --- |
| Select a city on the map | Open **Carte** by the location selector. Choose a dot or city row, then choose it again to clear the location. Darker dots indicate more offers. |
| See internships that allow four months | **Durée du stage → 4 mois compatibles uniquement** |
| Review other advertised lengths separately | **Durée à négocier**. Ask the employer whether four months is possible. |
| Track a private or public listing | **Ajouter une offre** beside the refresh button saves an HTTPS link to favorites in tracking.db. Optional pasted details are classified locally. The page is never fetched. |
| Include listings with no detected duration | **4 mois ou durée non précisée** (default) |
| Find cyber roles at any company | **Cybersécurité** |
| Limit results to security specialists | **Employeurs spécialisés en cyber uniquement** |
| Skip old postings | **Plus de filtres → 30** or **90 derniers jours** (undated offers stay visible) |
| Set aside offers to confirm | **À vérifier** |
| Review new listings or track applications | **Nouveautés**, **Favoris** or **Candidatures** |

Offers are grouped by employer. Click the employer header to show or hide the rest. Filters are remembered between visits.

Triage with the keyboard: **J**/**K** next and previous, **F** favorite, **M** hide, **V** to check. Marking an application **Envoyée** records the date and sets a follow-up reminder 14 days later. You can edit both.

The default ranking puts confirmed four-month matches first. Within each duration group, cybersecurity employers come first. Offers published more than 90 days ago go last. Check the original posting before applying, especially when dates or pay are missing.

## Troubleshooting

- **No results?** Click **Réinitialiser**, then check **Sources de recrutement** for failed requests. Refreshes are manual.
- **Missing favorites?** They live in `tracking.db`, with notes and application status. Back up that file to keep them. Favorites from older versions are imported the first time you open the dashboard in the same browser at the [same address](http://127.0.0.1:5173). The separate `radar.db` file holds listings and search history.
- **Changed the code?** Stop the server and run `npm run dev` again to rebuild.

[Search sources, optional API keys and privacy](docs/search.md) · [Project structure and testing](docs/development.md)

Maintained by [@uzunigat](https://github.com/uzunigat).
