# SalinaCheck

Mini-aplikace pro Zepp OS pro MHD v **Brně a Jihomoravském kraji (IDS JMK)**: odjezdové tabule
oblíbených zastávek a nejbližší spoje oblíbených tras přímo na hodinkách.

Aplikace (hodinky i nastavení v telefonu) je česky. Interaktivní ukázka:
<https://tomandes.eu/SalinaCheck-ZEPP/> (zdroj v `docs/index.html`).

```
app.js              Vstupní bod aplikace (zml BaseApp)
page/index.js       Domů: oblíbené zastávky a trasy (uložené v hodinkách, fungují i offline)
page/stop.js        Odjezdy: linka, směr, minuty, čas podle jízdního řádu, nástupiště, zpoždění
page/route.js       3 nejbližší spoje: odjezd > příjezd, délka cesty, přestupy, linky
utils/ui.js         Společný layout pro kulaté i čtvercové displeje, badge linek, stažení dolů
app-side/index.js   Side Service (v aplikaci Zepp v telefonu): veškeré stahování a zpracování dat
setting/index.js    Settings App (v aplikaci Zepp v telefonu): hledání zastávek, oblíbené, server
app.json            Manifest: kulaté („r“) a čtvercové („s“) displeje, API 3.0+
```

## Zdroj dat

[Transitous](https://transitous.org) je bezplatný komunitní vyhledávač spojení (MOTIS 2).
Obsahuje jízdní řády IDS JMK (od KORDIS JMK / DPMB), české vlaky i další regiony, takže jedno API
umí odjezdové tabule i skutečné vyhledávání spojení s přestupy. **API klíč není potřeba.**

- Odjezdy: `GET /api/v5/stoptimes?stopId=…&n=24`
- Spojení: `GET /api/v5/plan?fromPlace=…&toPlace=…&numItineraries=4`
- Hledání zastávek: `GET /api/v1/geocode?type=STOP&text=…` (se zvýhodněním Brna)

**Zpoždění:** časy v Brně jsou zatím **podle jízdního řádu**. KORDIS sice zveřejňuje otevřený feed
[GTFS Realtime](https://kordis-jmk.cz/gtfs/gtfsReal.dat) (CC BY 4.0), ale jsou v něm jen polohy
vozidel a upozornění, ne zpoždění (TripUpdates). Zpoždění („+2 min“) aplikace ukáže jen tam, kde ho
Transitous má (dnes třeba pražská PID). Jakmile ho Transitous bude mít i pro Brno, objeví se
automaticky.

**Podmínky:** Transitous je určený pro bezplatné, open-source a nekomerční aplikace a funguje
na principu „best effort“. Aplikace musí odkazovat na <https://transitous.org/sources/> (každá
obrazovka má v patičce „Data: transitous.org/sources“). Aplikace volá API jen při otevření
obrazovky, po klepnutí na Obnovit nebo stažení dolů a pak každé 3 minuty, dokud je tabule
otevřená. Pokud plánujete větší zátěž, ozvěte se v Matrix kanálu Transitous, nebo si spusťte
vlastní server MOTIS a nastavte ho v nastavení v sekci **Zdroj dat**.

## Jak to funguje

1. V **Settings App** hledáte zastávky. Settings App nemá přístup k internetu, takže dotaz zapíše
   do `settingsStorage` (`search`). Side Service změnu zachytí, zavolá geokodér a výsledky zapíše
   zpět (`searchResults`).
2. Oblíbené se ukládají do `settingsStorage` jako `stops` a `routes`.
3. Každá stránka v hodinkách se ptá Side Service (`favs.get`, `stop.get`, `route.get`). Side
   Service stáhne data a ořeže je na pár set bajtů (linka, barva, směr, čas v epoch ms, zpoždění,
   nástupiště), než je pošle přes Bluetooth.
4. Hodinky odpočítávají minuty samy a data znovu stahují jen každé 3 minuty.

## Ovládání na hodinkách

- **Domů:** klepněte na zastávku nebo trasu. Seznam oblíbených znovu načtete stažením dolů na
  začátku stránky nebo tlačítkem **Obnovit**.
- **Zastávka:** každý řádek ukazuje badge linky (v barvě linky), směr, čas podle jízdního řádu
  a nástupiště, vpravo pak minuty do odjezdu. Pokud jsou k dispozici živá data, pod minutami se
  ukáže zpoždění.
- **Trasa:** každý spoj ukazuje `odjezd > příjezd`, „za N min“, délku cesty, počet přestupů
  a řetěz linek (např. `1 › 44`).
- **Chyby:** „Telefon není připojen k internetu.“, když je telefon offline. „Telefon není
  dostupný…“, když se hodinky nespojí s aplikací Zepp (vypnutý Bluetooth, zavřená aplikace).
  Seznam na domovské obrazovce zůstává díky uložené kopii v hodinkách vidět i offline.

## Instalace

Požadavky: Node.js 18+, Zepp OS CLI a účet Zepp v režimu vývojáře.

```bash
npm i -g @zeppos/zeus-cli
npm install
```

1. **App ID:** `app.json` používá `1093201` jen jako zástupnou hodnotu. Vytvořte aplikaci
   v [Zepp developer console](https://console.zepp.com/) a její App ID zapište do `app.json`
   (`app.appId`), jinak instalace na skutečné hodinky selže.
2. **Simulátor:** nainstalujte Zepp OS Simulator, spusťte ho, pak spusťte `zeus dev` a vyberte
   kulaté i čtvercové zařízení, abyste ověřili oba layouty.
3. **Skutečné hodinky:** v aplikaci Zepp v telefonu zapněte režim vývojáře (Profil › Nastavení ›
   O aplikaci, 7× klepněte na logo Zepp). Pak spusťte `zeus preview`, vyberte hodinky a naskenujte
   QR kód v aplikaci Zepp (Profil › Režim vývojáře › Skenovat).
4. **Přidání oblíbených:** aplikace Zepp › Profil › vaše hodinky › Nastavení aplikací ›
   **SalinaCheck**.
   - Vyhledejte zastávku (během hledání nechte aplikaci Zepp otevřenou).
   - **+ Zastávka** ji uloží mezi oblíbené zastávky.
   - Klepněte na **Odkud** u jedné zastávky a **Kam** u druhé, pak na **Uložit trasu**. **⇄**
     v seznamu přidá zpáteční trasu.
5. Otevřete SalinaCheck na hodinkách.

`zeus build` vytvoří balíček `.zab` ve složce `dist/`.

## Poznámky

- ID zastávek vypadají jako `cz-IDS-JMK_U1146N176` (ID z Transitous). Vlakové stanice pocházejí
  z celostátního železničního feedu (`cz-CZPTT_…`) a ve výsledcích jsou zvlášť od stejnojmenné
  zastávky IDS JMK. Fungují obě a zastávka IDS JMK ukazuje i vlaky, které tam zastavují.
- Časy se zobrazují v místním časovém pásmu hodinek.
- Noční linky v Brně mají černé badge se žlutými čísly podle oficiálních barev.
