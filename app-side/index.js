import { BaseSideService } from '@zeppos/zml/base-side'

// Data source: Transitous (MOTIS 2 API), a free community router that already loads the
// IDS JMK timetables, Czech trains and other regional feeds. No API key.
// Policy: https://transitous.org/api/  Attribution: https://transitous.org/sources/
const DEFAULT_SERVER = 'https://api.transitous.org'
const USER_AGENT = 'SalinaCheck-ZeppOS/1.0'
// Search results are biased towards Brno (city centre).
const BIAS_PLACE = '49.1951,16.6068'

const MAX_DEPARTURES = 8
const MAX_CONNECTIONS = 3

// ---------- settings ----------

function readJson(settings, key, fallback) {
  try {
    const v = JSON.parse(settings.getItem(key) || 'null')
    return v == null ? fallback : v
  } catch (e) {
    return fallback
  }
}

function serverUrl(settings) {
  const s = String(settings.getItem('server') || '')
    .trim()
    .replace(/\/+$/, '')
  return /^https?:\/\/\S+$/.test(s) ? s : DEFAULT_SERVER
}

function favourites(settings) {
  const stops = readJson(settings, 'stops', [])
  const routes = readJson(settings, 'routes', [])
  return {
    stops: (Array.isArray(stops) ? stops : []).filter((s) => s && s.id).map((s) => ({ id: s.id, name: s.name })),
    routes: (Array.isArray(routes) ? routes : [])
      .filter((r) => r && r.from && r.to && r.from.id && r.to.id)
      .map((r) => ({ from: { id: r.from.id, name: r.from.name }, to: { id: r.to.id, name: r.to.name } })),
  }
}

// ---------- helpers ----------

function fail(error, message) {
  return { ok: false, error, message }
}

function ms(iso) {
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : null
}

// Delay in whole minutes, only when the feed says the time is live.
function delayMin(realTime, actual, scheduled) {
  if (!realTime) return null
  const a = ms(actual)
  const s = ms(scheduled)
  if (a == null || s == null) return null
  return Math.round((a - s) / 60000)
}

// "d40000" -> 0xd40000; null if missing.
function color(hex) {
  if (!hex || !/^[0-9a-fA-F]{6}$/.test(hex)) return null
  return parseInt(hex, 16)
}

function lineOf(x) {
  const name = x.routeShortName || x.displayName || x.mode || '?'
  return { n: String(name).slice(0, 6), c: color(x.routeColor), tc: color(x.routeTextColor) }
}

// Short description of a stop for the search list, e.g. "Brno · tramvaj, autobus".
const MODE_NAMES = {
  TRAM: 'tramvaj',
  BUS: 'autobus',
  COACH: 'autobus',
  TROLLEYBUS: 'trolejbus',
  SUBWAY: 'metro',
  FERRY: 'loď',
  REGIONAL_RAIL: 'vlak',
  REGIONAL_FAST_RAIL: 'vlak',
  LONG_DISTANCE: 'vlak',
  HIGHSPEED_RAIL: 'vlak',
  NIGHT_RAIL: 'vlak',
  SUBURBAN: 'vlak',
  RAIL: 'vlak',
}
function describe(item) {
  const town = (item.areas || []).find((a) => a.default) || {}
  const modes = []
  ;(item.modes || []).forEach((m) => {
    const n = MODE_NAMES[m]
    if (n && modes.indexOf(n) < 0) modes.push(n)
  })
  return [town.name, modes.join(', ')].filter(Boolean).join(' · ')
}

