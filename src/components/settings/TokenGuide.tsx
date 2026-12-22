import { ChevronDown, ExternalLink, ShieldAlert } from 'lucide-react'
import { useLanguage } from '../../hooks/useLanguage'

// GitHub page that creates a token with only the "gist" permission (name already filled in).
export const TOKEN_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=MY%20FINANCE%20APP%20sync'
const SIGNUP_URL = 'https://github.com/signup'

// "First time with GitHub?" step-by-step help, opened with one tap.
// Used on the Sync card and on the welcome screen ("sign in with sync").
export function TokenGuide() {
  const { t } = useLanguage()
  const g = t.tokenGuide

  return (
    <details className="group rounded-xl border border-blue-200 bg-blue-50/60 text-sm text-slate-700">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 font-semibold text-primary">
        {g.title}
        <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
      </summary>
      <ol className="space-y-3 px-3 pb-3">
        {g.steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-slate-800">{step.title}</p>
              <p className="text-slate-600">{step.text}</p>
              {index === 0 && (
                <a
                  href={SIGNUP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  github.com/signup
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {index === 1 && (
                <a
                  href={TOKEN_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  {t.sync.openGithub}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="mx-3 mb-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-900">
        <ShieldAlert className="h-5 w-5 shrink-0" />
        {g.safety}
      </p>
    </details>
  )
}
