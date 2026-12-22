import { useRef, useState, type PointerEvent } from 'react'
import { useLanguage } from '../../hooks/useLanguage'

type SignaturePadProps = {
  onDone: (dataUrl: string) => void
  onCancel: () => void
}

// Draw a signature with a finger, pen or mouse. Saved as a transparent PNG.
export function SignaturePad({ onDone, onCancel }: SignaturePadProps) {
  const { t } = useLanguage()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    const context = canvasRef.current!.getContext('2d')!
    const { x, y } = point(event)
    context.lineWidth = 5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.strokeStyle = '#0f2a6b'
    context.beginPath()
    context.moveTo(x, y)
    drawing.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const context = canvasRef.current!.getContext('2d')!
    const { x, y } = point(event)
    context.lineTo(x, y)
    context.stroke()
    setEmpty(false)
  }

  function clear() {
    const canvas = canvasRef.current!
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height)
    setEmpty(true)
  }

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        width={600}
        height={240}
        aria-label={t.business.drawHere}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
        className="h-40 w-full touch-none rounded-xl border-2 border-dashed border-slate-300 bg-white"
      />
      <p className="text-xs text-slate-500">{t.business.drawHere}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={empty}
          onClick={() => onDone(canvasRef.current!.toDataURL('image/png'))}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {t.business.useSignature}
        </button>
        <button
          type="button"
          onClick={clear}
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {t.business.clear}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          {t.customers.cancel}
        </button>
      </div>
    </div>
  )
}
