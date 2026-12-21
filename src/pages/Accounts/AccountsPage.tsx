import { Archive, ArchiveRestore, Banknote, Landmark, Pencil, Plus, Smartphone, Trash2, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteAccount, setAccountStatus } from '../../services/accountService'
import { calculateBalances, totalBalance } from '../../services/balanceService'
import type { Account, AccountType } from '../../types/database'
import { CURRENCIES } from '../../types/finance'
import { getErrorMessage } from '../../utils/errorMessage'
import { formatMoney } from '../../utils/money'

const TYPE_ICONS: Record<AccountType, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  ewallet: Smartphone,
  other: Wallet,
}

const iconButtonClass =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100'

export function AccountsPage() {
  const { t } = useLanguage()
  const data = useFinanceData()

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

  function renderCard(account: Account) {
    const Icon = TYPE_ICONS[account.type]
    const balance = balances.get(account.id) ?? 0
    const isArchived = account.status === 'archived'

    return (
      <article
        key={account.id}
        className={`flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${
          isArchived ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold">{account.name}</h3>
            <p className="text-xs text-slate-500">
              {t.accountTypes[account.type]} · {account.currency}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-500">{t.accounts.currentBalance}</p>
        <p
          className={`truncate text-2xl font-bold tabular-nums ${balance < 0 ? 'text-red-600' : ''}`}
        >
          {formatMoney(balance, account.currency)}
        </p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">
          {t.accounts.opening}: {formatMoney(account.openingBalanceMinor, account.currency)}
        </p>
        {account.description && (
          <p className="mt-2 line-clamp-2 text-sm text-slate-600">{account.description}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-100 pt-3">
          <RouterLink to={`/accounts/${account.id}/edit`} className={iconButtonClass}>
            <Pencil className="h-3.5 w-3.5" />
            {t.accounts.edit}
          </RouterLink>
          {isArchived ? (
            <button
              type="button"
              onClick={() => void run(() => setAccountStatus(account.id, 'active'))}
              className={iconButtonClass}
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
              {t.accounts.restore}
            </button>
          ) : (
            <button type="button" onClick={() => handleArchive(account)} className={iconButtonClass}>
              <Archive className="h-3.5 w-3.5" />
              {t.accounts.archive}
            </button>
          )}
          {!usedAccountIds.has(account.id) && (
            <button
              type="button"
              onClick={() => handleDelete(account)}
              className={`${iconButtonClass} text-red-600 hover:bg-red-50`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.accounts.delete}
            </button>
          )}
        </div>
      </article>
    )
  }

  return (
    <div className="space-y-6">
      {/* Totals per currency (never mixed) and the add button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-3">
          {CURRENCIES.map((currency) => (
            <div
              key={currency}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <p className="text-xs text-slate-500">
                {t.accounts.totalIn} {currency}
              </p>
              <p className="text-lg font-bold tabular-nums">
                {formatMoney(totalBalance(accounts, balances, currency), currency)}
              </p>
            </div>
          ))}
        </div>
        <RouterLink
          to="/accounts/new"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {t.accounts.addAccount}
        </RouterLink>
      </div>

      {accounts.length === 0 ? (
        <EmptyState icon={Wallet} message={t.accounts.noAccounts} />
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-sm font-semibold text-slate-600">{t.accounts.active}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{active.map(renderCard)}</div>
          </section>

          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold text-slate-600">{t.accounts.archived}</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {archived.map(renderCard)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
