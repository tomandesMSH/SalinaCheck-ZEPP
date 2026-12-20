# Zastávka

A Zepp OS mini-app for public transport in **Brno and South Moravia (IDS JMK)**: live departure
boards for your favourite stops and the next connections for your favourite routes, on your watch.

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

- **Home:** tap a stop or a route. Pull down at the top, or tap **Refresh**, to reload favourites.
- **Stop:** each row shows the line badge (in the line's own colour), direction, scheduled time
  and platform, and minutes until departure on the right. Delays show under the minutes when live.
- **Route:** each card shows `leave → arrive`, "in N min", duration, transfers and the line chain
  (e.g. `1 › 44`).
- **Errors:** "No internet on the phone." when the phone is offline. "Phone not reachable…" when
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
4. **Add favourites:** Zepp app › Profile › your watch › App settings › **Zastávka**.
   - Search a stop (keep the Zepp app open while it searches).
   - **+ Stop** saves it as a favourite stop.
   - **From** on one stop and **To** on another, then **Save route**. **⇄** in the list adds the
     return trip.
5. Open Zastávka on the watch.

`zeus build` creates the `.zab` package in `dist/`.

## Notes

- Stop IDs look like `cz-IDS-JMK_U1146N176` (Transitous IDs). Train stations come from the national
  rail feed (`cz-CZPTT_…`) and are listed separately from the IDS JMK stop of the same name. Both
  work, and the IDS JMK stop also lists trains that call there.
- Times are formatted in the watch's local time zone.
- Night lines in Brno have black badges with yellow numbers, matching the official colours.