AppSideService(
  BaseSideService({
    onInit() {
      this.log('SalinaCheck side service started')
    },

    onRequest(req, res) {
      const p = req.params || {}
      let job
      if (req.method === 'favs.get') job = Promise.resolve({ ok: true, ...favourites(this.settings) })
      else if (req.method === 'stop.get') job = this.getDepartures(p.id)
      else if (req.method === 'route.get') job = this.getConnections(p.from, p.to)
      else return // leave anything else to zml's built-in handlers
      job.then((data) => res(null, data)).catch((e) => res(null, fail('internal', String((e && e.message) || e))))
    },

    // The Settings App cannot reach the network, so it writes a query to settingsStorage
    // ('search') and we answer in 'searchResults'.
    onSettingsChange({ key, newValue }) {
      if (key !== 'search' || !newValue) return
      let q = ''
      try {
        q = String(JSON.parse(newValue).q || '').trim()
      } catch (e) {
        return
      }
      if (q.length < 2) return
      this.searchStops(q).then((out) => {
        this.settings.setItem('searchResults', JSON.stringify({ q, ...out }))
      })
    },

    async getJson(path) {
      const url = serverUrl(this.settings) + path
      let resp
      try {
        resp = await this.fetch({
          url,
          method: 'GET',
          headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
          timeout: 15000,
        })
      } catch (e) {
        this.error('fetch failed %s: %s', url, e && e.message)
        return fail('network', 'Telefon není připojen k internetu.')
      }
      let body = resp.body
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body)
        } catch (e) {
          return fail('parse', 'Server vrátil neplatnou odpověď.')
        }
      }
      if (resp.status === 429) return fail('http', 'Příliš mnoho požadavků. Zkuste to za minutu.')
      if (resp.status < 200 || resp.status >= 300) return fail('http', `Chyba serveru (HTTP ${resp.status}).`)
      if (!body || typeof body !== 'object') return fail('parse', 'Server vrátil neplatnou odpověď.')
      return { ok: true, body }
    },

    async searchStops(q) {
      const r = await this.getJson(
        `/api/v1/geocode?type=STOP&language=cs&place=${BIAS_PLACE}&text=${encodeURIComponent(q)}`,
      )
      if (!r.ok) return { items: [], message: r.message }
      const seen = {}
      const items = []
      ;(Array.isArray(r.body) ? r.body : []).forEach((x) => {
        if (!x || x.type !== 'STOP' || !x.id || seen[x.id] || items.length >= 10) return
        seen[x.id] = true
        items.push({ id: x.id, name: x.name, info: describe(x) })
      })
      return { items, message: items.length ? '' : 'Žádná zastávka nenalezena.' }
    },

    async getDepartures(id) {
      if (!id) return fail('input', 'Chybí zastávka.')
      const r = await this.getJson(`/api/v5/stoptimes?n=24&stopId=${encodeURIComponent(id)}`)
      if (!r.ok) return r
      const now = Date.now() - 60000
      const deps = []
      ;(r.body.stopTimes || []).forEach((s) => {
        const pl = s.place || {}
        if (pl.cancelled || pl.pickupType === 'NOT_ALLOWED' || !pl.departure) return
        const t = ms(pl.departure)
        if (t == null || t < now) return
        const line = lineOf(s)
        deps.push({
          ...line,
          h: String(s.headsign || (s.tripTo && s.tripTo.name) || '').slice(0, 40),
          t,
          d: delayMin(s.realTime, pl.departure, pl.scheduledDeparture),
          p: pl.track || pl.scheduledTrack || '',
        })
      })
      deps.sort((a, b) => a.t - b.t)
      return { ok: true, deps: deps.slice(0, MAX_DEPARTURES), at: Date.now() }
    },

    async getConnections(from, to) {
      if (!from || !to) return fail('input', 'Chybí trasa.')
      const r = await this.getJson(
        `/api/v5/plan?fromPlace=${encodeURIComponent(from)}&toPlace=${encodeURIComponent(to)}` +
          `&numItineraries=${MAX_CONNECTIONS + 1}`,
      )
      if (!r.ok) return r
      const now = Date.now() - 60000
      const conns = []
      ;(r.body.itineraries || []).forEach((it) => {
        const legs = (it.legs || []).filter((l) => l.mode !== 'WALK')
        if (!legs.length) return
        const first = legs[0]
        const last = legs[legs.length - 1]
        // Whole itinerary (includes a walk to a nearby platform, if any): "leave at" / "arrive at".
        const dep = ms(it.startTime || first.startTime)
        const arr = ms(it.endTime || last.endTime)
        if (dep == null || arr == null || dep < now) return
        conns.push({
          dep,
          arr,
          tr: Math.max(0, legs.length - 1),
          d: delayMin(first.realTime, first.startTime, first.scheduledStartTime),
          lines: legs.slice(0, 5).map(lineOf),
        })
      })
      conns.sort((a, b) => a.dep - b.dep)
      if (!conns.length) return fail('empty', 'V nejbližší době nejede žádný spoj.')
      return { ok: true, conns: conns.slice(0, MAX_CONNECTIONS), at: Date.now() }
    },
  }),
)
