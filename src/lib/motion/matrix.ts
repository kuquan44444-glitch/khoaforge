import { isLite, isStill } from '../device.ts'
import { currentMode } from '../themes.ts'

// The wordmark below the footer: falling code that shows through the letters.
const GLYPHS = '01{}[]=<>/KhoSkill#;+$'
const HUES = [
  [151, 124, 255],
  [121, 98, 244],
  [168, 142, 255],
  [196, 178, 255],
  [137, 118, 255],
  [108, 92, 240],
  [177, 150, 255],
]
// A colour of the loop above, blended with the next one.
function hue(position: number, strength: number) {
  const u = (((position % 1) + 1) % 1) * HUES.length
  const i = Math.floor(u)
  const a = HUES[i % HUES.length]
  const b = HUES[(i + 1) % HUES.length]
  return `rgb(${a.map((v, n) => Math.round((v + (b[n] - v) * (u - i)) * strength)).join(' ')})`
}

export function createMatrix(canvas: HTMLCanvasElement) {
  const layer = () => document.createElement('canvas')
  const [rain, mask] = [layer(), layer()]
  const context = (c: HTMLCanvasElement) => c.getContext('2d')!
  const font = (size: number) => `600 ${size}px "Be Vietnam Pro",sans-serif`
  let columns: { y: number; speed: number }[] = []
  let [width, height, cell, textX, textY, size] = [0, 0, 0, 0, 0, 0]
  let time = 0
  let pointer = -1e4
  let last = 0
  let seen = false
  let visible = false
  let running = false
  const strength = () => (currentMode() === 'dark' ? 1 : 0.8)

  function resize() {
    // Lite mode draws the wordmark once, when the footer first comes into view.
    if (isLite() && !seen) return
    if (!canvas.clientWidth) return
    width = canvas.clientWidth
    const ratio = Math.min(devicePixelRatio || 1, 2)
    const letters = context(mask)
    letters.font = font(100)
    const box = letters.measureText('KhoSkill')
    size = (100 * (width - 6)) / (box.actualBoundingBoxLeft + box.actualBoundingBoxRight)
    const up = (box.actualBoundingBoxAscent * size) / 100
    height = Math.ceil(up + (box.actualBoundingBoxDescent * size) / 100 + 6)
    textX = 3 + (box.actualBoundingBoxLeft * size) / 100
    textY = up + 3
    cell = Math.max(9, Math.min(16, width / 105))
    canvas.style.height = height + 'px'
    for (const c of [canvas, rain, mask]) {
      c.width = Math.round(width * ratio)
      c.height = Math.round(height * ratio)
      context(c).setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    letters.font = font(size)
    letters.fillText('KhoSkill', textX, textY)
    const rows = height / cell
    columns = Array.from({ length: Math.ceil(width / cell) }, () => ({ y: -Math.random() * rows * 1.2, speed: 0.35 + Math.random() * 0.75 }))
    if (isStill() || isLite()) for (let i = 0; i < 90; i++) tick()
    draw()
  }
  function tick() {
    const c = context(rain)
    const dark = currentMode() === 'dark'
    time += 0.0016
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = 'rgb(0 0 0/.04)'
    c.fillRect(0, 0, width, height)
    c.globalCompositeOperation = 'source-over'
    c.font = `500 ${cell * 0.98}px "JetBrains Mono",monospace`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const put = (column: number, row: number, color: string) => {
      const x = (column + 0.5) * cell
      const y = (row + 0.5) * cell
      c.clearRect(x - cell / 2, y - cell / 2, cell, cell)
      c.fillStyle = color
      c.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], x, y)
    }
    columns.forEach((column, i) => {
      const near = Math.max(0, 1 - Math.abs(i * cell - pointer) / 110)
      const from = Math.floor(column.y)
      const color = hue((i * cell) / width - time, strength())
      column.y += column.speed * (1 + near * 1.6)
      const to = Math.floor(column.y)
      for (let row = from + 1; row <= to; row++) {
        if (row > 0) put(i, row - 1, color)
        put(i, row, dark ? '#fff' : '#111')
      }
      if (Math.random() < 0.22 && to > 2) put(i, (Math.random() * to) | 0, color)
      if (column.y * cell > height + cell * 6) {
        column.y = -Math.random() * 8
        column.speed = 0.35 + Math.random() * 0.75
      }
    })
  }
  function draw() {
    if (!width || (isLite() && !seen)) return
    const c = context(canvas)
    const gradient = c.createLinearGradient(0, 0, width, 0)
    for (let i = 0; i <= 14; i++) gradient.addColorStop(i / 14, hue(i / 14 - time, strength()))
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    c.clearRect(0, 0, width, height)
    c.drawImage(rain, 0, 0, width, height)
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(mask, 0, 0, width, height)
    c.globalCompositeOperation = 'source-over'
    c.font = font(size)
    c.fillStyle = c.strokeStyle = gradient
    c.lineJoin = 'round'
    c.globalAlpha = 0.1
    c.fillText('KhoSkill', textX, textY)
    c.globalAlpha = 0.8
    c.lineWidth = 1.5
    c.strokeText('KhoSkill', textX, textY)
    c.globalAlpha = 1
  }
  function loop(now: number) {
    if (!running) return
    if (now - last > 40 && !document.documentElement.dataset.vt) {
      last = now
      tick()
      draw()
    }
    requestAnimationFrame(loop)
  }
  // Runs only while the wordmark is on the screen. Call it again when a preference changed.
  function update() {
    const active = visible && !isStill() && !isLite()
    if (active && !running) requestAnimationFrame(loop)
    running = active
    draw()
  }

  const onMove = (e: PointerEvent) => (pointer = e.clientX - canvas.getBoundingClientRect().left)
  const onLeave = () => (pointer = -1e4)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  const onScreen = new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting
    if (visible && !seen) {
      seen = true
      if (isLite()) resize()
    }
    update()
  })
  onScreen.observe(canvas)
  const sized = new ResizeObserver(resize)
  sized.observe(canvas)
  let stopped = false
  void document.fonts.ready.then(() => stopped || resize())
  return {
    update,
    stop() {
      stopped = true
      running = false
      onScreen.disconnect()
      sized.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
    },
  }
}
