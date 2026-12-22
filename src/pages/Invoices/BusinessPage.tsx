import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CircleCheck, ImagePlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink } from 'react-router'
import { SectionCard } from '../../components/common/SectionCard'
import { useLanguage } from '../../hooks/useLanguage'
import { getBusinessProfile, resizeLogo, saveBusinessProfile } from '../../services/invoiceService'
import type { BusinessProfile } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// Your business details, printed at the top of every invoice.
export function BusinessPage() {
  const profile = useLiveQuery(getBusinessProfile)
  if (!profile) return null
  return <BusinessForm initial={profile} />
}

function BusinessForm({ initial }: { initial: BusinessProfile }) {
  const { t } = useLanguage()
  const b = t.business
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const set = (key: keyof BusinessProfile) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  async function handleLogo(file: File | undefined) {
    if (!file) return
    try {
      const logo = await resizeLogo(file)
      setForm((current) => ({ ...current, logo }))
      setSaved(false)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await saveBusinessProfile(form)
      setSaved(true)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  const field = (key: 'name' | 'phone' | 'email' | 'invoicePrefix', label: string, hint?: string) => (
    <div>
      <label htmlFor={`business-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`business-${key}`}
        value={form[key]}
        onChange={(event) => set(key)(event.target.value)}
        className={inputClass}
      />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <RouterLink to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" />
        {b.back}
      </RouterLink>
      <SectionCard title={b.title} subtitle={b.subtitle}>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {form.logo ? (
                <img src={form.logo} alt={b.logo} className="h-full w-full object-contain" />
              ) : (
                <ImagePlus className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary">
                {b.chooseLogo}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => void handleLogo(event.target.files?.[0])}
                />
              </label>
              {form.logo && (
                <button
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, logo: null }))}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  {b.removeLogo}
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {field('name', b.name)}
            {field('phone', b.phone)}
            {field('email', b.email)}
            {field('invoicePrefix', b.prefix, b.prefixHint)}
          </div>
          <div>
            <label htmlFor="business-address" className={labelClass}>
              {b.address}
            </label>
            <textarea
              id="business-address"
              rows={2}
              value={form.address}
              onChange={(event) => set('address')(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="business-payment" className={labelClass}>
              {b.paymentInfo}
            </label>
            <textarea
              id="business-payment"
              rows={2}
              value={form.paymentInfo}
              placeholder={b.paymentInfoHint}
              onChange={(event) => set('paymentInfo')(event.target.value)}
              className={inputClass}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {saved && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
              <CircleCheck className="h-5 w-5" />
              {b.saved}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto"
          >
            {b.save}
          </button>
        </form>
      </SectionCard>
    </div>
  )
}
