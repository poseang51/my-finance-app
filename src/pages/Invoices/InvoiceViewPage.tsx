import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil } from 'lucide-react'
import { Link as RouterLink, useParams } from 'react-router'
import { DocumentPreview } from '../../components/invoice/DocumentPreview'
import { toolButton } from '../../components/invoice/invoiceFormat'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { getBusinessProfile } from '../../services/invoiceService'

// Invoice preview: the A4 page, with print / PDF and share.
export function InvoiceViewPage() {
  const { id } = useParams()
  const { t } = useLanguage()
  const iv = t.invoices
  const data = useLiveQuery(async () => {
    const invoice = id ? await db.invoices.get(id) : undefined
    const customer = invoice?.customerId ? await db.customers.get(invoice.customerId) : undefined
    return { invoice: invoice ?? null, customer: customer ?? null, profile: await getBusinessProfile() }
  }, [id])

  if (!data) return null
  if (!data.invoice) return <p className="text-sm text-slate-500">…</p>
  const { invoice } = data

  return (
    <DocumentPreview
      kind={invoice.quick ? 'receipt' : 'invoice'}
      doc={invoice}
      customer={data.customer}
      profile={data.profile}
      backTo="/invoices"
      backLabel={iv.title}
      tools={
        <RouterLink to={`/invoices/${invoice.id}/edit`} className={toolButton}>
          <Pencil className="h-4 w-4" />
          {invoice.status === 'paid' ? iv.paymentDetails : iv.edit}
        </RouterLink>
      }
    />
  )
}
