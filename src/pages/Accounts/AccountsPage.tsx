import { useLiveQuery } from 'dexie-react-hooks'
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Banknote,
  History,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteAccount, setAccountStatus } from '../../services/accountService'
import { calculateBalances, totalBalance } from '../../services/balanceService'
import { getSetting } from '../../services/settingsService'
import type { Account, AccountType } from '../../types/database'
import { CURRENCIES, type Currency } from '../../types/finance'
import { getErrorMessage } from '../../utils/errorMessage'
import { convertWithRate, formatMoney } from '../../utils/money'

// Each account type has its own icon and color, like cards in a wallet.
const TYPE_STYLE: Record<AccountType, { icon: LucideIcon; color: string; bar: string }> = {
  cash: { icon: Banknote, color: 'bg-success/10 text-success', bar: 'bg-success' },
  bank: { icon: Landmark, color: 'bg-primary/10 text-primary', bar: 'bg-primary' },
  ewallet: { icon: Smartphone, color: 'bg-violet-500/10 text-violet-500', bar: 'bg-violet-500' },
  other: { icon: Wallet, color: 'bg-slate-500/10 text-slate-500', bar: 'bg-slate-400' },
}
const TYPE_ORDER: AccountType[] = ['cash', 'bank', 'ewallet', 'other']

const actionClass =
  'flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700'
const linkClass =
  'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-primary'

