# SalinaCheck

A Zepp OS mini-app for public transport in **Brno and South Moravia (IDS JMK)**: departure
boards for your favourite stops and the next connections for your favourite routes, on your watch.

The app's screens (watch and phone settings) are in Czech. Interactive demo:
<https://tomandes.eu/SalinaCheck-ZEPP/> (source in `docs/index.html`).

```
app.js              App entry (zml BaseApp)
page/index.js       Home: favourite stops and routes (cached on the watch, works offline)
page/stop.js        Departure board: line, direction, minutes, scheduled time, platform, delay
page/route.js       Next 3 connections: leave → arrive, duration, transfers, lines
utils/ui.js         Shared layout for round + square screens, badges, pull-to-refresh
app-side/index.js   Side Service (in the Zepp phone app): all fetching and parsing
setting/index.js    Settings App (in the Zepp phone app): stop search, favourites, server
app.json            Manifest: round ("r") and square ("s") screens, API 3.0+
```

## Data source

[Transitous](https://transitous.org) is a free, community-run route planner (MOTIS 2). It already
loads the IDS JMK timetables (from KORDIS JMK / DPMB), Czech trains and other regional feeds, so
one API gives both departure boards and real journey planning with transfers. **No API key is
needed.**

- Departures: `GET /api/v5/stoptimes?stopId=…&n=24`
- Connections: `GET /api/v5/plan?fromPlace=…&toPlace=…&numItineraries=4`
- Stop search: `GET /api/v1/geocode?type=STOP&text=…` (biased towards Brno)

**Delays:** KORDIS publishes no public live feed (its live data goes to Google only, and the IDS
JMK map API needs auth), so Brno times are **scheduled**. The app shows a delay ("+2 min") only
where the feed reports live data (Prague PID has it today). If a Brno live feed reaches
Transitous later, delays appear automatically.

**Terms:** Transitous is meant for free and open-source, non-commercial apps, on a best-effort
basis. Apps must link to <https://transitous.org/sources/> (each screen shows "Data:
transitous.org/sources"). The app only calls the API when you open a screen, tap Obnovit (Refresh) or pull
down, and every 3 minutes while a board stays open. If you plan heavier use, ask in the Transitous
Matrix channel or run your own MOTIS server and set it under **Data source** in the settings.

## How it works

1. In the **Settings App** you search for stops. The Settings App has no network access, so it
   writes the query to `settingsStorage` (`search`). The Side Service sees the change, calls the
   geocoder and writes the matches back (`searchResults`).
2. Favourites are saved in `settingsStorage` as `stops` and `routes`.
3. On the watch, each page asks the Side Service (`favs.get`, `stop.get`, `route.get`). The Side
   Service fetches and trims the data to a few hundred bytes (line, colour, headsign, epoch time,
   delay, platform) before sending it over Bluetooth.
4. The watch counts minutes down locally and only re-fetches every 3 minutes.

## Using it on the watch

- **Home:** tap a stop or a route. Pull down at the top, or tap **Obnovit**, to reload favourites.
- **Stop:** each row shows the line badge (in the line's own colour), direction, scheduled time
  and platform, and minutes until departure on the right. Delays show under the minutes when live.
- **Route:** each card shows `leave → arrive`, "N min", duration, transfers and the line chain
  (e.g. `1 › 44`).
- **Errors:** "Telefon není připojen k internetu." when the phone is offline. "Telefon není dostupný…" when
  the watch can't reach the Zepp app (Bluetooth off, app closed). The home list stays visible
  offline from the watch's cache.

## Setup

Requirements: Node.js 18+, the Zepp OS CLI and a Zepp account in developer mode.

```bash
npm i -g @zeppos/zeus-cli
npm install
```

1. **App ID:** `app.json` uses `1093201` as a placeholder. Create an app in the
   [Zepp developer console](https://console.zepp.com/) and put its App ID in `app.json`
   (`app.appId`), or installing on a real watch fails.
2. **Simulator:** install the Zepp OS Simulator, start it, then run `zeus dev` and pick a round and
   a square device to check both layouts.
3. **Real watch:** in the Zepp phone app enable developer mode (Profile › Settings › About, tap the
   Zepp logo 7 times). Then run `zeus preview`, choose your watch and scan the QR code in the Zepp
   app (Profile › Developer mode › Scan).
4. **Add favourites:** Zepp app › Profile › your watch › App settings › **SalinaCheck**.
   - Search a stop (keep the Zepp app open while it searches).
   - **+ Zastávka** saves it as a favourite stop.
   - **Odkud** (from) on one stop and **Kam** (to) on another, then **Uložit trasu**. **⇄** in the list adds the
     return trip.
5. Open SalinaCheck on the watch.

`zeus build` creates the `.zab` package in `dist/`.

## Notes

- Stop IDs look like `cz-IDS-JMK_U1146N176` (Transitous IDs). Train stations come from the national
  rail feed (`cz-CZPTT_…`) and are listed separately from the IDS JMK stop of the same name. Both
  work, and the IDS JMK stop also lists trains that call there.
- Times are formatted in the watch's local time zone.
- Night lines in Brno have black badges with yellow numbers, matching the official colours.
