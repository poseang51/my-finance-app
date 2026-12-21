type ProgressBarProps = {
  value: number
  max: number
  // 'budget': green -> amber at 80% -> red over 100%
  // 'goal':   always green (more is better)
  mode?: 'budget' | 'goal'
  label?: string
}

// A horizontal bar that fills up from 0 to max.
export function ProgressBar({ value, max, mode = 'budget', label }: ProgressBarProps) {
  const percent = max > 0 ? (value / max) * 100 : 0
  const width = Math.min(100, Math.max(0, percent))

  let color = 'bg-success'
  if (mode === 'budget' && percent > 100) color = 'bg-red-500'
  else if (mode === 'budget' && percent >= 80) color = 'bg-warning'

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
    >
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${width}%` }} />
    </div>
  )
}
