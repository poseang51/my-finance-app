import { useLiveQuery } from 'dexie-react-hooks'
import { FileText, Send, Trash2 } from 'lucide-react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { DocumentForm } from '../../components/invoice/DocumentForm'
import { db } from '../../database/db'
import { useDefaultCurrency } from '../../hooks/useDefaultCurrency'
import { useLanguage } from '../../hooks/useLanguage'
import {
  createQuotation,
  deleteQuotation,
  nextQuotationNumber,
  setQuotationStatus,
  updateQuotation,
} from '../../services/invoiceService'
import { getSetting } from '../../services/settingsService'

// Create or edit a quotation: /quotations/new and /quotations/:id/edit
export function QuotationFormPage() {
  const { id } = useParams()
  const { t } = useLanguage()
  const qv = t.quotations
  const navigate = useNavigate()
  const [defaultCurrency] = useDefaultCurrency()
  const data = useLiveQuery(async () => {
    const quotation = id ? ((await db.quotations.get(id)) ?? null) : null
    const invoice = quotation?.invoiceId ? await db.invoices.get(quotation.invoiceId) : undefined
    return {
      quotation,
      invoice: invoice ?? null,
      customers: await db.customers.orderBy('name').toArray(),
      nextNumber: await nextQuotationNumber(),
      catalog: await db.catalog_items.orderBy('name').toArray(),
      rate: await getSetting('exchangeRateKhrPerUsd'),
    }
  }, [id])

  if (!data || !defaultCurrency) return null
  if (id && !data.quotation) return <p className="text-sm text-slate-500">…</p>
  const { quotation, invoice } = data

  return (
    <DocumentForm
      key={id ?? 'new'}
      kind="quotation"
      initial={quotation && { ...quotation, dueDate: quotation.validUntil }}
      number={quotation?.number ?? data.nextNumber}
      statusLabel={qv.status[quotation?.status ?? 'draft']}
      locked={!!quotation?.invoiceId}
      backTo={quotation ? `/quotations/${quotation.id}` : '/quotations'}
      backLabel={quotation ? qv.previewTitle : qv.title}
      customers={data.customers}
      defaultCurrency={defaultCurrency}
      catalog={data.catalog}
      rate={data.rate}
      onSave={async (input) => {
        if (!quotation) return createQuotation(input)
        await updateQuotation(quotation.id, input)
        return quotation.id
      }}
      afterSave={(savedId) => `/quotations/${savedId}`}
      top={() =>
        invoice && (
          <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex gap-2">
              <FileText className="h-5 w-5 shrink-0" />
              {qv.convertedTo.replace('{number}', invoice.number)}
            </p>
            <RouterLink
              to={`/invoices/${invoice.id}`}
              className="shrink-0 rounded-xl border border-green-300 bg-white px-4 py-2 text-center font-medium text-green-800 hover:bg-green-100"
            >
              {qv.openInvoice}
            </RouterLink>
          </div>
        )
      }
      actions={(run) =>
        quotation && (
          <>
            <button
              type="button"
              onClick={() => void run(() => setQuotationStatus(quotation.id, quotation.status === 'sent' ? 'draft' : 'sent'))}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary"
            >
              <Send className="h-4 w-4" />
              {quotation.status === 'sent' ? t.invoices.markDraft : t.invoices.markSent}
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(qv.confirmDelete))
                  void run(async () => {
                    await deleteQuotation(quotation.id)
                    navigate('/quotations')
                  })
              }}
              className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              {t.invoices.delete}
            </button>
          </>
        )
      }
    />
  )
}
