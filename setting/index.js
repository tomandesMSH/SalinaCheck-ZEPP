// Settings App, shown in the Zepp phone app (Profile › your watch › App settings › SalinaCheck). UI text is Czech.
// Everything lives in settingsStorage as JSON strings:
//   stops         [{ id, name }]
//   routes        [{ from: { id, name }, to: { id, name } }]
//   routeDraft    { from?, to? }            route being built
//   search        { q, ts }                 query for the Side Service (this page has no network)
//   searchResults { q, items: [{ id, name, info }], message }   written back by the Side Service
//   server        optional MOTIS API base URL (default https://api.transitous.org)
// Writing to settingsStorage re-renders the page.

const RED = '#d40000'
const INK = '#1f1e1d'
const MUTED = '#6b6a68'
const LINE = '#e3e1dc'
const SOFT = '#f1efea'

function getJson(storage, key, fallback) {
  try {
    const v = JSON.parse(storage.getItem(key) || 'null')
    return v == null ? fallback : v
  } catch (e) {
    return fallback
  }
}

function setJson(storage, key, value) {
  storage.setItem(key, JSON.stringify(value))
}

function card(children, extra) {
  return View(
    {
      style: {
        background: '#ffffff',
        border: `1px solid ${LINE}`,
        borderRadius: '12px',
        padding: '16px',
        margin: '0 16px 16px',
        ...extra,
      },
    },
    children.filter(Boolean),
  )
}

function h(text) {
  return Text({ style: { fontSize: '16px', fontWeight: 'bold', color: INK } }, [text])
}

function p(text, style) {
  return Text({ paragraph: true, style: { fontSize: '14px', lineHeight: '20px', color: MUTED, ...style } }, [text])
}

function btn(label, onClick, primary) {
  return Button({
    label,
    style: {
      fontSize: '13px',
      borderRadius: '8px',
      padding: '0 10px',
      marginLeft: '6px',
      color: primary ? '#ffffff' : INK,
      background: primary ? RED : SOFT,
    },
    onClick,
  })
}

function row(left, buttons) {
  return View(
    {
      style: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 0',
        borderBottom: `1px solid ${LINE}`,
      },
    },
    [View({ style: { flex: 1, minWidth: 0 } }, left), View({ style: { display: 'flex', flexDirection: 'row' } }, buttons)],
  )
}

function move(list, i, delta) {
  const j = i + delta
  if (j < 0 || j >= list.length) return list
  const copy = list.slice()
  const tmp = copy[i]
  copy[i] = copy[j]
  copy[j] = tmp
  return copy
}

