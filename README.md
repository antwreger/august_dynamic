# August Bistro Dynamic

Det dynamiska Astro-bygget för August Bistro återanvänder restaurangens design och
läser innehåll från det publika produktions-API:et. Dashboarden kan förhandsvisas
separat med objektsparning i webbläsaren.

## Kom igång

Installera Node.js 24 med npm och Git. Kör från repots rot.

```sh
npm ci
npm run dev:dynamic -- --port 4332
```

Öppna <http://127.0.0.1:4332>. Starta dashboarden i en annan terminal med
`npm run dev:dashboard` och öppna <http://127.0.0.1:4338/ab-admin-portal/>.
Den använder testdata i webbläsaren. [Dashboardens sparflöde och API-kontrakt](docs/DASHBOARD_FRONTEND.md)

Det statiska referensbygget startas med `npm run dev` och byggs med `npm run build`.
För det äldre lokala CMS-flödet, se [lokalt CMS och återställning](docs/LOCAL_CMS.md).
Kör `npm test` för kodkontrollerna.

## Hitta rätt

| Område | Filer |
| --- | --- |
| Publika sidor och SEO | `astro/pages/`, `astro/layouts/PublicLayout.astro` |
| Delade komponenter och stil | `src/components/`, `astro/styles/`, `src/*.css` |
| CMS-gränssnitt | `astro/islands/LocalCms.jsx`, `src/components/admin/` |
| Git, Access och publiceringsstatus i beta | `cloudflare/` |
| Beta-bygge, workflow och driftinstruktion | `scripts/build-beta.mjs`, `cloudflare/content-repository/publish-beta.yml`, [Cloudflare beta](docs/CLOUDFLARE_BETA.md) |
| Kvalitetskontroller | `qa/*.test.mjs`, [.github/workflows/check.yml](.github/workflows/check.yml) |

**Spara** versionshanterar en ändring i det privata betainnehållsrepot. **Publicera** startar byggkontroll och driftsättning från låsta kod- och innehållsversioner. `astro/data/` och det lokala CMS:ets `.local-cms/` är separata från betan.

## Äldre drift

Vite-sidan kan fortfarande köras med `npm run dev:legacy` och byggas med `npm run build:legacy`. Den äldre driften och `platform-api/` dokumenteras i [DEPLOYMENT.md](DEPLOYMENT.md) och [UPDATE.MD](UPDATE.MD).

## Lokalt dynamiskt experiment

Installera med `npm ci` och kör `npm run dev:dynamic -- --port 4332` från den lokala grenen
`dynamic-experiment`. Öppna <http://127.0.0.1:4332>. Experimentet läser den publika katalogen,
matmenyn, nyheter, provningar och öppettider från augustbistro.se:s produktions-API över HTTPS.
Kontaktuppgifterna kommer från den lokala projektfilen. Administration och bokningsåtgärder är spärrade.

`npm run build:dynamic` bygger serverversionen i `dist-ssr/`. Kör
`PORT=4333 npm run preview:dynamic` för att testa det färdiga bygget lokalt. Vanliga
`npm run dev`, `npm run build` och `npm run preview` använder det statiska läget.

API-adresser, tidsgräns, cache och datamappning finns i `astro/experiment/publicContent.mjs`.
Vid läsfel loggar terminalen vilken källa som gav fel. Efter ett kort avbrott kan sidan visa senaste
lyckade svar med en synlig markering. När inget aktuellt eller tidigare svar finns visas ett felläge.

### Förhandsvisa dashboardens frontend

Kör `npm run dev:dashboard` och öppna <http://127.0.0.1:4338/ab-admin-portal/>.
Frontendförhandsvisningen återanvänder Astro-dashboarden och sparar ändringar direkt per
objekt i webbläsarens exempeldata. [Sparskydd och framtida API-kontrakt](docs/DASHBOARD_FRONTEND.md)
