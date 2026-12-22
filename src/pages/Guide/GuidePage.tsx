import {
  ArrowLeftRight,
  Cloud,
  DatabaseBackup,
  Lock,
  ReceiptText,
  Smartphone,
  Store,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Link as RouterLink } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import type { Translations } from '../../i18n'

type StepId = keyof Translations['guide']['steps']

const STEPS: { id: StepId; icon: LucideIcon; link?: string }[] = [
  { id: 'install', icon: Smartphone },
  { id: 'accounts', icon: Wallet, link: '/accounts' },
  { id: 'record', icon: ReceiptText, link: '/expense/new' },
  { id: 'transfer', icon: ArrowLeftRight, link: '/transfer' },
  { id: 'plan', icon: Target, link: '/budgets' },
  { id: 'sales', icon: Store, link: '/settings?tab=general' },
  { id: 'backup', icon: DatabaseBackup, link: '/backup' },
  { id: 'sync', icon: Cloud, link: '/settings?tab=sync' },
  { id: 'privacy', icon: Lock, link: '/settings?tab=security' },
]

// Getting started: a short walk-through for new users, in Khmer and English.
export function GuidePage() {
  const { t } = useLanguage()
  const g = t.guide

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl bg-linear-to-br from-primary to-[#1e3a8a] p-6 text-[#ffffff] shadow-sm">
        <h2 className="text-xl font-bold">{g.heading}</h2>
        <p className="mt-1 text-sm text-blue-100">{g.intro}</p>
      </div>

      <ol className="space-y-3">
        {STEPS.map(({ id, icon: Icon, link }, index) => {
          const step = g.steps[id]
          return (
            <li key={id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex gap-4">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                  <span className="absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                    {index + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{step.title}</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-600">
                    {step.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  {link && (
                    <RouterLink
                      to={link}
                      className="mt-3 inline-flex rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-primary hover:border-primary"
                    >
                      {step.action} →
                    </RouterLink>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
