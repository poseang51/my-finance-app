import type { ReactNode } from 'react'

type SectionCardProps = {
  title: string
  subtitle?: string
  action?: ReactNode // optional link or button shown on the right of the title
  className?: string
  children: ReactNode
}

// White card with a title, used for every dashboard section.
export function SectionCard({ title, subtitle, action, className = '', children }: SectionCardProps) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  )
}