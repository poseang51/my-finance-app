import { useLiveQuery } from 'dexie-react-hooks'
import { CircleCheck, CircleX, FileText, Pencil, Send } from 'lucide-react'
import { useState } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { DocumentPreview } from '../../components/invoice/DocumentPreview'
import { toolButton } from '../../components/invoice/invoiceFormat'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import {
  convertQuotationToInvoice,
  getBusinessProfile,
  quotationDisplayStatus,
  setQuotationStatus,
} from '../../services/invoiceService'
import type { QuotationStatus } from '../../types/database'
import { toISODate } from '../../utils/date'
import { getErrorMessage } from '../../utils/errorMessage'

// Quotation preview: the A4 page, print / PDF / share, and "customer accepted -> invoice".
export function QuotationViewPage() {
  const { id } = useParams()
  const { t } = useLanguage()
  const qv = t.quotations
  const navigate = useNavigate()
  const [today] = useState(() => toISODate(new Date()))
  const [error, setError] = useState('')
  const data = useLiveQuery(async () => {
    const quotation = id ? await db.quotations.get(id) : undefined
    const customer = quotation?.customerId ? await db.customers.get(quotation.customerId) : undefined
    const invoice = quotation?.invoiceId ? await db.invoices.get(quotation.invoiceId) : undefined
    return {
      quotation: quotation ?? null,
      customer: customer ?? null,
      invoice: invoice ?? null,
      profile: await getBusinessProfile(),
    }
  }, [id])

  if (!data) return null
  if (!data.quotation) return <p className="text-sm text-slate-500">…</p>
  const { quotation, invoice } = data
  const status = quotationDisplayStatus(quotation, today)

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (caught) {
      setError(getErrorMessage(caught, t))
    }
  }
  const setStatus = (next: QuotationStatus) => void run(() => setQuotationStatus(quotation.id, next))

  const banner = invoice ? (
    <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex gap-2">
        <CircleCheck className="h-5 w-5 shrink-0" />
        {qv.convertedTo.replace('{number}', invoice.number)}
      </p>
      <RouterLink
        to={`/invoices/${invoice.id}`}
        className="shrink-0 rounded-xl border border-green-300 bg-white px-4 py-2 text-center font-medium text-green-800 hover:bg-green-100"
      >
        {qv.openInvoice}
      </RouterLink>
    </div>
  ) : (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
      <p className="text-slate-600">
        {qv.statusNow}: <b className="text-slate-900">{qv.status[status]}</b>
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            if (window.confirm(qv.confirmConvert))
              void run(async () => navigate(`/invoices/${await convertQuotationToInvoice(quotation.id, today)}`))
          }}
          className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 font-semibold text-white hover:bg-green-700"
        >
          <FileText className="h-4 w-4" />
          {qv.convert}
        </button>
        {quotation.status !== 'sent' && (
          <button type="button" onClick={() => setStatus('sent')} className={toolButton}>
            <Send className="h-4 w-4" />
            {t.invoices.markSent}
          </button>
        )}
        {quotation.status !== 'declined' && (
          <button
            type="button"
            onClick={() => setStatus('declined')}
            className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-medium text-red-600 hover:bg-red-50"
          >
            <CircleX className="h-4 w-4" />
            {qv.markDeclined}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
    </div>
  )

  return (
    <DocumentPreview
      kind="quotation"
      doc={{ ...quotation, dueDate: quotation.validUntil }}
      customer={data.customer}
      profile={data.profile}
      backTo="/quotations"
      backLabel={qv.title}
      banner={banner}
      tools={
        !invoice && (
          <RouterLink to={`/quotations/${quotation.id}/edit`} className={toolButton}>
            <Pencil className="h-4 w-4" />
            {t.invoices.edit}
          </RouterLink>
        )
      }
    />
  )
}
