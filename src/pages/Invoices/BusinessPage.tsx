import { useLiveQuery } from 'dexie-react-hooks'
import { SalesTabs } from '../../components/invoice/SalesTabs'
import { CircleCheck, ImagePlus, PenLine, QrCode } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { SectionCard } from '../../components/common/SectionCard'
import { safeImage } from '../../utils/safeImage'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { SignaturePad } from '../../components/invoice/SignaturePad'
import { useLanguage } from '../../hooks/useLanguage'
import { getBusinessProfile, resizeLogo, saveBusinessProfile } from '../../services/invoiceService'
import type { BusinessProfile } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// Your business details, printed on every invoice.
export function BusinessPage() {
  const profile = useLiveQuery(getBusinessProfile)
  if (!profile) return null
  return <BusinessForm initial={profile} />
}

type ImageKey = 'logo' | 'paymentQr' | 'signature'

function BusinessForm({ initial }: { initial: BusinessProfile }) {
  const { t } = useLanguage()
  const b = t.business
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [drawing, setDrawing] = useState(false)

  const update = (change: Partial<BusinessProfile>) => {
    setForm((current) => ({ ...current, ...change }))
    setSaved(false)
  }

  async function handleImage(key: ImageKey, file: File | undefined, maxSize: number) {
    if (!file) return
    try {
      update({ [key]: await resizeLogo(file, maxSize) })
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

  const field = (
    key: 'name' | 'phone' | 'email' | 'invoicePrefix' | 'quotationPrefix' | 'receiptPrefix',
    label: string,
    hint?: string,
  ) => (
    <div>
      <label htmlFor={`business-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`business-${key}`}
        value={form[key]}
        onChange={(event) => update({ [key]: event.target.value })}
        className={inputClass}
      />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )

  const textArea = (key: 'address' | 'paymentInfo' | 'paymentTerms', label: string, hint?: string, rows = 2) => (
    <div>
      <label htmlFor={`business-${key}`} className={labelClass}>
        {label}
      </label>
      <textarea
        id={`business-${key}`}
        rows={rows}
        value={form[key]}
        placeholder={hint}
        onChange={(event) => update({ [key]: event.target.value })}
        className={inputClass}
      />
    </div>
  )

  // A picture box with "choose" and "remove" buttons.
  const picture = (key: ImageKey, icon: ReactNode, chooseLabel: string, maxSize: number, extra?: ReactNode) => (
    <div className="flex items-center gap-4">
      <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#ffffff]">
        {form[key] ? <img src={safeImage(form[key])} alt="" className="h-full w-full object-contain" /> : icon}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary">
          {chooseLabel}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            data-image={key}
            onChange={(event) => void handleImage(key, event.target.files?.[0], maxSize)}
          />
        </label>
        {extra}
        {form[key] && (
          <button
            type="button"
            onClick={() => update({ [key]: null })}
            className="rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            {b.removeLogo}
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SalesTabs />
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <SectionCard title={b.title} subtitle={b.subtitle}>
          <div className="space-y-5">
            {picture('logo', <ImagePlus className="h-7 w-7 text-slate-400" />, b.chooseLogo, 256)}
            <div className="grid gap-4 sm:grid-cols-2">
              {field('name', b.name)}
              {field('phone', b.phone)}
              {field('email', b.email)}
              {field('invoicePrefix', b.prefix, b.prefixHint)}
              {field('quotationPrefix', b.quotationPrefix, b.quotationPrefixHint)}
              {field('receiptPrefix', b.receiptPrefix, b.receiptPrefixHint)}
            </div>
            {textArea('address', b.address)}
            <div>
              <span className={labelClass}>{b.itemPhotos}</span>
              <SegmentedControl
                ariaLabel={b.itemPhotos}
                value={form.showItemPhotos ? 'show' : 'hide'}
                onChange={(value) => update({ showItemPhotos: value === 'show' })}
                options={[
                  { value: 'show', label: b.itemPhotosShow },
                  { value: 'hide', label: b.itemPhotosHide },
                ]}
              />
              <p className="mt-1 text-xs text-slate-500">{b.itemPhotosHint}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title={b.paymentTitle} subtitle={b.paymentSubtitle}>
          <div className="space-y-5">
            {textArea('paymentTerms', b.paymentTerms, b.paymentTermsHint)}
            {textArea('paymentInfo', b.paymentInfo, b.paymentInfoHint, 3)}
            <div>
              <span className={labelClass}>{b.qr}</span>
              {picture('paymentQr', <QrCode className="h-8 w-8 text-slate-400" />, b.chooseQr, 600)}
              <p className="mt-2 text-xs text-slate-500">{b.qrHint}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title={b.signature} subtitle={b.signatureHint}>
          {drawing ? (
            <SignaturePad
              onDone={(signature) => {
                update({ signature })
                setDrawing(false)
              }}
              onCancel={() => setDrawing(false)}
            />
          ) : (
            picture(
              'signature',
              <PenLine className="h-7 w-7 text-slate-400" />,
              b.chooseImage,
              400,
              <button
                type="button"
                onClick={() => setDrawing(true)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                {b.draw}
              </button>,
            )
          )}
        </SectionCard>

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
    </div>
  )
}