AppSettingsPage({
  build(props) {
    const storage = props.settingsStorage
    const stops = getJson(storage, 'stops', [])
    const routes = getJson(storage, 'routes', [])
    const draft = getJson(storage, 'routeDraft', {})
    const search = getJson(storage, 'search', {})
    const results = getJson(storage, 'searchResults', {})
    const server = storage.getItem('server') || ''

    const sameStop = (a, b) => a && b && a.id === b.id
    const isFav = (s) => stops.some((x) => sameStop(x, s))

    // ---------- search ----------
    const waiting = search.q && results.q !== search.q
    const shown = !waiting && results.q && results.q === search.q ? results : null

    const searchCard = card([
      h('Najít zastávku'),
      p('Napište název zastávky, např. „Česká“, „Mendlovo“, „Blansko“.', { marginTop: '4px', marginBottom: '12px' }),
      TextInput({
        label: search.q ? `Hledáno: ${search.q}` : 'Klepněte a hledejte',
        placeholder: 'Název zastávky',
        value: '',
        maxLength: 60,
        labelStyle: { fontSize: '15px', color: RED },
        subStyle: { border: `1px dashed ${RED}`, borderRadius: '8px', padding: '12px', textAlign: 'center' },
        onChange: (val) => {
          const q = String(val || '').trim()
          if (q.length >= 2) setJson(storage, 'search', { q, ts: Date.now() })
        },
      }),
      waiting ? p('Hledám… (nechte aplikaci Zepp otevřenou)', { marginTop: '12px' }) : null,
      shown && shown.message ? p(shown.message, { marginTop: '12px', color: '#c2410c' }) : null,
      shown && shown.items && shown.items.length
        ? View(
            { style: { marginTop: '8px' } },
            shown.items.map((s) =>
              row(
                [
                  Text({ style: { fontSize: '15px', color: INK } }, [s.name]),
                  s.info ? p(s.info, { fontSize: '12px', lineHeight: '16px' }) : null,
                ].filter(Boolean),
                [
                  isFav(s)
                    ? btn('Uloženo', () => {})
                    : btn('+ Zastávka', () => setJson(storage, 'stops', stops.concat([{ id: s.id, name: s.name }])), true),
                  btn('Odkud', () => setJson(storage, 'routeDraft', { ...draft, from: { id: s.id, name: s.name } })),
                  btn('Kam', () => setJson(storage, 'routeDraft', { ...draft, to: { id: s.id, name: s.name } })),
                ],
              ),
            ),
          )
        : null,
    ])

    // ---------- route builder ----------
    const canSave = draft.from && draft.to && draft.from.id !== draft.to.id
    const draftCard =
      draft.from || draft.to
        ? card(
            [
              h('Nová trasa'),
              p(`Odkud: ${draft.from ? draft.from.name : '— ve vyhledávání zvolte „Odkud“'}`, { marginTop: '6px', color: INK }),
              p(`Kam: ${draft.to ? draft.to.name : '— ve vyhledávání zvolte „Kam“'}`, { color: INK }),
              View({ style: { display: 'flex', flexDirection: 'row', marginTop: '12px' } }, [
                canSave
                  ? btn(
                      'Uložit trasu',
                      () => {
                        const exists = routes.some((r) => sameStop(r.from, draft.from) && sameStop(r.to, draft.to))
                        if (!exists) setJson(storage, 'routes', routes.concat([{ from: draft.from, to: draft.to }]))
                        storage.removeItem('routeDraft')
                      },
                      true,
                    )
                  : null,
                btn('Prohodit', () => setJson(storage, 'routeDraft', { from: draft.to, to: draft.from })),
                btn('Zrušit', () => storage.removeItem('routeDraft')),
              ].filter(Boolean)),
            ],
            { borderLeft: `4px solid ${RED}` },
          )
        : null

    // ---------- favourites ----------
    const stopsCard = card([
      h(`Oblíbené zastávky (${stops.length})`),
      stops.length
        ? View(
            { style: { marginTop: '4px' } },
            stops.map((s, i) =>
              row(
                [Text({ style: { fontSize: '15px', color: INK } }, [s.name])],
                [
                  btn('↑', () => setJson(storage, 'stops', move(stops, i, -1))),
                  btn('↓', () => setJson(storage, 'stops', move(stops, i, 1))),
                  btn('Odebrat', () => setJson(storage, 'stops', stops.filter((_, k) => k !== i))),
                ],
              ),
            ),
          )
        : p('Zatím žádné. Vyhledejte zastávku nahoře a klepněte na „+ Zastávka“.', { marginTop: '4px' }),
    ])

    const routesCard = card([
      h(`Oblíbené trasy (${routes.length})`),
      routes.length
        ? View(
            { style: { marginTop: '4px' } },
            routes.map((r, i) =>
              row(
                [
                  Text({ style: { fontSize: '15px', color: INK } }, [r.from.name]),
                  p(`> ${r.to.name}`, { fontSize: '14px' }),
                ],
                [
                  btn('⇄', () => {
                    const rev = { from: r.to, to: r.from }
                    const exists = routes.some((x) => sameStop(x.from, rev.from) && sameStop(x.to, rev.to))
                    if (!exists) setJson(storage, 'routes', routes.concat([rev]))
                  }),
                  btn('↑', () => setJson(storage, 'routes', move(routes, i, -1))),
                  btn('Odebrat', () => setJson(storage, 'routes', routes.filter((_, k) => k !== i))),
                ],
              ),
            ),
          )
        : p('Zatím žádné. Ve vyhledávání klepněte u jedné zastávky na „Odkud“, u druhé na „Kam“ a pak na „Uložit trasu“.', { marginTop: '4px' }),
      routes.length ? p('⇄ přidá zpáteční trasu.', { marginTop: '8px', fontSize: '12px' }) : null,
    ])

    // ---------- advanced ----------
    const serverCard = card([
      h('Zdroj dat'),
      p(
        'Jízdní řády pocházejí z Transitous (transitous.org), bezplatného komunitního vyhledávače spojení, který obsahuje IDS JMK, české vlaky i další regiony. API klíč není potřeba. Brno zatím nezveřejňuje živá data, proto jsou časy podle jízdního řádu; zpoždění se zobrazí tam, kde živá data existují.',
        { marginTop: '4px' },
      ),
      p(`Server: ${server || 'https://api.transitous.org (výchozí)'}`, { marginTop: '8px', fontFamily: 'monospace', fontSize: '12px', color: INK }),
      View({ style: { marginTop: '8px' } }, [
        TextInput({
          label: 'Změnit server (pro pokročilé)',
          placeholder: 'https://vas-motis-server.example',
          value: '',
          maxLength: 200,
          labelStyle: { fontSize: '14px', color: RED },
          onChange: (val) => {
            const v = String(val || '').trim().replace(/\/+$/, '')
            if (/^https?:\/\/\S+$/.test(v)) storage.setItem('server', v)
          },
        }),
      ]),
      server ? View({ style: { marginTop: '8px' } }, [btn('Použít výchozí server', () => storage.removeItem('server'))]) : null,
      p('Jen pro vlastní server MOTIS 2 se stejným API.', { marginTop: '8px', fontSize: '12px' }),
    ])

    return View({ style: { background: '#f7f6f3', minHeight: '100vh', paddingTop: '16px' } }, [
      View({ style: { margin: '0 16px 16px' } }, [
        Text({ style: { fontSize: '22px', fontWeight: 'bold', color: INK } }, ['SalinaCheck']),
        p('Odjezdy a spojení po Brně a Jihomoravském kraji na vašich hodinkách.', { marginTop: '4px' }),
      ]),
      searchCard,
      draftCard,
      stopsCard,
      routesCard,
      serverCard,
      p('Data: transitous.org/sources (CC BY a další otevřené licence).', {
        margin: '0 16px 24px',
        fontSize: '12px',
        textAlign: 'center',
      }),
    ].filter(Boolean))
  },
})
