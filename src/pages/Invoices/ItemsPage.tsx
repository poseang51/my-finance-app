import { useLiveQuery } from 'dexie-react-hooks'
import { SalesTabs } from '../../components/invoice/SalesTabs'
import { AlertTriangle, Boxes, ImagePlus, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { ItemThumb } from '../../components/invoice/ItemThumb'
import { useState, type FormEvent } from 'react'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import {
  changeStock,
  createCatalogItem,
  deleteCatalogItem,
  isLowStock,
  resizePhoto,
  updateCatalogItem,
  type CatalogItemInput,
} from '../../services/invoiceService'
import type { CatalogItem } from '../../types/database'
import type { Currency } from '../../types/finance'
import { getErrorMessage } from '../../utils/errorMessage'
import { amountToInput, formatMoney, parseAmountInput } from '../../utils/money'
import { safeImage } from '../../utils/safeImage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

// Items library: products and services you sell, with their usual price.
export function ItemsPage() {
  const { t } = useLanguage()
  const it = t.items
  const [defaultCurrency] = useDefaultCurrency()
  const items = useLiveQuery(() => db.catalog_items.orderBy('name').toArray())
  // null = form closed, '' = adding, id = editing
  const [editing, setEditing] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  if (!items || !defaultCurrency) return null
  const editingItem = items.find((item) => item.id === editing)
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? items.filter((item) => `${item.name} ${item.description ?? ''}`.toLowerCase().includes(needle))
    : items

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SalesTabs />

      {editing !== null && (
        <ItemForm
          key={editing}
          title={editing ? it.edit : it.add}
          initial={
            editingItem ?? {
              name: '',
              description: '',
              image: '',
              currency: defaultCurrency,
              priceMinor: 0,
              trackStock: false,
              stock: 0,
              lowStockAt: 3,
            }
          }
          onSave={async (input) => {
            if (editing) await updateCatalogItem(editing, input)
            else await createCatalogItem(input)
            setEditing(null)
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      <SectionCard
        title={it.title}
        subtitle={it.subtitle}
        action={
          editing === null && (
            <button
              type="button"
              onClick={() => setEditing('')}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              {it.add}
            </button>
          )
        }
      >
        {items.length === 0 ? (
          <EmptyState icon={Package} message={it.empty} />
        ) : (
          <>
            {items.length > 5 && (
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label={it.search}
                  placeholder={it.search}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
            )}
            <ul className="divide-y divide-slate-100">
              {shown.map((item) => (
                <ItemRow key={item.id} item={item} onEdit={() => setEditing(item.id)} />
              ))}
            </ul>
          </>
        )}
      </SectionCard>
    </div>
  )
}

function ItemRow({ item, onEdit }: { item: CatalogItem; onEdit: () => void }) {
  const { t } = useLanguage()
  const it = t.items
  const low = isLowStock(item)

  function receive() {
    const answer = window.prompt(it.receivePrompt.replace('{name}', item.name))
    if (answer === null) return
    const by = Number(answer.replace(/[\s,]/g, ''))
    if (!Number.isFinite(by) || by === 0) {
      window.alert(t.errors.invalidAmount)
      return
    }
    void changeStock(item.id, by)
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <ItemThumb item={item} size="h-14 w-14" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.name}</p>
        {item.description && (
          <p className="line-clamp-2 text-xs whitespace-pre-line text-slate-500">{item.description}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {item.trackStock && (
            <button
              type="button"
              onClick={receive}
              title={it.receive}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-semibold ${
                low ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
              } hover:ring-1 hover:ring-primary`}
            >
              {low ? <AlertTriangle className="h-3 w-3" /> : <Boxes className="h-3 w-3" />}
              {it.inStock.replace('{n}', String(item.stock ?? 0))}
              <Plus className="h-3 w-3 text-primary" />
            </button>
          )}
          {item.costMinor !== undefined && (
            <span className="text-slate-500">
              {it.costShort.replace('{cost}', formatMoney(item.costMinor, item.currency))}
              {' · '}
              <span className={item.priceMinor - item.costMinor < 0 ? 'text-red-600' : 'text-green-700'}>
                {it.profitShort.replace('{profit}', formatMoney(item.priceMinor - item.costMinor, item.currency))}
              </span>
            </span>
          )}
        </div>
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(item.priceMinor, item.currency)}</p>
      <button
        type="button"
        aria-label={t.items.edit}
        onClick={onEdit}
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t.items.delete}
        onClick={() => {
          if (window.confirm(t.items.confirmDelete)) void deleteCatalogItem(item.id)
        }}
        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}

type ItemFormProps = {
  title: string
  initial: CatalogItemInput
  onSave: (input: CatalogItemInput) => Promise<void>
  onCancel: () => void
}

function ItemForm({ title, initial, onSave, onCancel }: ItemFormProps) {
  const { t } = useLanguage()
  const it = t.items
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description ?? '')
  const [image, setImage] = useState(initial.image ?? '')

  async function choosePhoto(file: File | undefined) {
    if (!file) return
    setError('')
    try {
      setImage(await resizePhoto(file))
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }
  const [currency, setCurrency] = useState<Currency>(initial.currency)
  const [price, setPrice] = useState(initial.priceMinor ? amountToInput(initial.priceMinor, initial.currency) : '')
  const [cost, setCost] = useState(initial.costMinor !== undefined ? amountToInput(initial.costMinor, initial.currency) : '')
  const [trackStock, setTrackStock] = useState(Boolean(initial.trackStock))
  const [stock, setStock] = useState(String(initial.stock ?? 0))
  const [lowStockAt, setLowStockAt] = useState(String(initial.lowStockAt ?? 3))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const clean = price.replace(/[\s,]/g, '')
    const priceMinor = clean === '' || /^0+(\.0{0,2})?$/.test(clean) ? 0 : parseAmountInput(clean, currency)
    const costClean = cost.replace(/[\s,]/g, '')
    const costMinor =
      costClean === '' ? undefined : /^0+(\.0{0,2})?$/.test(costClean) ? 0 : parseAmountInput(costClean, currency)
    const stockCount = Number(stock.replace(/[\s,]/g, '') || '0')
    const lowCount = Number(lowStockAt.replace(/[\s,]/g, '') || '0')
    if (priceMinor === null || costMinor === null || !Number.isFinite(stockCount) || !(lowCount >= 0)) {
      setError(t.errors.invalidAmount)
      return
    }
    setBusy(true)
    try {
      await onSave({
        name,
        description,
        image,
        currency,
        priceMinor,
        costMinor,
        trackStock,
        stock: stockCount,
        lowStockAt: lowCount,
      })
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SectionCard title={title}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <span className={labelClass}>{it.photo}</span>
          <div className="flex items-center gap-4">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-300">
              {image ? (
                <img src={safeImage(image)} alt={name} className="h-full w-full object-contain" />
              ) : (
                <ImagePlus className="h-8 w-8" />
              )}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary">
                  {image ? it.changePhoto : it.choosePhoto}
                  <input
                    type="file"
                    accept="image/*"
                    data-image="item"
                    className="sr-only"
                    onChange={(event) => {
                      void choosePhoto(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage('')}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    {it.removePhoto}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">{it.photoHint}</p>
            </div>
          </div>
        </div>
        <div>
          <label htmlFor="item-name" className={labelClass}>
            {it.name}
          </label>
          <input
            id="item-name"
            value={name}
            placeholder={it.namePlaceholder}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="item-description" className={labelClass}>
            {it.description}
          </label>
          <textarea
            id="item-description"
            rows={3}
            value={description}
            placeholder={it.descriptionPlaceholder}
            onChange={(event) => setDescription(event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className={labelClass}>{t.invoices.currency}</span>
            <div className="grid grid-cols-2 gap-2">
              {(['USD', 'KHR'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    currency === code
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate-300 text-slate-700 hover:border-primary'
                  }`}
                >
                  {code === 'USD' ? '$ USD' : '៛ KHR'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="item-price" className={labelClass}>
              {it.price}
            </label>
            <input
              id="item-price"
              inputMode="decimal"
              value={price}
              placeholder={currency === 'USD' ? '0.00' : '0'}
              onChange={(event) => setPrice(event.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-start-2">
            <label htmlFor="item-cost" className={labelClass}>
              {it.cost}
            </label>
            <input
              id="item-cost"
              inputMode="decimal"
              value={cost}
              placeholder={it.costPlaceholder}
              onChange={(event) => setCost(event.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-slate-500">{it.costHint}</p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={trackStock}
              onChange={(event) => setTrackStock(event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            <span>
              <span className="block text-sm font-medium">{it.trackStock}</span>
              <span className="block text-xs text-slate-500">{it.trackStockHint}</span>
            </span>
          </label>
          {trackStock && (
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="item-stock" className={labelClass}>
                  {it.stock}
                </label>
                <input
                  id="item-stock"
                  inputMode="decimal"
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="item-low" className={labelClass}>
                  {it.lowStockAt}
                </label>
                <input
                  id="item-low"
                  inputMode="decimal"
                  value={lowStockAt}
                  onChange={(event) => setLowStockAt(event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {t.customers.save}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t.customers.cancel}
          </button>
        </div>
      </form>
    </SectionCard>
  )
}
