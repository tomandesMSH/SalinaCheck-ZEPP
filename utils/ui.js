// Shared layout and widget helpers for the watch pages (round + square screens).
import { createWidget, deleteWidget, widget, prop, align, text_style, event } from '@zos/ui'
import { getDeviceInfo, SCREEN_SHAPE_ROUND } from '@zos/device'
import { onGesture, offGesture, GESTURE_DOWN } from '@zos/interaction'
import { getScrollTop } from '@zos/page'

const info = getDeviceInfo()
export const W = info.width
export const H = info.height
export const ROUND = info.screenShape === SCREEN_SHAPE_ROUND

// Everything is designed for a 480px screen and scaled.
const S = W / 480
export const px = (n) => Math.round(n * S)

// Round screens lose their corners: keep content inside a narrower column and start lower.
export const X = Math.round(ROUND ? W * 0.12 : W * 0.05)
export const CW = W - 2 * X
export const TOP = ROUND ? Math.round(H * 0.14) : px(20)
export const BOTTOM_PAD = ROUND ? Math.round(H * 0.18) : px(30)

export const C = {
  bg: 0x000000,
  card: 0x1c1c1e,
  cardPress: 0x3a3a3c,
  text: 0xffffff,
  dim: 0x9a9a9f,
  accent: 0xd40000, // stop-sign red
  accentPress: 0x9a0000,
  late: 0xff6b5a,
  ok: 0x4cd964,
  err: 0xff6b5a,
}

export function text(opts) {
  return createWidget(widget.TEXT, {
    color: C.text,
    text_size: px(30),
    align_h: align.LEFT,
    align_v: align.CENTER_V,
    text_style: text_style.ELLIPSIS,
    ...opts,
  })
}

export function rect(opts) {
  return createWidget(widget.FILL_RECT, { color: C.card, radius: px(16), ...opts })
}

// Tappable card: background rect + any child widgets, all forwarding taps to onTap.
export function tappable(bg, children, onTap) {
  const all = [bg, ...children]
  all.forEach((wd) => {
    wd.addEventListener(event.CLICK_DOWN, () => bg.setProperty(prop.COLOR, C.cardPress))
    wd.addEventListener(event.CLICK_UP, () => {
      bg.setProperty(prop.COLOR, C.card)
      onTap()
    })
  })
}

export function button(y, label, onTap) {
  const w = px(220)
  const h = px(72)
  return createWidget(widget.BUTTON, {
    x: Math.round((W - w) / 2),
    y,
    w,
    h,
    radius: h / 2,
    text: label,
    text_size: px(30),
    color: C.text,
    normal_color: C.accent,
    press_color: C.accentPress,
    click_func: onTap,
  })
}

// Line badge in the route's own colours (e.g. Brno tram 1 = red).
export function badge(x, y, line, h) {
  const bh = h || px(48)
  const w = Math.max(bh, px(22) + line.n.length * px(18))
  const bg = line.c != null ? line.c : 0x3a3a3c
  const fg = line.tc != null && line.tc !== line.c ? line.tc : bg > 0xb0b0b0 ? 0x000000 : 0xffffff
  const r = rect({ x, y, w, h: bh, radius: px(10), color: bg })
  const t = text({ x, y, w, h: bh, text: line.n, color: fg, text_size: Math.round(bh * 0.6), align_h: align.CENTER_H })
  return { w, widgets: [r, t] }
}

// Keeps track of widgets that are rebuilt on every refresh.
export function widgetBag() {
  let list = []
  return {
    add(...ws) {
      ws.forEach((w) => w && list.push(w))
      return ws[0]
    },
    clear() {
      list.forEach((w) => deleteWidget(w))
      list = []
    },
  }
}

// "Pull to refresh": a downward swipe while the page is scrolled to the top.
export function onPullDown(cb) {
  onGesture({
    callback: (e) => {
      if (e === GESTURE_DOWN && (getScrollTop() || 0) <= 0) {
        cb()
        return true
      }
      return false
    },
  })
  return () => offGesture()
}

// ---------- time formatting ----------

export function hhmm(t) {
  const d = new Date(t)
  const m = d.getMinutes()
  return `${d.getHours()}:${m < 10 ? '0' : ''}${m}`
}

// Minutes until departure, rounded down; "teď" under a minute.
export function inMinutes(t) {
  const mins = Math.floor((t - Date.now()) / 60000)
  if (mins <= 0) return 'teď'
  if (mins < 60) return `${mins} min`
  return hhmm(t)
}

export function delayText(d) {
  if (d == null) return ''
  if (d === 0) return 'včas'
  return d > 0 ? `+${d} min` : `${d} min`
}

export function updatedText(at) {
  if (!at) return ''
  const mins = Math.floor((Date.now() - at) / 60000)
  return mins <= 0 ? `Aktualizováno ${hhmm(at)}` : `Aktualizováno před ${mins} min`
}

// Parse page params (string JSON from router.push).
export function parseParams(p) {
  if (!p) return {}
  if (typeof p === 'object') return p
  try {
    return JSON.parse(p)
  } catch (e) {
    return {}
  }
}

export const ERR_NO_PHONE = 'Telefon není dostupný. Otevřete aplikaci Zepp a zkontrolujte Bluetooth.'
