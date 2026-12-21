import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../../hooks/useLanguage'
import { getSetting, setSetting } from '../../services/settingsService'
import { CURRENCIES, type Currency } from '../../types/finance'
import { parseRateInput } from '../../utils/money'
import { inputClass, labelClass } from '../../pages/Transactions/TransactionFormPage'
import { SectionCard } from '../common/SectionCard'

// Default currency (which currency the Dashboard and Reports open with)
// and the exchange rate (riel per 1 dollar) used to show a combined total.
// The rate is only ever typed by you: the app never fetches a rate from the internet.
export function CurrencySettingsCard() {
  const settings = useLiveQuery(async () => ({
    currency: await getSetting('defaultCurrency'),
    rate: await getSetting('exchangeRateKhrPerUsd'),
  }))

  if (!settings) return null
  // key: when the saved rate changes (e.g. after a transfer), the form starts again with it.
  return <CurrencyForm key={String(settings.rate)} currency={settings.currency} rate={settings.rate} />
}

function CurrencyForm({ currency, rate }: { currency: Currency; rate: number | null }) {
  const { t } = useLanguage()
  const [rateText, setRateText] = useState(rate ? String(rate) : '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function saveRate() {
    setSaved(false)
    const text = rateText.trim()
    const parsed = text === '' ? null : parseRateInput(text)
    if (text !== '' && parsed === null) {
      setError(t.currencySettings.invalidRate)
      return
    }
    setError('')
    await setSetting('exchangeRateKhrPerUsd', parsed)
    setSaved(true)
  }

  return (
    <SectionCard title={t.currencySettings.title} subtitle={t.currencySettings.subtitle}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="default-currency" className={labelClass}>
            {t.currencySettings.defaultCurrency}
          </label>
          <select
            id="default-currency"
            value={currency}
            onChange={(event) => void setSetting('defaultCurrency', event.target.value as Currency)}
            className={inputClass}
          >
            {CURRENCIES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">{t.currencySettings.defaultCurrencyHint}</p>
        </div>

        <div>
          <label htmlFor="exchange-rate" className={labelClass}>
            {t.currencySettings.rate}
          </label>
          <div className="flex gap-2">
            <input
              id="exchange-rate"
              inputMode="decimal"
              autoComplete="off"
              placeholder="4100"
              value={rateText}
              onChange={(event) => {
                setRateText(event.target.value)
                setSaved(false)
              }}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => void saveRate()}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              {saved && <Check className="h-4 w-4" />}
              {saved ? t.currencySettings.saved : t.currencySettings.save}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">{t.currencySettings.rateHint}</p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}
