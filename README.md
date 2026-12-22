# StageRadar

Find cybersecurity, software and AI internships across France. Compare listings, save favorites and track applications in a local, French-language dashboard.

## Run it

You need **Node.js 20+** with npm and **Python 3.10+** available as `python3`. The default search works without API keys.

```sh
git clone https://github.com/uzunigat/stage-radar.git
cd stage-radar
npm ci
npm run dev
```

Open **[StageRadar](http://127.0.0.1:5173)** and click **Actualiser les offres**. The first search can take a few minutes. The progress panel shows which sources responded.

**Next time**, run `npm run dev` from the project folder. Press Ctrl+C to stop the server. Keep it on localhost because it has no login.

## Find a match

| To… | Use… |
| --- | --- |
| See internships that allow four months | **Durée du stage → 4 mois compatibles uniquement** |
| Include listings with no detected duration | **4 mois ou durée non précisée** (default) |
| Find cyber roles at any company | **Cybersécurité** |
| Limit results to security specialists | **Employeurs spécialisés en cyber uniquement** |
| Review new listings or track applications | **Nouveautés**, **Favoris** or **Candidatures** |

The default ranking puts confirmed four-month matches first. Within each duration group, cybersecurity employers come first. Check the original posting before applying, especially when dates or pay are missing.

## Troubleshooting

- **No results?** Click **Réinitialiser**, then check **Sources de recrutement** for failed requests. Refreshes are manual.
- **Missing favorites?** Use the same browser profile and [local address](http://127.0.0.1:5173). Notes and application status live in browser storage. The separate `radar.db` file holds listings and search history.
- **Changed the code?** Stop the server and run `npm run dev` again to rebuild.

[Search sources, optional API keys and privacy](docs/search.md) · [Project structure and testing](docs/development.md)

Maintained by [@uzunigat](https://github.com/uzunigat).
