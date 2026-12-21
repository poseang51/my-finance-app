import { Archive, ArchiveRestore, Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { EmptyState } from '../../components/common/EmptyState'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { useFinanceData } from '../../hooks/useFinanceData'
import { useLanguage } from '../../hooks/useLanguage'
import { deleteCategory, setCategoryStatus } from '../../services/categoryService'
import type { Category, CategoryType } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'

const actionClass =
  'rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800'

export function CategoriesPage() {
  const { t, language } = useLanguage()
  const data = useFinanceData()
  const [type, setType] = useState<CategoryType>('expense')

  // How many transactions use each category.
  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of data?.transactions ?? []) {
      if (item.categoryId) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1)
    }
    return counts
  }, [data])

  if (!data) return null

  const ofType = data.categories.filter((category) => category.type === type)
  const active = ofType.filter((category) => category.status === 'active')
  const archived = ofType.filter((category) => category.status === 'archived')

  async function run(action: () => Promise<void>) {
    try {
      await action()
    } catch (caught) {
      window.alert(getErrorMessage(caught, t))
    }
  }

  function renderRow(category: Category) {
    const isArchived = category.status === 'archived'
    const used = usage.get(category.id) ?? 0
    const mainName = language === 'km' ? category.nameKm : category.nameEn
    const otherName = language === 'km' ? category.nameEn : category.nameKm

    return (
      <li key={category.id} className={`flex items-center gap-3 py-3 ${isArchived ? 'opacity-60' : ''}`}>
        <CategoryIcon icon={category.icon} color={category.color} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate font-medium">
            {mainName}
            {category.isDefault && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                {t.categories.default}
              </span>
            )}
          </p>
          <p className="truncate text-xs text-slate-500">
            {otherName}
            {used > 0 && ` · ${t.categories.used}: ${used}`}
          </p>
        </div>

        <RouterLink
          to={`/categories/${category.id}/edit`}
          className={actionClass}
          aria-label={t.accounts.edit}
          title={t.accounts.edit}
        >
          <Pencil className="h-4 w-4" />
        </RouterLink>
        {isArchived ? (
          <button
            type="button"
            onClick={() => void run(() => setCategoryStatus(category.id, 'active'))}
            className={actionClass}
            aria-label={t.accounts.restore}
            title={t.accounts.restore}
          >
            <ArchiveRestore className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t.categories.confirmArchive)) {
                void run(() => setCategoryStatus(category.id, 'archived'))
              }
            }}
            className={actionClass}
            aria-label={t.accounts.archive}
            title={t.accounts.archive}
          >
            <Archive className="h-4 w-4" />
          </button>
        )}
        {used === 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t.categories.confirmDelete)) {
                void run(() => deleteCategory(category.id))
              }
            }}
            className={`${actionClass} hover:bg-red-50 hover:text-red-600`}
            aria-label={t.accounts.delete}
            title={t.accounts.delete}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </li>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          ariaLabel={t.categories.type}
          value={type}
          onChange={setType}
          options={[
            { value: 'expense', label: t.transactions.typeExpense },
            { value: 'income', label: t.transactions.typeIncome },
          ]}
        />
        <RouterLink
          to={`/categories/new?type=${type}`}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {t.categories.addCategory}
        </RouterLink>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 shadow-sm">
        {active.length === 0 ? (
          <div className="py-5">
            <EmptyState icon={Tags} message={t.categories.noCategories} />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">{active.map(renderRow)}</ul>
        )}
      </section>

      {archived.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-slate-600">{t.categories.archived}</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 shadow-sm">
            {archived.map(renderRow)}
          </ul>
        </section>
      )}
    </div>
  )
}
