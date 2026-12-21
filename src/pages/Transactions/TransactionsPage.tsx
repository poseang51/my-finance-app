import { Download, Plus, ReceiptText, Search, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { TransactionRow } from '../../components/transactions/TransactionRow'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteTransaction, sortNewestFirst } from '../../services/transactionService'
import type { Account, Category, Transaction, TransactionType } from '../../types/database'
import { CURRENCIES } from '../../types/finance'
import { buildTransactionsCsv, downloadTextFile } from '../../utils/csv'
import { formatShortDate, toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'
import { formatMoney } from '../../utils/money'
import { editTransactionPath } from '../../utils/routes'
import { inputClass } from './TransactionFormPage'

type TypeFilter = 'all' | TransactionType

const PAGE_SIZE = 50

const smallInputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

export function TransactionsPage() {
  const { t, language } = useLanguage()
  const data = useFinanceData()

  // ---------- Filters ----------
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [search, setSearch] = useState('')
  // ?account=<id> (from the Accounts page "History" link) starts with that account selected.
  const [searchParams] = useSearchParams()
  const [accountId, setAccountId] = useState(() => searchParams.get('account') ?? '')
  const [categoryId, setCategoryId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const accounts = useMemo(() => data?.accounts ?? [], [data])
  const categories = useMemo(() => data?.categories ?? [], [data])
  const accountById = useMemo(() => new Map<string, Account>(accounts.map((a) => [a.id, a])), [accounts])
  const categoryById = useMemo(
    () => new Map<string, Category>(categories.map((c) => [c.id, c])),
    [categories],
  )

  const hasFilters =
    typeFilter !== 'all' || search !== '' || accountId !== '' || categoryId !== '' || fromDate !== '' || toDate !== ''

  function clearFilters() {
    setTypeFilter('all')
    setSearch('')
    setAccountId('')
    setCategoryId('')
    setFromDate('')
    setToDate('')
  }

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase()

    const matchesSearch = (item: Transaction) => {
      if (!words) return true
      const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
      const text = [
        item.note,
        category?.nameEn,
        category?.nameKm,
        accountById.get(item.accountId)?.name,
        item.destinationAccountId ? accountById.get(item.destinationAccountId)?.name : '',
      ]
        .join(' ')
        .toLowerCase()
      return text.includes(words)
    }

    return sortNewestFirst(data?.transactions ?? []).filter(
      (item) =>
        (typeFilter === 'all' || item.type === typeFilter) &&
        (!accountId || item.accountId === accountId || item.destinationAccountId === accountId) &&
        (!categoryId || item.categoryId === categoryId) &&
        (!fromDate || item.transactionDate >= fromDate) &&
        (!toDate || item.transactionDate <= toDate) &&
        matchesSearch(item),
    )
  }, [data, typeFilter, accountId, categoryId, fromDate, toDate, search, accountById, categoryById])

  // Totals of the filtered list, per currency (never mixed). Transfers are not counted.
  const totals = useMemo(
    () =>
      CURRENCIES.map((currency) => {
        let income = 0
        let expense = 0
        for (const item of filtered) {
          if (item.currency !== currency) continue
          if (item.type === 'income') income += item.amountMinor
          if (item.type === 'expense') expense += item.amountMinor
        }
        return { currency, income, expense }
      }).filter((row) => row.income > 0 || row.expense > 0),
    [filtered],
  )

  // Group the visible rows by date.
  const groups = useMemo(() => {
    const result: { date: string; items: Transaction[] }[] = []
    for (const item of filtered.slice(0, visibleCount)) {
      const last = result[result.length - 1]
      if (last && last.date === item.transactionDate) last.items.push(item)
      else result.push({ date: item.transactionDate, items: [item] })
    }
    return result
  }, [filtered, visibleCount])

  const categoryOptions = categories.filter(
    (category) => typeFilter === 'all' || category.type === typeFilter,
  )

  async function handleDelete(item: Transaction) {
    if (!window.confirm(t.transactions.confirmDelete)) return
    try {
      await deleteTransaction(item.id)
    } catch (caught) {
      window.alert(getErrorMessage(caught, t))
    }
  }

  if (!data) return null

  const total = data.transactions.length

  // Save the filtered list (in the order shown) as a CSV file.
  function exportCsv() {
    const csv = buildTransactionsCsv(filtered, categoryById, accountById, language, t)
    downloadTextFile(`my-finance-transactions-${toISODate(new Date())}.csv`, csv)
  }

  return (
    <div className="space-y-4">
      {/* Add buttons */}
      <div className="flex flex-wrap gap-2">
        <RouterLink
          to="/income/new"
          className="flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700"
        >
          <Plus className="h-4 w-4" />
          {t.nav.addIncome}
        </RouterLink>
        <RouterLink
          to="/expense/new"
          className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          {t.nav.addExpense}
        </RouterLink>
        <button
          type="button"
          disabled={filtered.length === 0}
          onClick={exportCsv}
          title={t.csv.exportHint}
          className="ml-auto flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {t.csv.exportCsv}
        </button>
      </div>

      {/* Filters */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t.transactions.searchPlaceholder}
            aria-label={t.transactions.searchPlaceholder}
            className={`${inputClass} pl-9`}
          />
        </div>

        <div className="overflow-x-auto">
          <SegmentedControl
            ariaLabel={t.transactionForm.typeLabel}
            value={typeFilter}
            onChange={(value) => {
              setTypeFilter(value)
              setCategoryId('')
            }}
            options={[
              { value: 'all', label: t.transactions.typeAll },
              { value: 'income', label: t.transactions.typeIncome },
              { value: 'expense', label: t.transactions.typeExpense },
              { value: 'transfer', label: t.transactions.typeTransfer },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            aria-label={t.transactionForm.account}
            className={smallInputClass}
          >
            <option value="">{t.transactions.allAccounts}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            aria-label={t.transactionForm.category}
            disabled={typeFilter === 'transfer'}
            className={`${smallInputClass} disabled:opacity-50`}
          >
            <option value="">{t.transactions.allCategories}</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={category.id}>
                {language === 'km' ? category.nameKm : category.nameEn}
              </option>
            ))}
          </select>
          <label className="text-xs text-slate-500">
            {t.transactions.from}
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className={`${smallInputClass} mt-1`}
            />
          </label>
          <label className="text-xs text-slate-500">
            {t.transactions.to}
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className={`${smallInputClass} mt-1`}
            />
          </label>
        </div>

        {/* Result count, totals and clear button */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="font-medium">
            {t.transactions.results}: {filtered.length}
          </span>
          {totals.map((row) => (
            <span key={row.currency} className="tabular-nums text-slate-600">
              {row.currency}:
              {row.income > 0 && (
                <span className="ml-1 text-success">+{formatMoney(row.income, row.currency)}</span>
              )}
              {row.expense > 0 && (
                <span className="ml-1 text-red-600">−{formatMoney(row.expense, row.currency)}</span>
              )}
            </span>
          ))}
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <X className="h-4 w-4" />
              {t.transactions.clearFilters}
            </button>
          )}
        </div>
      </section>

      {/* List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {filtered.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            message={total === 0 ? t.transactions.noTransactions : t.transactions.noResults}
          />
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.date}>
                <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  {formatShortDate(group.date, language, t)}
                </h3>
                <ul className="divide-y divide-slate-100">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <TransactionRow
                        transaction={item}
                        categoryById={categoryById}
                        accountById={accountById}
                        showDate={false}
                        to={editTransactionPath(item)}
                        actions={
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            aria-label={t.transactions.delete}
                            title={t.transactions.delete}
                            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        }
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {filtered.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                {t.transactions.showMore}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
