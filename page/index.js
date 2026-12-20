// Home: favourite stops and routes. Tap one to open its departure board / connections.
import { BasePage } from '@zeppos/zml/base-page'
import { setStatusBarVisible, align, text_style } from '@zos/ui'
import { push } from '@zos/router'
import { LocalStorage } from '@zos/storage'
import { X, CW, W, TOP, BOTTOM_PAD, C, px, text, rect, divider, tappable, button, widgetBag, onPullDown, ERR_NO_PHONE } from '../utils/ui'

const storage = new LocalStorage()
const CACHE_KEY = 'favs'

function loadCache() {
  try {
    return JSON.parse(storage.getItem(CACHE_KEY, '') || 'null')
  } catch (e) {
    return null
  }
}

Page(
  BasePage({
    state: { favs: null, busy: false, status: '', isError: false },

    build() {
      setStatusBarVisible(false)
      this.bag = widgetBag()
      // Show the cached list straight away (works offline), then ask the phone for changes.
      this.state.favs = loadCache()
      this.render()
      this.offPull = onPullDown(() => this.refresh())
      this.refresh()
    },

    refresh() {
      if (this.state.busy) return
      this.state.busy = true
      this.setStatus('Načítám…', false)
      this.request({ method: 'favs.get' }, { timeout: 15000 })
        .then((res) => {
          if (res && res.ok) {
            const favs = { stops: res.stops || [], routes: res.routes || [] }
            this.state.favs = favs
            storage.setItem(CACHE_KEY, JSON.stringify(favs))
            this.state.status = ''
          } else {
            this.state.status = (res && res.message) || 'Něco se pokazilo.'
            this.state.isError = true
          }
        })
        .catch(() => {
          this.state.status = this.state.favs ? 'Offline: zobrazuji uložený seznam.' : ERR_NO_PHONE
          this.state.isError = true
        })
        .finally(() => {
          this.state.busy = false
          this.render()
        })
    },

    setStatus(msg, isError) {
      this.state.status = msg
      this.state.isError = isError
      this.render()
    },

    render() {
      const bag = this.bag
      bag.clear()
      let y = TOP

      bag.add(text({ x: X, y, w: CW, h: px(44), text: 'SalinaCheck', text_size: px(30), color: C.dim, align_h: align.CENTER_H }))
      y += px(52)

      const favs = this.state.favs || { stops: [], routes: [] }
      const rowH = px(84)
      const gap = 0

      const section = (label) => {
        bag.add(text({ x: X, y, w: CW, h: px(36), text: label, text_size: px(22), color: C.dim }))
        y += px(40)
        bag.add(divider(y - px(2)))
      }

      if (favs.stops.length) {
        section('Zastávky')
        favs.stops.forEach((s) => {
          const bg = bag.add(rect({ x: X, y, w: CW, h: rowH }))
          const t = bag.add(text({ x: X, y, w: CW, h: rowH, text: s.name || s.id, text_size: px(34) }))
          bag.add(divider(y + rowH - px(2)))
          tappable(bg, [t], () => push({ url: 'page/stop', params: JSON.stringify({ id: s.id, name: s.name }) }))
          y += rowH + gap
        })
        y += px(24)
      }

      if (favs.routes.length) {
        section('Trasy')
        const rh = px(100)
        favs.routes.forEach((r) => {
          const bg = bag.add(rect({ x: X, y, w: CW, h: rh }))
          const a = bag.add(text({ x: X, y: y + px(8), w: CW, h: px(44), text: r.from.name, text_size: px(32) }))
          const b = bag.add(text({ x: X, y: y + px(50), w: CW, h: px(42), text: `> ${r.to.name}`, text_size: px(26), color: C.dim }))
          bag.add(divider(y + rh - px(2)))
          tappable(bg, [a, b], () => push({ url: 'page/route', params: JSON.stringify(r) }))
          y += rh + gap
        })
        y += px(8)
      }

      if (!favs.stops.length && !favs.routes.length && !this.state.busy) {
        bag.add(
          text({
            x: X,
            y,
            w: CW,
            h: px(150),
            text: 'Zatím nic oblíbeného.\nZastávky a trasy přidáte v aplikaci Zepp v nastavení aplikace SalinaCheck.',
            text_size: px(24),
            color: C.dim,
            align_h: align.CENTER_H,
            text_style: text_style.WRAP,
          }),
        )
        y += px(160)
      }

      if (this.state.status) {
        bag.add(
          text({
            x: X,
            y,
            w: CW,
            h: px(64),
            text: this.state.status,
            text_size: px(22),
            color: this.state.isError ? C.err : C.dim,
            align_h: align.CENTER_H,
            text_style: text_style.WRAP,
          }),
        )
        y += px(70)
      }

      y += px(16)
      bag.add(...button(y, 'Obnovit', () => this.refresh()))
      y += px(72) + px(16)
      bag.add(
        text({
          x: 0,
          y,
          w: W,
          h: px(30),
          text: 'Data: transitous.org/sources',
          text_size: px(18),
          color: C.dim,
          align_h: align.CENTER_H,
        }),
      )
      y += px(30) + BOTTOM_PAD
      // Invisible spacer so the last row can scroll clear of a round bezel.
      bag.add(rect({ x: 0, y, w: 1, h: 1, color: C.bg }))
    },

    onDestroy() {
      if (this.offPull) this.offPull()
    },
  }),
)
