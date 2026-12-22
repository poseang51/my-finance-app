import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Pencil, Printer, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useParams } from 'react-router'
import { InvoiceDocument } from '../../components/invoice/InvoiceDocument'
import { DOC_WIDTH } from '../../components/invoice/invoiceFormat'
import { db } from '../../database/db'
import { useLanguage } from '../../hooks/useLanguage'
import { getBusinessProfile } from '../../services/invoiceService'

const toolButton =
  'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary disabled:opacity-60'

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

  // The page is always 794 px wide; on small screens it is shown smaller.
  const boxRef = useRef<HTMLDivElement>(null)
  const docRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [docHeight, setDocHeight] = useState(1123)
  const [sharing, setSharing] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const box = boxRef.current
    const doc = docRef.current
    if (!box || !doc) return
    const observer = new ResizeObserver(() => {
      setScale(Math.min(1, box.clientWidth / DOC_WIDTH))
      setDocHeight(doc.offsetHeight)
    })
    observer.observe(box)
    observer.observe(doc)
    return () => observer.disconnect()
  }, [data])

  if (!data) return null
  if (!data.invoice) return <p className="text-sm text-slate-500">…</p>
  const { invoice } = data

  function print() {
    // Only the invoice copy is printed (see "print-invoice" in index.css).
    document.documentElement.classList.add('print-invoice')
    const done = () => {
      document.documentElement.classList.remove('print-invoice')
      window.removeEventListener('afterprint', done)
    }
    window.addEventListener('afterprint', done)
    window.print()
  }

  // Share the invoice as a picture (Telegram, Messenger …). Falls back to a download.
  async function share() {
    if (!docRef.current) return
    setSharing(true)
    setMessage('')
    try {
      const { toBlob } = await import('html-to-image')
      const blob = await toBlob(docRef.current, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: DOC_WIDTH,
        height: docRef.current.offsetHeight,
        style: { transform: 'none' },
      })
      if (!blob) throw new Error('no image')
      const file = new File([blob], `${invoice.number}.png`, { type: 'image/png' })
      // Phones and tablets open the share sheet; computers download the picture.
      const touchDevice = window.matchMedia('(pointer: coarse)').matches
      if (touchDevice && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: invoice.number })
        } catch (caught) {
          if ((caught as Error).name !== 'AbortError') throw caught
        }
      } else {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(file)
        link.download = file.name
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
        setMessage(iv.imageSaved)
      }
    } catch {
      setMessage(iv.shareFailed)
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <RouterLink to="/invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" />
          {iv.title}
        </RouterLink>
        <div className="flex flex-wrap gap-2">
          <RouterLink to={`/invoices/${invoice.id}/edit`} className={toolButton}>
            <Pencil className="h-4 w-4" />
            {invoice.status === 'paid' ? iv.paymentDetails : iv.edit}
          </RouterLink>
          <button type="button" onClick={print} className={toolButton}>
            <Printer className="h-4 w-4" />
            {iv.print}
          </button>
          <button
            type="button"
            onClick={() => void share()}
            disabled={sharing}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            <Share2 className="h-4 w-4" />
            {sharing ? iv.preparing : iv.share}
          </button>
        </div>
      </div>
      {message && (
        <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700 print:hidden">
          {message}
        </p>
      )}

      <div ref={boxRef} className="w-full">
        <div
          id="invoice-print-area"
          className="overflow-hidden rounded-lg shadow-md ring-1 ring-slate-200"
          style={{ height: docHeight * scale, width: DOC_WIDTH * scale }}
        >
          <div ref={docRef} id="invoice-doc" style={{ width: DOC_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <InvoiceDocument invoice={invoice} customer={data.customer} profile={data.profile} />
          </div>
        </div>
      </div>

      {/* A full-size copy that only the printer sees. */}
      {createPortal(
        <div id="invoice-print-portal">
          <InvoiceDocument invoice={invoice} customer={data.customer} profile={data.profile} />
        </div>,
        document.body,
      )}
    </div>
  )
}
