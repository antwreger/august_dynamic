# Dashboard för det dynamiska Astro-bygget

Kör `npm run dev:dashboard` och öppna <http://127.0.0.1:4338/ab-admin-portal/>.
`npm run build:dashboard` bygger förhandsvisningen i `dist-dashboard/`.
`npm run preview:dashboard` visar den färdigbyggda versionen på samma lokala adress.

Dashboarden återanvänder Astro-layouten, formulären och filtren. **Spara** är objektets
enda steg. Du provar flödet med exempeldata och ändringarna slår igenom direkt i
webbläsarens testdata. En framtida anslutning ska ge samma beteende mot det publika API:et.

## Sparflöde

- En flaska, rätt, menysektion, nyhet eller provning sparas med sitt stabila ID. Öppettider
  och kontaktuppgifter är varsitt objekt. Menyordning ändras genom en separat flyttåtgärd.
- Hela listor kan läsas. Skrivvägarna tar emot ett objekt i taget. Objektets revision
  krävs för sparning, radering och återställning. Två ändringar av olika objekt kan
  sparas samtidigt. Vid konflikt behålls både den senast sparade versionen och
  formulärets osparade värden.
- Dryckeslistan behåller minst en synlig flaska, matmenyn minst en rätt och en
  redaktionell lista med publicerat innehåll minst en post. Radering av en hel
  menysektion är uttrycklig. Kontroll av sektionens rätter och deras revisioner
  skyddar ändringar som tillkommit efter att sektionen visades.
- Historiken återställer det enskilda objektet. Förhandsvisningen omvandlar tidigare
  lokalt sparade listversioner till objekthistorik. Webbläsarlås skyddar kontrollen
  och skrivningen även när samma förhandsvisning är öppen i flera flikar.

## Anslutning till ett framtida API

Redigerarna använder den gemensamma transporten i `src/utils/localCmsData.js`.
Förhandsvisningen använder `src/utils/dashboardPreview.js`. Vid en anslutning kan
HTTP-adaptern använda följande kontrakt under `/_cms/` med
`PUBLIC_CMS_WRITE_MODE=object`. Testläget väljer webbläsartransporten separat.

| Objekt | Läsning | Sparning |
| --- | --- | --- |
| Flaska | `GET /items` ger flaskor och revision per flaska. | `PUT /items/<id>` med `{ item, revision }`. |
| Nyhet eller provning | `GET /content/news` respektive `/content/tastings` ger `{ value: { items } }` med revision per post. | `PUT /content/news/<id>` respektive `/content/tastings/<id>` med `{ item, revision }`. |
| Menysektion eller rätt | `GET /content/menu` ger `{ value: { sections }, revision }`. Varje sektion och rätt har revision. Sektionen har även `contentsRevision`. Menyns revision avser ordningen. | `PUT /content/menu/sections/<id>` respektive `/content/menu/dishes/<id>` med `{ item, revision }`. En rätt anger `sectionId`. |
| Menyordning | Revisionen från `GET /content/menu`. | `PATCH /content/menu/order` med `{ id, direction, revision }` där riktningen är −1 eller 1. |
| Öppettider och kontakt | `GET /content/hours` respektive `/content/contact` ger `{ value, revision }`. | `PUT` på samma sökväg med `{ value, revision }`. |

Ett nytt listobjekt använder revision `null`. Radera med `DELETE` på objektets adress
och `If-Match`. Vid radering av sektion skickas även `{ contentsRevision }`.
Läs historik med `GET <objektadress>/history` och jämför en version med
`?version=<commit>`. Återställ med `POST <objektadress>/restore` och
`{ commit, revision }`. Vid en lyckad åtgärd återger meny- och redaktionsrutterna
den aktuella samlingen inklusive revisioner för fortsatt redigering.

Servern behöver autentisera den som redigerar, validera objekt och revision och
kontrollera att listan förblir giltig i samma transaktion. Svaret ska bekräfta att den
nya objektversionen är publik. Det läsande API:ets cache behöver då ogiltigförklaras
för den berörda sidan eller samlingen. Frontendförhandsvisningen provar kontraktet i
webbläsaren.
