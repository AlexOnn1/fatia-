import { useEffect, useRef } from 'react'
import { useBrand } from '../context/BrandContext'
import s from './Tablecloth.module.css'

interface Drop {
  x: number
  y: number
  size: number
  speed: number
  spin: number
  angle: number
  alpha: number
}

const SPRITE = 96

function newDrop(width: number, height: number, anywhere: boolean): Drop {
  const depth = Math.random()
  const size = 20 + depth * 34
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -size - Math.random() * height * 0.5,
    size,
    speed: 34 + depth * 62,
    spin: (Math.random() - 0.5) * 1.4,
    angle: Math.random() * Math.PI * 2,
    alpha: 0.16 + depth * 0.26,
  }
}

/**
 * A toalha xadrez atrás de tudo. Fica verde quando o rodízio se paga e recebe a cascata:
 * quanto mais a mesa come, mais comida cai. Um único canvas, parado quando não há o que mostrar.
 */
export function Tablecloth() {
  const { brand, userFinancialStatus, cascadeTotalFatias, cascadeGroupSize } = useBrand()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dropsRef = useRef<Drop[]>([])
  const paid = userFinancialStatus === 'lucro' || userFinancialStatus === 'empate'
  const boost = 1 + (Math.max(1, cascadeGroupSize) - 1) * 0.15
  const wanted = cascadeTotalFatias > 0 ? Math.floor(cascadeTotalFatias * 3 * boost) + 3 : 0

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!canvas || !ctx) return

    const drops = dropsRef.current
    const startedFull = drops.length === 0 && wanted > 20
    let frame = 0
    let last = 0

    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = SPRITE
    const sctx = sprite.getContext('2d')
    if (sctx) {
      sctx.font = `${SPRITE * 0.78}px serif`
      sctx.textAlign = 'center'
      sctx.textBaseline = 'middle'
      sctx.fillText(brand.item.emoji, SPRITE / 2, SPRITE * 0.54)
    }

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (const d of drops) {
        d.y += d.speed * dt
        d.angle += d.spin * dt
        if (d.y > canvas.height + d.size) {
          d.y = -d.size
          d.x = Math.random() * canvas.width
        }
        const cos = Math.cos(d.angle)
        const sin = Math.sin(d.angle)
        ctx.globalAlpha = d.alpha
        ctx.setTransform(cos, sin, -sin, cos, d.x, d.y)
        ctx.drawImage(sprite, -d.size / 2, -d.size / 2, d.size, d.size)
      }
      frame = requestAnimationFrame(draw)
    }

    const sync = () => {
      cancelAnimationFrame(frame)
      const limit = window.innerWidth < 700 ? 70 : 180
      const target = still.matches ? 0 : Math.min(limit, wanted)
      while (drops.length < target) drops.push(newDrop(canvas.width, canvas.height, startedFull))
      drops.length = Math.min(drops.length, target)
      if (target === 0 || document.hidden) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        return
      }
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }

    resize()
    sync()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', sync)
    still.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', sync)
      still.removeEventListener('change', sync)
    }
  }, [wanted, brand.item.emoji])

  return (
    <div className={s.table} data-paid={paid} aria-hidden="true">
      <div className={s.flip} />
      <div className={s.gingham} />
      <canvas ref={canvasRef} className={s.canvas} />
    </div>
  )
}
