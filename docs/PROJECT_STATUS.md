# Projektstatus – August Bistro Dynamic

Det dynamiska bygget fortsätter på `main` i
[`antwreger/august_dynamic`](https://github.com/antwreger/august_dynamic).
Historiken nedan dokumenterar arbetet i det ursprungliga Astro-projektet.

## Dashboardens frontend 2026-12-03

`npm run dev:dashboard` öppnar den befintliga Astro-dashboarden som en separat
frontendförhandsvisning. De sex redigerarna sparar direkt per objekt. Publiceringsfältet
har tagits bort i det läget. Exempeldata och objekthistorik sparas i webbläsaren.
[Dashboardens frontend](DASHBOARD_FRONTEND.md) beskriver kontrollerna och API-kontraktet.

## Lokalt dynamiskt experiment 2026-12-03

På den lokala grenen `dynamic-experiment` kan Astro serverrendera publikt innehåll från
produktions-API:et med separata start- och byggkommandon. Administration och bokning är
spärrade i läget. Kontakt visas från projektets lokala kontaktfil.

Övergången börjar med den nya publika designen medan restaurangen redigerar
innehållet i den befintliga dashboarden. Före ett publikt byte behöver
innehållsuppdateringar, bokning, direktlänkar och återgång verifieras. Byte av
dashboard blir ett senare beslut.

## Kompakt dashboard för testbetan 2026-12-03

Alla dashboardsektioner använder Dryckeslistans rubrik, testlägesmarkering, meny för fler åtgärder och kompakta publiceringspanel. Knappar för att lägga till och redigera i listor följer samma stil. Guldfärgen fyller den valda kategoriknappen och den aktuella sidan i mobilmenyn. Betareleasen använder den redan publicerade innehållsversionen från `dashboard-test`.

Flask-, nyhets- och provningsredigerarna öppnas med **Tillbaka till listan** synlig ovanför rubriken, även när listan var nedscrollad.

Matmenyn visar sektionsåtgärder vid rubriken och rättens åtgärder bredvid namn, pris och beskrivning. Sparbekräftelser försvinner automatiskt.

## Testbeta och publiceringspanel 2026-12-03

Den skyddade betan använder `dashboard-test`. Det tomma startläget driftsattes och verifierades i [körning 47127692296](https://github.com/antwreger/august_bistro_beta_content/actions/runs/47127692296). Publiceringspanelen ligger längst ned i samtliga sektioner och följer den aktiva versionen. Publiceringskontrollen tillåter en beställning åt gången och spärrar innehållets `main` från betadriftsättning. Ordinarie innehåll har återlästs ur en oberoende lokal Git-kopia och byggts med 182 flaskor, 15 rätter, noll nyheter och två provningar.

## Gemensamma arbetsvyer i CMS genomförda lokalt 2026-12-03

Matmeny, Öppettider, Kontaktuppgifter, Aktuellt och Provningar följer nu Dryckeslistans sidhuvud och åtgärdshierarki. Matmenyn har sektionsskapande i dialog. Aktuellt och Provningar har kompakta listor, egna redigeringsvyer och tillgänglig svensk riktextkontroll. Öppettider och redaktörsvyer visar förhandsvisningsknappen ovanför formuläret på smal skärm. Historiken visar aktuell version och en jämförelse före återställning. Publicering sker fortfarande separat. Verifierat med isolerade data i Chrome och WebKit samt lokala och driftade CMS-fixturer, utan driftsättning.

## Referensvy för CMS genomförd lokalt 2026-12-03

Dryckeslistan har en responsiv tabell med pris, kategorival, sökning, träffantal och samlade radåtgärder. Bara dolda flaskor märks i listan. Nya flaskor är synliga som standard och kan döljas i redigeraren. Skapa och redigera flaska använder en egen arbetsvy med grupperade fält. Publiceringsstatus ligger i en kompakt gemensam yta. Alla sex redigerare varnar före förlust av osparat arbete, och sparfältet ligger i dokumentflödet. Isolerade Chrome- och WebKit-prov, 22 CMS-tester, lokala flödestester för katalog och redaktionellt innehåll samt Astro- och Vite-byggen passerade.

## Fokusmarkering för dryckessökning justerad lokalt 2026-12-03

Sökfälten i Astro-CMS och den publika dryckeskatalogen använder kopparfärg på den befintliga ramen vid fokus. I högkontrastläge används systemets fokusfärg. Tryck, tangentbord och rensning verifierades i Chrome på 320, 390 och 1440 px samt WebKit på 390 px. Astro-bygget passerade.

## Sektionsflytt i Matmenyn genomförd lokalt 2026-12-03

**Flytta sektion** visar aktuell placering och alternativen **Flytta upp** och **Flytta ned** i sektionsrubriken. En sparad flytt bekräftar den nya placeringen och återför fokus till den flyttade sektionen. Vid sparfel visas felet i sektionen och alternativen ligger kvar. Chrome på 320, 390 och 1440 px, WebKit på 390 px, sex CMS-tester samt Astro- och Vite-byggen passerade med isolerat innehåll.

## Driftsatt och grundflöde verifierat 2026-12-02

Hemsidan och CMS:et kör nu bakom Cloudflare Access: `https://august-bistro-beta.antwreger.workers.dev` respektive `/ab-admin-portal/`. Detta ersätter historiska uppgifter nedan om att endast kontrollsidan är driftsatt.

- Slutlig [Actions-publicering 46934746265](https://github.com/antwreger/august_bistro_beta_content/actions/runs/46934746265) är godkänd. Cloudflare-version: `f98d0956-6d22-4fbf-b83b-82b0cf17566f`.
- Låst byggkod: `7b534338f8932d2b4f48a25dd1d5cec8b1158f20`. Publicerat innehåll: `c3ad91a6ad2329bc402a7108a3923d4860765976`; fingerprint `9f32767a98d6fa9315e5a0be78a6043929a703b03a1b825650c04ad82d2baf79`.
- Verkligt CMS-test: befintlig testflaska fick tillfällig fritext, sparades i privat Git, publicerades via CMS-knappen ([46934522539](https://github.com/antwreger/august_bistro_beta_content/actions/runs/46934522539)) och texten visades i katalogen. Historiken återställde originalet, som publicerades igen. Alla flask- och innehållsblobs matchar före testet; lagerantal/ID och övriga 182 flaskor är bevarade. Endast testets Git-historik/publiceringsmetadata tillkommer. Inget testinnehåll från denna kontroll finns kvar publikt.
- CMS visar nu ”Alla sparade ändringar är publicerade” och inaktiv Publicera-knapp. Sessionen fungerar efter omladdning/navigering. Verifierade 161 whiskey + 22 rom, katalogsökning/detaljer, startsidans utseende, öppna/stäng bokningsdialog, språk/title/description/canonical/Open Graph/Restaurant/noindex. Inga konsolfel i kontrollerade vyer. Oinloggad åtkomst omdirigeras till Access.
- Ett verkligt statusfel rättades: GitHubs eventfiltrerade körningslista missade nya dispatch-jobb. Status matchar nu begärans unika titel i workflowets körningslista utan eventfilter. Alla nio relevanta CMS-tester passerar, med regression för pågående/lyckat/misslyckat jobb. Rättningen är pushad och ingår i slutpubliceringen.
- Första deployment [46932718780](https://github.com/antwreger/august_bistro_beta_content/actions/runs/46932718780) samt båda CMS-publiceringar är gröna. Byggkontroller för låst innehåll och aktuell begäran passerar. 183 flaskor, 16 rätter, fem nyheter och två provningar byggs. Projektets dokumentation är inte build-output.

Avgränsning: ingen ny fullständig visuell mobil-/no-JavaScript-kontroll, separat anonym assetkontroll, ny bilduppladdning, redaktionell sparning/radering/återställning eller avsiktligt misslyckad distansbuild har körts i denna livekontroll. Dessa har tidigare isolerade lokala tester; fria Workers-gränser vid större uppladdning, oberoende backup och verkliga enheter återstår. Open Graph-bildens produktionsadress behöver verifieras inför lansering. Lokal Cloudflare-session gav 401 vid separat efterkontroll; den separata Actions-nyckeln fungerar för publicering.

Nästa rekommenderade steg: användartest av testmiljön och en avgränsad kompletterande livekontroll av bilder/redaktionellt CMS. Produktion, DNS, originalrepo och databas är orörda. Inga riktiga bokningsutskick aktiveras. Ingen UX-overhaul eller ny migrationsfas har påbörjats.

## Fas 1 förberedd lokalt

Astro är standard för utveckling och bygge. Lokala CMS-publiceringar skriver till innehållskatalogens förhandsvisning. Kodrepot har en PR-kontroll, och workflowmallen för beta läser den driftsatta jämförelsebasen även vid validering. Ändringarna är verifierade lokalt. Det installerade betaworkflowet uppdateras separat vid godkänd driftsättning.

## Historiska migrationsanteckningar

Nedanstående beskriver tidigare etapper. Aktuella startkommandon och dataflöden beskrivs i [README](../README.md) och [driftguiden](CLOUDFLARE_BETA.md).

## Genomfört

1. Avgränsad inventering av React 19/Vite 7-appen, routing, CSS, innehållshämtning och SEO.
2. Separat Astro 7.4.13 med officiell React-integration 7.1.9. Startsidan förrenderas med återanvänd design, lokala verifierade öppettider och små islands. Karusellens verkliga övertoning på 1,6s har verifierats.
3. `/meny`: fyra sektioner och 16 rätter från en verifierad lokal publik snapshot. Presentation delas med Vite.
4. `/dryck`: 160 whiskey och 22 rom med original-ID:n, alla publika detaljer i HTML, lokal sökning, kategorier, OR/AND-filter, resultatantal och URL-återställning. Native produktdetaljer går att öppna utan JavaScript. Gin exkluderas som i originalet; lagerantal, dolda flaskor och administrativa revisioner publiceras inte.
5. Lokalt CMS på `/ab-admin-portal`: befintlig `BottleManager` skriver en JSON-fil per flaska till en ignorerad lokal Git-katalog. Skapa, redigera, dölj, radera, historik och återställning stöds med versionskontroll. Sparning och lokal publicering är separata. Publicering kör en riktig Astro-build med egen cache/output och behåller den fungerande katalogen om validering/build misslyckas. Tester använder en isolerad projektkopia, inte riktiga användardata.
6. Katalogens lokala CMS-flöde färdigställt: **Borttagna flaskor** återställer senast sparat innehåll med samma ID, synlighet och lagerantal. Borttagningsposter i historiken kan inte väljas som innehåll. Separat säkerhetskopiering och återställning till ny innehållskatalog dokumenteras i `docs/LOCAL_CMS.md`; ingen automatisk/extern backup har konfigurerats.
7. Aktuellt migrerat: `/aktuellt`, statisk sidindelning och `/news/<id>` med förrenderade artiklar, metadata, lokal bild och delad bokningsinteraktion. Befintlig design bevaras; kortpresentation delas med Vite. Ny 404-sida återanvänder originalets utseende. Livesidans nyhetskälla innehöll noll inlägg; fem tydligt märkta lorem ipsum-artiklar och en AI-genererad illustrationsbild har lagts till på användarens uttryckliga begäran. Ersätt testinnehållet före beta/produktion. Se `docs/STATIC_NEWS.md`.
8. Dryckesprovningar migrerade: `/dryckesprovningar` och båda `/tasting/<id>` med verifierad lokal publik snapshot och lokala bilder. Befintliga ID:n, ordning, innehåll och design bevaras. Bokningsdialogen får valt datum/tid/titel; vanlig bordsbokning förblir separat. Inga riktiga utskick. En passerad provning och en fullbokad-markering finns i originalet och bevaras; platsantal är inte verifierad aktuell tillgänglighet. Se `docs/STATIC_TASTINGS.md`.

9. Matmeny, öppettider och kontakt kopplade till lokal JSON/Git. Befintliga meny-/öppettidsredigerare återanvänds. Menyn har stabila sektions-/rätt-ID:n och sparas som ett dokument med versionskontroll; timmar och kontakt är separata dokument. Historik/återställning och gemensam publicering bygger alla publika uppgifter från samma version. Footer och Restaurant-schema använder samma kontaktkälla. Storlekskontroll stoppar oväntad menykrympning; fel vid bygge/hanterat filbyte behåller tidigare publicering. Inga nya beroenden.

10. Aktuellt och provningar anslutna till lokalt CMS med återanvända riktextredigerare. Listorna lagras separat med stabila ID:n, revisionskontroll och historik som även återställer borttagna poster. Lokal bildoptimering/uppladdning ger autentiserad utkastvisning; privata hashnamngivna bildfiler bevaras i Git. Publiceringen bygger inlägg och kopierar bara refererade bilder till statisk output. JSON, HTML och publik bildkatalog rullas tillbaka vid hanterat publiceringsfel. Extern Git-lagring och tjänster är fortsatt uppskjutna; inga nya beroenden.

## Struktur och gränser

`astro/pages`, `astro/layouts/PublicLayout.astro`, `astro/islands` och `astro/data` utgör nya sidan. `src/components` och `src/utils/bottleData.js` delas med Vite/CMS. `scripts/cms` är den lokala JSON-/Git-tjänsten. Gammal Vite-app och `platform-api` finns kvar som referens men används inte som backend för Astro-CMS:et.

Befintlig CSS-importordning, bilder och fonter återanvänds. Statisk SEO finns i layouten; samtliga Astro-lägen har noindex. Full sitemap/omdirigeringar återstår. Båda byggverktygen skyddar `docs/`; output är `dist-astro/`, `dist-vite/` och `dist-pages/`.

## Verifiering

- Astro- och Vite-build godkända; projektdokumentationen bevarades byte-för-byte vid byggkontrollerna.
- Katalogens 182 poster, sökning/filter, URL-länkar, tangentbord och no-JavaScript-detaljer verifierade i Chrome på 1440×900 och 390×844. Även de avgränsade kategoriförändringarna har kontrollerats: synliga rubriker, ingen ”Alla”-knapp och avval med nytt klick. Astro/Vite-jämförelsen passerar.
- 16 tester för CMS/datakontrakt, Git-sparning, samtidighetskonflikter, idempotenta försök, validering, radering/återställning, misslyckad commit/build och avbruten operation passerar. De nya testerna verifierar listan över borttagna flaskor, skydd mot föråldrad återställning samt återhämtning av privat innehåll och Git-historik från en separat kopia utan originalkatalogen. Befintligt `bottle-ui-regression.mjs` passerar.
- Isolerat Chrome-test verifierar skapa → redigera/dölja → riktig Astro-build → radera → återställa via listan på mobil, samt individuell versionshistorik. ID, dold status och lagerantal bevaras vid återställning; privata data saknas i publiceringen. HTTP-test verifierar session, origin/CSRF och HttpOnly-cookie. Inga externa skrivningar eller ändringar av riktiga katalogfiler gjordes.
- Privata lokala filer blockeras med tidig devserver-middleware, även via kodade adresser och `/@fs`. Direkt HTTP-kontroll passerar efter omstart av utvecklingsservern.
- Aktuellt: 3 nya kontraktstester passerar (19 totalt med katalog/CMS). Isolerad build med tom nyhetskälla visar originalets tomläge. Chrome-jämförelsen mot sparad Vite-referens matchar layout/typografi/färger för list- och detaljsida på desktop/mobil. Sidindelning och artiklar fungerar utan JavaScript; metadata, lokala bilder, bokningsdialog, mobilmeny och riktig HTTP 404 verifierade. Inga oväntade externa anrop eller JavaScript-/hydrationsfel. Admin-CSS har isolerats till CMS-routen för att undvika påverkan på publika nyhetskort.
- Provningar: 4 nya kontraktstester passerar (23 totalt). Isolerade builds verifierar tom källa och femposter med statisk sidindelning, utan ändring av riktiga data. Chrome-jämförelsen matchar originalets layout/typografi/färger för listan och båda detaljsidorna på 1440/390 px. Förval, testutskick utan nätverksanrop, stängning/fokus, vanlig bordsbokning, mobilmeny, no-JavaScript och HTTP 404 passerar; inga JavaScript-/hydrationsfel. Aktuellt-regressionen passerar efter delning av listlayout och utökning av bokningsinteraktionen. Testskript och avgränsningar finns i `docs/STATIC_TASTINGS.md`.
- Testfiler: `qa/astro-catalogue.mjs`, `qa/catalogue-contract.test.mjs`, `qa/local-cms.test.mjs`, `qa/local-cms-e2e.mjs`. Playwright finns separat; `PLAYWRIGHT_MODULE`, `CHROME_PATH` och `QA_OUT` kan anges. Resultat/bilder ligger utanför kodrepot i `../astro-catalogue-checks/`, `../astro-catalogue-ux-checks/` och `../local-cms-checks/`.

- Utökat CMS: 6 nya tester verifierar separata dokument, stabila meny-ID:n, konflikter, historik, validering, storleksvakt samt rollback efter ett sent publiceringsfel. Totalt 29 kontrakts-/lagringstester. Isolerat Chrome-test verifierar verklig menyredigering, öppettider, mobil kontaktredigering, Git-sparning, gemensam Astro-publicering, uppdaterad footer/Restaurant-schema och opublicerad återställning. Riktiga användardata ändrades inte av testerna.

- Aktuellt/bilder/provningar: 6 nya tester (35 totalt) täcker bevarat befintligt privat innehåll, bildsignatur/storlek, deduplicering, ID:n, konflikter, radering/återställning och gemensam rollback av bilder/JSON/HTML. Isolerat Chrome-test verifierar skapa → ladda upp bild → sparfel och retry → publicera → radera → återställa för Aktuellt samt mobil skapa/redigera/radera/återställ för provningar. Statiska artiklar, bilder, metadata och fallback-alt fungerar utan JavaScript/CMS. Externa och privata bildreferenser förekommer inte i publicerad HTML. Alla tester arbetar på kopior, inte användarens data.

## Kvar före produktionssättning

- Publikt produktionsläge och separata produktionsbehörigheter.
- Bokningar hela vägen till restaurangens inkorg.
- Godkänd innehållsmigrering, oberoende backup och övad återställning.
- Kundtest av Access/CMS, verifiering av media och en kort kontroll av verkliga mobiler och SEO.
