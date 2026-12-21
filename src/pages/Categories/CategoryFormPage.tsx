import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { CategoryIcon } from '../../components/common/CategoryIcon'
import { CATEGORY_COLORS, CATEGORY_ICONS, PICKABLE_ICONS } from '../../components/common/categoryIcons'
import { SegmentedControl } from '../../components/common/SegmentedControl'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { categoryHasTransactions, createCategory, updateCategory } from '../../services/categoryService'
import type { Category, CategoryType } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'
import { NotFoundPage } from '../NotFoundPage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// /categories/new?type=expense and /categories/:id/edit
export function CategoryFormPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const initialType: CategoryType = searchParams.get('type') === 'income' ? 'income' : 'expense'

  const loaded = useLiveQuery(async () => {
    if (!id) return { category: undefined, locked: false }
    const category = await db.categories.get(id)
    if (!category) return null
    return { category, locked: await categoryHasTransactions(id) }
  }, [id])

  if (loaded === undefined) return null
  if (loaded === null) return <NotFoundPage />

  return (
    <CategoryForm
      key={id ?? 'new'}
      category={loaded.category}
      typeLocked={loaded.locked}
      initialType={initialType}
    />
  )
}

type CategoryFormProps = {
  category?: Category
  typeLocked: boolean
  initialType: CategoryType
}

function CategoryForm({ category, typeLocked, initialType }: CategoryFormProps) {
  const { t, language } = useLanguage()
  const navigate = useNavigate()

  const [type, setType] = useState<CategoryType>(category?.type ?? initialType)
  const [nameKm, setNameKm] = useState(category?.nameKm ?? '')
  const [nameEn, setNameEn] = useState(category?.nameEn ?? '')
  const [icon, setIcon] = useState(category?.icon ?? 'CircleEllipsis')
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[3])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const input = { type, nameKm, nameEn, icon, color }
    try {
      if (category) await updateCategory(category.id, input)
      else await createCategory(input)
      navigate('/categories')
    } catch (caught) {
      setError(getErrorMessage(caught, t))
      setSaving(false)
    }
  }

  const previewName = (language === 'km' ? nameKm || nameEn : nameEn || nameKm) || '—'

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <span className={labelClass}>{t.categories.type}</span>
        {typeLocked ? (
          <>
            <p className="py-2 font-semibold">
              {type === 'income' ? t.transactions.typeIncome : t.transactions.typeExpense}
            </p>
            <p className="text-xs text-slate-500">{t.categories.typeLocked}</p>
          </>
        ) : (
          <SegmentedControl
            ariaLabel={t.categories.type}
            value={type}
            onChange={setType}
            options={[
              { value: 'expense', label: t.transactions.typeExpense },
              { value: 'income', label: t.transactions.typeIncome },
            ]}
          />
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="nameKm" className={labelClass}>
            {t.categories.nameKm}
          </label>
          <input
            id="nameKm"
            lang="km"
            value={nameKm}
            maxLength={40}
            onChange={(event) => setNameKm(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="nameEn" className={labelClass}>
            {t.categories.nameEn}
          </label>
          <input
            id="nameEn"
            lang="en"
            value={nameEn}
            maxLength={40}
            onChange={(event) => setNameEn(event.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <p className="-mt-3 text-xs text-slate-500">{t.categories.nameHint}</p>

      <div>
        <span className={labelClass}>{t.categories.icon}</span>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {PICKABLE_ICONS.map((name) => {
            const Icon = CATEGORY_ICONS[name]
            const selected = name === icon
            return (
              <button
                key={name}
                type="button"
                onClick={() => setIcon(name)}
                aria-label={name}
                aria-pressed={selected}
                title={name}
                className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                  selected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                <Icon className="h-5 w-5" />
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <span className={labelClass}>{t.categories.color}</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setColor(value)}
              aria-label={value}
              aria-pressed={value === color}
              className={`h-8 w-8 rounded-full transition ${
                value === color ? 'ring-2 ring-slate-900 ring-offset-2' : ''
              }`}
              style={{ backgroundColor: value }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
        <CategoryIcon icon={icon} color={color} />
        <div>
          <p className="text-xs text-slate-500">{t.categories.preview}</p>
          <p className="font-medium">{previewName}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => navigate('/categories')}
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
