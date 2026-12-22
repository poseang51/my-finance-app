import { ArrowLeft, Printer, Share2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink } from 'react-router'
import { useLanguage } from '../../hooks/useLanguage'
import type { BusinessProfile, Customer } from '../../types/database'
import { InvoiceDocument, type DocumentData } from './InvoiceDocument'
import { db } from '../../database/db'
import { DOC_WIDTH, linePhotos, toolButton } from './invoiceFormat'

type DocumentPreviewProps = {
  kind: 'invoice' | 'quotation' | 'receipt'
  doc: DocumentData
  customer: Customer | null
  profile: BusinessProfile
  backTo: string
  backLabel: string
  tools?: ReactNode // extra buttons before "Print"
  banner?: ReactNode // shown above the page
}

// The A4 page of an invoice or quotation, with Print / PDF and Share.
export function DocumentPreview({ kind, doc, customer, profile, backTo, backLabel, tools, banner }: DocumentPreviewProps) {
  const { t } = useLanguage()
  const iv = t.invoices

  // The page is always 794 px wide; on small screens it is shown smaller.
  const boxRef = useRef<HTMLDivElement>(null)
  const docRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [docHeight, setDocHeight] = useState(1123)
  const [sharing, setSharing] = useState(false)
  const [message, setMessage] = useState('')
  // Item photos come from the items library, only when turned on in Business info.
  const catalog = useLiveQuery(
    () => (profile.showItemPhotos ? db.catalog_items.toArray() : []),
    [profile.showItemPhotos],
  )
  const photos = useMemo(() => linePhotos(doc.items, catalog ?? []), [doc.items, catalog])

  useEffect(() => {
    const box = boxRef.current
    const page = docRef.current
    if (!box || !page) return
    const observer = new ResizeObserver(() => {
      setScale(Math.min(1, box.clientWidth / DOC_WIDTH))
      setDocHeight(page.offsetHeight)
    })
    observer.observe(box)
    observer.observe(page)
    return () => observer.disconnect()
  }, [])

  function print() {
    // Only the hidden full-size copy is printed (see "print-invoice" in index.css).
    document.documentElement.classList.add('print-invoice')
    const done = () => {
      document.documentElement.classList.remove('print-invoice')
      window.removeEventListener('afterprint', done)
    }
    window.addEventListener('afterprint', done)
    window.print()
  }

  // Share as a picture (Telegram, Messenger …). Computers download it instead.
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
      const file = new File([blob], `${doc.number}.png`, { type: 'image/png' })
      const touchDevice = window.matchMedia('(pointer: coarse)').matches
      if (touchDevice && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: doc.number })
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RouterLink to={backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </RouterLink>
        <div className="flex flex-wrap gap-2">
          {tools}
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
      {banner}
      {message && (
        <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
          {message}
        </p>
      )}

      <div ref={boxRef} className="w-full">
        <div
          className="overflow-hidden rounded-lg shadow-md ring-1 ring-slate-200"
          style={{ height: docHeight * scale, width: DOC_WIDTH * scale }}
        >
          <div ref={docRef} id="invoice-doc" style={{ width: DOC_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <InvoiceDocument kind={kind} invoice={doc} customer={customer} profile={profile} photos={photos} />
          </div>
        </div>
      </div>

      {/* A full-size copy that only the printer sees. */}
      {createPortal(
        <div id="invoice-print-portal">
          <InvoiceDocument kind={kind} invoice={doc} customer={customer} profile={profile} photos={photos} />
        </div>,
        document.body,
      )}
    </div>
  )
}
