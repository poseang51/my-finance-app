import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { accountHasTransactions, createAccount, updateAccount } from '../../services/accountService'
import type { Account, AccountType } from '../../types/database'
import { CURRENCIES, type Currency } from '../../types/finance'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, parseBalanceInput } from '../../utils/money'
import { NotFoundPage } from '../NotFoundPage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'ewallet', 'other']

// /accounts/new and /accounts/:id/edit
export function AccountFormPage() {
  const { id } = useParams()

  // In edit mode, load the account and whether it already has transactions.
  const loaded = useLiveQuery(async () => {
    if (!id) return { account: undefined, locked: false }
    const account = await db.accounts.get(id)
    if (!account) return null
    return { account, locked: await accountHasTransactions(id) }
  }, [id])

  if (loaded === undefined) return null // loading
  if (loaded === null) return <NotFoundPage />

  return <AccountForm key={id ?? 'new'} account={loaded.account} currencyLocked={loaded.locked} />
}

type AccountFormProps = {
  account?: Account
  currencyLocked: boolean
}

function AccountForm({ account, currencyLocked }: AccountFormProps) {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash')
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'USD')
  const [balanceText, setBalanceText] = useState(() =>
    account ? amountToInput(account.openingBalanceMinor, account.currency) : '',
  )
  const [description, setDescription] = useState(account?.description ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    const openingBalanceMinor = parseBalanceInput(balanceText, currency)
    if (openingBalanceMinor === null) {
      setError(t.accounts.invalidBalance)
      return
    }

    const input = { name, type, currency, openingBalanceMinor, description }
    setSaving(true)
    try {
      if (account) await updateAccount(account.id, input)
      else await createAccount(input)
      navigate('/accounts')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <label htmlFor="name" className={labelClass}>
          {t.accounts.name}
        </label>
        <input
          id="name"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          placeholder={t.accounts.namePlaceholder}
          className={inputClass}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="type" className={labelClass}>
            {t.accounts.type}
          </label>
          <select
            id="type"
            value={type}
            onChange={(event) => setType(event.target.value as AccountType)}
            className={inputClass}
          >
            {ACCOUNT_TYPES.map((value) => (
              <option key={value} value={value}>
                {t.accountTypes[value]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className={labelClass}>{t.accounts.currency}</span>
          {currencyLocked ? (
            <>
              <p className="py-2 text-base font-semibold">{currency}</p>
              <p className="text-xs text-slate-500">{t.accounts.currencyLocked}</p>
            </>
          ) : (
            <SegmentedControl
              ariaLabel={t.accounts.currency}
              value={currency}
              onChange={setCurrency}
              options={CURRENCIES.map((value) => ({ value, label: value }))}
            />
          )}
        </div>
      </div>

      <div>
        <label htmlFor="balance" className={labelClass}>
          {t.accounts.openingBalance}
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-semibold text-slate-400">
            {currency === 'USD' ? '$' : '៛'}
          </span>
          <input
            id="balance"
            inputMode="decimal"
            autoComplete="off"
            value={balanceText}
            onChange={(event) => setBalanceText(event.target.value)}
            placeholder={currency === 'USD' ? '0.00' : '0'}
            className={`${inputClass} pl-8 tabular-nums`}
          />
        </div>
        <p className="mt-1 text-xs text-slate-500">{t.accounts.openingBalanceHint}</p>
      </div>

      <div>
        <label htmlFor="description" className={labelClass}>
          {t.accounts.description}
        </label>
        <input
          id="description"
          value={description}
          maxLength={200}
          onChange={(event) => setDescription(event.target.value)}
          className={inputClass}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          {t.transactionForm.cancel}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? t.transactionForm.saving : t.transactionForm.save}
        </button>
      </div>
    </form>
  )
}
