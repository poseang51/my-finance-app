import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import type { Account, Category, Transaction } from '../../types/database'
import { formatShortDate } from '../../utils/date'
import { formatMoney } from '../../utils/money'
import { CategoryIcon } from '../common/CategoryIcon'

type TransactionRowProps = {
  transaction: Transaction
  categoryById: Map<string, Category>
  accountById: Map<string, Account>
  showDate?: boolean // false when the list already groups rows by date
  to?: string // optional link (for example the edit page)
  actions?: ReactNode // optional buttons on the right (for example delete)
}

// One line in a transaction list (used on the Dashboard and the Transactions page).
export function TransactionRow({
  transaction: item,
  categoryById,
  accountById,
  showDate = true,
  to,
  actions,
}: TransactionRowProps) {
  const { t, language } = useLanguage()

  const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
  const account = accountById.get(item.accountId)
  const destination = item.destinationAccountId ? accountById.get(item.destinationAccountId) : undefined
  const isTransfer = item.type === 'transfer'

  const title = isTransfer
    ? t.nav.transfer
    : category
      ? language === 'km'
        ? category.nameKm
        : category.nameEn
      : '—'

  const details = [
    isTransfer ? `${account?.name ?? '—'} → ${destination?.name ?? '—'}` : (account?.name ?? '—'),
    showDate ? formatShortDate(item.transactionDate, language, t) : null,
    item.note || null,
  ]
    .filter(Boolean)
    .join(' · ')

  const sign = item.type === 'income' ? '+' : item.type === 'expense' ? '−' : ''
  const amountClass =
    item.type === 'income' ? 'text-success' : item.type === 'expense' ? 'text-red-600' : 'text-slate-700'

  const content = (
    <>
      <CategoryIcon
        icon={isTransfer ? 'ArrowLeftRight' : (category?.icon ?? '')}
        color={isTransfer ? '#2563eb' : (category?.color ?? '#64748b')}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs text-slate-500">{details}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-semibold tabular-nums ${amountClass}`}>
          {sign}
          {formatMoney(item.amountMinor, item.currency)}
        </p>
        {/* For a USD <-> KHR transfer, also show the amount received. */}
        {isTransfer && item.destinationCurrency && item.destinationCurrency !== item.currency && (
          <p className="text-xs text-slate-500 tabular-nums">
            → {formatMoney(item.destinationAmountMinor ?? 0, item.destinationCurrency)}
          </p>
        )}
      </div>
    </>
  )

  return (
    <div className="flex items-center gap-2">
      {to ? (
        <RouterLink
          to={to}
          className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50"
        >
          {content}
        </RouterLink>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 py-2">{content}</div>
      )}
      {actions}
    </div>
  )
}
