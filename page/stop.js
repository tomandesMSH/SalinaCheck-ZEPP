// Departure board for one stop: line, direction, minutes until departure, delay when live.
import { BasePage } from '@zeppos/zml/base-page'
import { setStatusBarVisible, align, text_style, prop } from '@zos/ui'
import {
  X,
  CW,
  W,
  TOP,
  BOTTOM_PAD,
  C,
  px,
  text,
  rect,
  badge,
  button,
  widgetBag,
  onPullDown,
  hhmm,
  inMinutes,
  delayText,
  updatedText,
  parseParams,
  ERR_NO_PHONE,
} from '../utils/ui'

const AUTO_REFRESH_MS = 3 * 60 * 1000 // refetch while the board stays open
const TICK_MS = 20 * 1000 // recount minutes locally

Page(
  BasePage({
    state: { stop: {}, data: null, busy: false, error: '' },

    onInit(params) {
      this.state.stop = parseParams(params)
    },

    build() {
      setStatusBarVisible(false)
      this.bag = widgetBag()
      this.render()
      this.offPull = onPullDown(() => this.refresh())
      this.refresh()
      this.timer = setInterval(() => {
        const d = this.state.data
        if (d && Date.now() - d.at >= AUTO_REFRESH_MS) this.refresh()
        else this.tick()
      }, TICK_MS)
    },

    refresh() {
      if (this.state.busy || !this.state.stop.id) return
      this.state.busy = true
      this.render()
      this.request({ method: 'stop.get', params: { id: this.state.stop.id } }, { timeout: 25000 })
        .then((res) => {
          if (res && res.ok) {
            this.state.data = res
            this.state.error = ''
          } else {
            this.state.error = (res && res.message) || 'Něco se pokazilo.'
          }
        })
        .catch(() => {
          this.state.error = ERR_NO_PHONE
        })
        .finally(() => {
          this.state.busy = false
          this.render()
        })
    },

    // Recount "x min" labels without rebuilding the page (no flicker, keeps scroll position).
    tick() {
      ;(this.live || []).forEach(({ w, t }) => w.setProperty(prop.TEXT, inMinutes(t)))
      if (this.statusW && this.state.data && !this.state.busy && !this.state.error) {
        this.statusW.setProperty(prop.TEXT, updatedText(this.state.data.at))
      }
    },

    render() {
      const bag = this.bag
      this.live = []
      bag.clear()
      let y = TOP

      bag.add(
        text({
          x: X,
          y,
          w: CW,
          h: px(48),
          text: this.state.stop.name || 'Zastávka',
          text_size: px(32),
          align_h: align.CENTER_H,
        }),
      )
      y += px(48)

      const d = this.state.data
      const status = this.state.busy ? 'Načítám…' : this.state.error || (d ? updatedText(d.at) : '')
      this.statusW = bag.add(
        text({
          x: X,
          y,
          w: CW,
          h: this.state.error ? px(60) : px(32),
          text: status,
          text_size: px(22),
          color: this.state.error ? C.err : C.dim,
          align_h: align.CENTER_H,
          text_style: this.state.error ? text_style.WRAP : text_style.ELLIPSIS,
        }),
      )
      y += (this.state.error ? px(60) : px(32)) + px(10)

      // Drop departures that have already left since the last fetch.
      const deps = d ? d.deps.filter((x) => x.t >= Date.now() - 30000) : []
      if (d && !deps.length) {
        bag.add(text({ x: X, y, w: CW, h: px(60), text: 'V nejbližší době nic nejede.', color: C.dim, align_h: align.CENTER_H }))
        y += px(70)
      }

      const rowH = px(96)
      const minW = px(116)
      deps.forEach((dep) => {
        bag.add(rect({ x: X, y, w: CW, h: rowH - px(8) }))
        const b = badge(X + px(12), y + px(20), dep)
        bag.add(...b.widgets)

        const tx = X + px(12) + b.w + px(12)
        const tw = CW - (tx - X) - minW - px(8)
        bag.add(text({ x: tx, y: y + px(6), w: tw, h: px(42), text: dep.h, text_size: px(28) }))

        // Second line: scheduled time, platform, delay (when the feed has live data).
        const parts = [hhmm(dep.t - (dep.d || 0) * 60000)]
        if (dep.p) parts.push(`nást. ${dep.p}`)
        bag.add(text({ x: tx, y: y + px(46), w: tw, h: px(36), text: parts.join(' · '), text_size: px(22), color: C.dim }))

        const late = dep.d != null && dep.d > 0
        const minLabel = bag.add(
          text({
            x: X + CW - minW - px(12),
            y: y + px(6),
            w: minW,
            h: px(42),
            text: inMinutes(dep.t),
            text_size: px(30),
            align_h: align.RIGHT,
            color: late ? C.late : C.text,
          }),
        )
        this.live.push({ w: minLabel, t: dep.t })
        if (dep.d != null) {
          bag.add(
            text({
              x: X + CW - minW - px(12),
              y: y + px(46),
              w: minW,
              h: px(36),
              text: delayText(dep.d),
              text_size: px(22),
              align_h: align.RIGHT,
              color: late ? C.late : C.ok,
            }),
          )
        }
        y += rowH
      })

      y += px(8)
      bag.add(button(y, 'Obnovit', () => this.refresh()))
      y += px(72) + px(16)
      bag.add(text({ x: 0, y, w: W, h: px(30), text: 'Data: transitous.org/sources', text_size: px(18), color: C.dim, align_h: align.CENTER_H }))
      y += px(30) + BOTTOM_PAD
      bag.add(rect({ x: 0, y, w: 1, h: 1, color: C.bg }))
    },

    onDestroy() {
      if (this.timer) clearInterval(this.timer)
      if (this.offPull) this.offPull()
    },
  }),
)
