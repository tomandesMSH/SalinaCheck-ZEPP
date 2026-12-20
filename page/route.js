// Next connections for a favourite route: departure, arrival, transfers, lines.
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

const AUTO_REFRESH_MS = 3 * 60 * 1000
const TICK_MS = 20 * 1000

function transfersText(n) {
  if (!n) return 'přímý spoj'
  if (n === 1) return '1 přestup'
  return n < 5 ? `${n} přestupy` : `${n} přestupů`
}

function duration(dep, arr) {
  const mins = Math.round((arr - dep) / 60000)
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`
}

Page(
  BasePage({
    state: { route: {}, data: null, busy: false, error: '' },

    onInit(params) {
      this.state.route = parseParams(params)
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
      const r = this.state.route
      if (this.state.busy || !r.from || !r.to) return
      this.state.busy = true
      this.render()
      this.request({ method: 'route.get', params: { from: r.from.id, to: r.to.id } }, { timeout: 30000 })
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

    tick() {
      ;(this.live || []).forEach(({ w, t }) => w.setProperty(prop.TEXT, inMinutes(t)))
      if (this.statusW && this.state.data && !this.state.busy && !this.state.error) {
        this.statusW.setProperty(prop.TEXT, updatedText(this.state.data.at))
      }
    },

    render() {
      const bag = this.bag
      bag.clear()
      this.live = []
      const r = this.state.route
      let y = TOP

      bag.add(text({ x: X, y, w: CW, h: px(40), text: (r.from && r.from.name) || '', text_size: px(28), align_h: align.CENTER_H }))
      y += px(38)
      bag.add(
        text({ x: X, y, w: CW, h: px(40), text: `→ ${(r.to && r.to.name) || ''}`, text_size: px(28), align_h: align.CENTER_H }),
      )
      y += px(42)

      const d = this.state.data
      const err = this.state.error
      const status = this.state.busy ? 'Hledám…' : err || (d ? updatedText(d.at) : '')
      const sh = err ? px(60) : px(32)
      this.statusW = bag.add(
        text({
          x: X,
          y,
          w: CW,
          h: sh,
          text: status,
          text_size: px(22),
          color: err ? C.err : C.dim,
          align_h: align.CENTER_H,
          text_style: err ? text_style.WRAP : text_style.ELLIPSIS,
        }),
      )
      y += sh + px(10)

      const conns = d && !err ? d.conns.filter((c) => c.dep >= Date.now() - 30000) : []
      const cardH = px(156)
      conns.forEach((c) => {
        bag.add(rect({ x: X, y, w: CW, h: cardH - px(10) }))
        const ix = X + px(18)
        const iw = CW - px(36)

        // Line 1: 14:05 → 14:34            in 3 min
        bag.add(text({ x: ix, y: y + px(8), w: iw, h: px(46), text: `${hhmm(c.dep)} → ${hhmm(c.arr)}`, text_size: px(34) }))
        const late = c.d != null && c.d > 0
        const inW = bag.add(
          text({
            x: ix,
            y: y + px(8),
            w: iw,
            h: px(46),
            text: inMinutes(c.dep),
            text_size: px(26),
            align_h: align.RIGHT,
            color: late ? C.late : C.ok,
          }),
        )
        this.live.push({ w: inW, t: c.dep })

        // Line 2: 29 min · 1 transfer · +2 min
        const info = [duration(c.dep, c.arr), transfersText(c.tr)]
        if (c.d != null) info.push(delayText(c.d))
        bag.add(text({ x: ix, y: y + px(54), w: iw, h: px(34), text: info.join(' · '), text_size: px(22), color: C.dim }))

        // Line 3: line badges, as many as fit.
        let bx = ix
        const by = y + px(94)
        const bh = px(42)
        c.lines.forEach((line, i) => {
          if (bx < 0) return
          const est = Math.max(bh, px(22) + line.n.length * px(18))
          if (bx + est > ix + iw) {
            bag.add(text({ x: bx, y: by, w: px(60), h: bh, text: '…', text_size: px(26), color: C.dim }))
            bx = -1
            return
          }
          const b = badge(bx, by, line, bh)
          bag.add(...b.widgets)
          bx += b.w + px(8)
          if (i < c.lines.length - 1 && bx + px(20) < ix + iw) {
            bag.add(text({ x: bx - px(2), y: by, w: px(20), h: bh, text: '›', text_size: px(26), color: C.dim }))
            bx += px(20)
          }
        })
        y += cardH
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