export function AccountsPage() {
  const { t } = useLanguage()
  const data = useFinanceData()
  const [defaultCurrency] = useDefaultCurrency()
  const rate = useLiveQuery(() => getSetting('exchangeRateKhrPerUsd')) ?? null

  const accounts = useMemo(() => data?.accounts ?? [], [data])
  const balances = useMemo(
    () => calculateBalances(accounts, data?.transactions ?? []),
    [accounts, data],
  )
  // Accounts that appear in any transaction cannot be deleted (only archived).
  const usedAccountIds = useMemo(() => {
    const ids = new Set<string>()
    for (const item of data?.transactions ?? []) {
      ids.add(item.accountId)
      if (item.destinationAccountId) ids.add(item.destinationAccountId)
    }
    return ids
  }, [data])

  const active = accounts.filter((account) => account.status === 'active')
  const archived = accounts.filter((account) => account.status === 'archived')

  async function run(action: () => Promise<void>) {
    try {
      await action()
    } catch (caught) {
      window.alert(getErrorMessage(caught, t))
    }
  }

  function handleArchive(account: Account) {
    if (!window.confirm(t.accounts.confirmArchive)) return
    void run(() => setAccountStatus(account.id, 'archived'))
  }

  function handleDelete(account: Account) {
    if (!window.confirm(t.accounts.confirmDelete)) return
    void run(() => deleteAccount(account.id))
  }

  if (!data) return null

  const totals = Object.fromEntries(
    CURRENCIES.map((currency) => [currency, totalBalance(accounts, balances, currency)]),
  ) as Record<Currency, number>
  const otherCurrency: Currency = defaultCurrency === 'USD' ? 'KHR' : 'USD'
  // Only with the exchange rate YOU saved in Settings (never guessed).
  const combined =
    rate === null
      ? null
      : totals[defaultCurrency] + convertWithRate(totals[otherCurrency], otherCurrency, defaultCurrency, rate)

  function renderCard(account: Account) {
    const style = TYPE_STYLE[account.type]
    const Icon = style.icon
    const balance = balances.get(account.id) ?? 0
    const isArchived = account.status === 'archived'

    return (
      <article
        key={account.id}
        className={`relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md ${
          isArchived ? 'opacity-70' : ''
        }`}
      >
        <div className={`absolute inset-y-0 left-0 w-1 ${style.bar}`} />
        <div className="flex items-start gap-3 p-5 pb-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.color}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold">{account.name}</h3>
            <p className="text-xs text-slate-500">{t.accountTypes[account.type]}</p>
          </div>
          <div className="-mt-1 -mr-2 flex">
            <RouterLink
              to={`/accounts/${account.id}/edit`}
              className={actionClass}
              title={t.accounts.edit}
              aria-label={t.accounts.edit}
            >
              <Pencil className="h-4 w-4" />
            </RouterLink>
            {isArchived ? (
              <button
                type="button"
                onClick={() => void run(() => setAccountStatus(account.id, 'active'))}
                className={actionClass}
                title={t.accounts.restore}
                aria-label={t.accounts.restore}
              >
                <ArchiveRestore className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleArchive(account)}
                className={actionClass}
                title={t.accounts.archive}
                aria-label={t.accounts.archive}
              >
                <Archive className="h-4 w-4" />
              </button>
            )}
            {!usedAccountIds.has(account.id) && (
              <button
                type="button"
                onClick={() => handleDelete(account)}
                className={`${actionClass} hover:bg-red-50 hover:text-red-600`}
                title={t.accounts.delete}
                aria-label={t.accounts.delete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="px-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className={`truncate text-2xl font-bold tabular-nums ${balance < 0 ? 'text-red-600' : ''}`}>
              {formatMoney(balance, account.currency)}
            </p>
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">
              {account.currency}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {t.accounts.opening}: {formatMoney(account.openingBalanceMinor, account.currency)}
          </p>
          {account.description && (
            <p className="mt-2 line-clamp-2 text-sm text-slate-600">{account.description}</p>
          )}
        </div>

        <div className="mt-auto flex gap-1 border-t border-slate-100 p-2 pt-2">
          <RouterLink to={`/transactions?account=${account.id}`} className={`${linkClass} mt-2`}>
            <History className="h-3.5 w-3.5" />
            {t.accounts.history}
          </RouterLink>
          {!isArchived && (
            <RouterLink to={`/transfer?from=${account.id}`} className={`${linkClass} mt-2`}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t.accounts.transfer}
            </RouterLink>
          )}
        </div>
      </article>
    )
  }

  return (
    <div className="space-y-8">
      {/* Fixed colors (not the dark-mode grays): this card looks the same in light and dark. */}
      {/* Total card: each currency separately (never mixed), plus the combined total only with your rate */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-[#1e3a8a] p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -right-4 -bottom-24 h-48 w-48 rounded-full bg-white/5" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-blue-100">{t.accounts.totalTitle}</p>
            <div className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
              {CURRENCIES.map((currency) => (
                <p key={currency} className="text-3xl font-bold tabular-nums sm:text-4xl">
                  {formatMoney(totals[currency], currency)}
                </p>
              ))}
            </div>
            <p className="mt-3 text-sm text-blue-100">
              {combined !== null && rate !== null
                ? t.accounts.combined
                    .replace('{amount}', formatMoney(combined, defaultCurrency))
                    .replace('{rate}', formatMoney(rate, 'KHR'))
                : t.accounts.activeCount.replace('{n}', String(active.length))}
            </p>
          </div>
          <RouterLink
            to="/accounts/new"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ffffff] px-4 py-2.5 text-sm font-semibold text-[#2563eb] shadow-sm transition hover:bg-[#eff6ff]"
          >
            <Plus className="h-4 w-4" />
            {t.accounts.addAccount}
          </RouterLink>
        </div>
      </section>

      {accounts.length === 0 ? (
        <EmptyState icon={Wallet} message={t.accounts.noAccounts} />
      ) : (
        <>
          {/* Active accounts, grouped by type (Cash, Bank, E-Wallet, Other) */}
          {TYPE_ORDER.map((type) => {
            const group = active.filter((account) => account.type === type)
            if (group.length === 0) return null
            const Icon = TYPE_STYLE[type].icon
            const groupCurrencies = CURRENCIES.filter((currency) => group.some((a) => a.currency === currency))
            return (
              <section key={type}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {t.accountTypes[type]}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                      {group.length}
                    </span>
                  </h2>
                  <p className="text-sm text-slate-500 tabular-nums">
                    {groupCurrencies
                      .map((currency) => formatMoney(totalBalance(group, balances, currency), currency))
                      .join(' · ')}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{group.map(renderCard)}</div>
              </section>
            )
          })}

          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-500">
                <Archive className="h-4 w-4" />
                {t.accounts.archived}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{archived.map(renderCard)}</div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
