import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type EmptyStateProps = {
  icon: LucideIcon
  message: string
  children?: ReactNode // optional buttons or links
}

// Shown inside a section when there is no data yet.
export function EmptyState({ icon: Icon, message, children }: EmptyStateProps) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center rounded-xl bg-slate-50 px-4 py-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-3 max-w-xs text-sm text-slate-500">{message}</p>
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}