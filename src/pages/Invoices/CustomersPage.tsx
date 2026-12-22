import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Pencil, Phone, Plus, Trash2, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink } from 'react-router'
import { EmptyState } from '../../components/common/EmptyState'
import { SectionCard } from '../../components/common/SectionCard'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
  type CustomerInput,
} from '../../services/invoiceService'
import type { Customer } from '../../types/database'
import { getErrorMessage } from '../../utils/errorMessage'
import { inputClass, labelClass } from '../Transactions/TransactionFormPage'

const EMPTY: CustomerInput = { name: '', phone: '', email: '', address: '' }

// The people and companies you send invoices to.
export function CustomersPage() {
  const { t } = useLanguage()
  const c = t.customers
  const customers = useLiveQuery(() => db.customers.orderBy('name').toArray())
  const invoiceCounts = useLiveQuery(async () => {
    const counts = new Map<string, number>()
    for (const invoice of await db.invoices.toArray()) {
      if (invoice.customerId) counts.set(invoice.customerId, (counts.get(invoice.customerId) ?? 0) + 1)
    }
    return counts
  })
  // Customers used by a quotation cannot be deleted either.
  const quotedCustomers = useLiveQuery(async () => {
    const ids = new Set<string>()
    for (const quotation of await db.quotations.toArray()) if (quotation.customerId) ids.add(quotation.customerId)
    return ids
  })
  // null = form closed, '' = adding, id = editing
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function remove(customer: Customer) {
    if (!window.confirm(c.confirmDelete)) return
    setError('')
    try {
      await deleteCustomer(customer.id)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }

  if (!customers || !invoiceCounts || !quotedCustomers) return null
  const editingCustomer = customers.find((customer) => customer.id === editing)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <RouterLink to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" />
        {c.back}
      </RouterLink>

      {editing !== null && (
        <CustomerForm
          key={editing}
          title={editing ? c.edit : c.add}
          initial={editingCustomer ?? EMPTY}
          onSave={async (input) => {
            if (editing) await updateCustomer(editing, input)
            else await createCustomer(input)
            setEditing(null)
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      <SectionCard
        title={c.title}
        action={
          editing === null && (
            <button
              type="button"
              onClick={() => setEditing('')}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              {c.add}
            </button>
          )
        }
      >
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {customers.length === 0 ? (
          <EmptyState icon={Users} message={c.empty} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {customers.map((customer) => {
              const count = invoiceCounts.get(customer.id) ?? 0
              return (
                <li key={customer.id} className="flex items-center gap-3 py-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {customer.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{customer.name}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                      {customer.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {customer.phone}
                        </span>
                      )}
                      <span>{c.invoiceCount.replace('{n}', String(count))}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={c.edit}
                    onClick={() => setEditing(customer.id)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {count === 0 && !quotedCustomers.has(customer.id) && (
                    <button
                      type="button"
                      aria-label={c.delete}
                      onClick={() => void remove(customer)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}

type CustomerFormProps = {
  title: string
  initial: CustomerInput
  onSave: (input: CustomerInput) => Promise<void>
  onCancel: () => void
}

// Add / edit form. Also used inside the invoice form ("New customer").
export function CustomerForm({ title, initial, onSave, onCancel }: CustomerFormProps) {
  const { t } = useLanguage()
  const c = t.customers
  const [form, setForm] = useState<CustomerInput>({
    name: initial.name,
    phone: initial.phone,
    email: initial.email,
    address: initial.address,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    setError('')
    setBusy(true)
    try {
      await onSave(form)
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    } finally {
      setBusy(false)
    }
  }

  const field = (key: keyof CustomerInput, label: string, type = 'text') => (
    <div>
      <label htmlFor={`customer-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`customer-${key}`}
        type={type}
        value={form[key]}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
        className={inputClass}
      />
    </div>
  )

  return (
    <SectionCard title={title}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('name', c.name)}
          {field('phone', c.phone, 'tel')}
          {field('email', c.email, 'email')}
          {field('address', c.address)}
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
            {c.save}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {c.cancel}
          </button>
        </div>
      </form>
    </SectionCard>
  )
}
