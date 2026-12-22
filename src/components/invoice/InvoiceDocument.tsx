import type { CSSProperties } from 'react'
import { invoiceTotals, lineTotal } from '../../services/invoiceService'
import type { BusinessProfile, Customer, Invoice } from '../../types/database'
import { formatMoney } from '../../utils/money'
import { safeImage } from '../../utils/safeImage'
import { DOC_WIDTH, formatDocDate } from './invoiceFormat'

// The printed invoice: one A4 page (794 px wide at 96 dpi), always in Khmer | English
// because it is read by your customer. Fixed colors, so dark mode never changes it.

const ACCENT = '#1d4ed8'
const DARK = '#0f172a'
const MUTED = '#475569'
const LINE = '#cbd5e1'
const HEAD_BG = '#eff6ff'

// What the page needs. A quotation passes its "valid until" day as dueDate.
export type DocumentData = Pick<
  Invoice,
  'number' | 'currency' | 'issueDate' | 'dueDate' | 'items' | 'discountMinor' | 'taxPercent' | 'note'
> & { status: string; paidAt?: string | null }

type InvoiceDocumentProps = {
  kind?: 'invoice' | 'quotation' | 'receipt'
  invoice: DocumentData
  customer: Customer | null
  profile: BusinessProfile
  photos?: Record<string, string> // line id -> item photo; a Photo column is shown when any line has one
}

const LABELS = {
  invoice: { title: 'វិក្កយបត្រ / INVOICE', number: 'លេខវិក្កយបត្រ | Invoice No', due: 'ថ្ងៃផុតកំណត់ | Due date' },
  receipt: { title: 'បង្កាន់ដៃ / RECEIPT', number: 'លេខបង្កាន់ដៃ | Receipt No', due: 'ថ្ងៃបង់ | Paid on' },
  quotation: {
    title: 'សម្រង់តម្លៃ / QUOTATION',
    number: 'លេខសម្រង់តម្លៃ | Quotation No',
    due: 'មានសុពលភាពដល់ | Valid until',
  },
}

const cell: CSSProperties = { borderLeft: `1px solid ${LINE}`, padding: '8px 10px', verticalAlign: 'top' }
const headCell: CSSProperties = {
  ...cell,
  background: HEAD_BG,
  color: ACCENT,
  fontWeight: 700,
  textAlign: 'center',
  verticalAlign: 'middle',
  borderBottom: `1.5px solid ${ACCENT}`,
  lineHeight: 1.35,
}

function InfoRow({ label, value, alignRight = false }: { label: string; value: string; alignRight?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: alignRight ? 'flex-end' : 'flex-start' }}>
      <span style={{ color: MUTED, whiteSpace: 'nowrap' }}>{label}:</span>
      <span style={{ fontWeight: 600, whiteSpace: 'pre-line' }}>{value || '-'}</span>
    </div>
  )
}

export function InvoiceDocument({ kind = 'invoice', invoice, customer, profile, photos = {} }: InvoiceDocumentProps) {
  const withPhotos = invoice.items.some((item) => photos[item.id])
  const labels = LABELS[kind]
  const totals = invoiceTotals(invoice)
  const money = (value: number) => formatMoney(value, invoice.currency)
  const fillerRows = Math.max(0, 6 - invoice.items.length)

  return (
    <div
      style={{
        width: DOC_WIDTH,
        minHeight: 1123,
        background: '#ffffff',
        color: DARK,
        padding: '44px 48px 36px',
        boxSizing: 'border-box',
        fontSize: 13,
        lineHeight: 1.5,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {invoice.status === 'paid' && (
        <div
          style={{
            position: 'absolute',
            top: 150,
            right: 60,
            transform: 'rotate(-14deg)',
            border: '3px solid #16a34a',
            color: '#16a34a',
            borderRadius: 10,
            padding: '4px 18px',
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: 2,
            opacity: 0.85,
            textAlign: 'center',
            lineHeight: 1.2,
          }}
        >
          PAID
          <div style={{ fontSize: 13, letterSpacing: 0 }}>បានបង់ · {invoice.paidAt ? formatDocDate(invoice.paidAt) : ''}</div>
        </div>
      )}

      {/* Business header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, paddingBottom: 16, borderBottom: `3px solid ${ACCENT}` }}>
        <div style={{ width: 84, height: 84, flexShrink: 0 }}>
          {safeImage(profile.logo) && <img src={safeImage(profile.logo)} alt="" style={{ width: 84, height: 84, objectFit: 'contain' }} />}
        </div>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: DARK }}>{profile.name || ' '}</div>
          {profile.address && <div style={{ color: MUTED, whiteSpace: 'pre-line' }}>{profile.address}</div>}
          <div style={{ color: MUTED }}>
            {[profile.phone && `ទូរស័ព្ទ | Phone: ${profile.phone}`, profile.email && `Email: ${profile.email}`]
              .filter(Boolean)
              .join('   ·   ')}
          </div>
        </div>
        <div style={{ width: 84, flexShrink: 0 }} />
      </div>

      <div style={{ textAlign: 'center', margin: '18px 0 14px', fontSize: 20, fontWeight: 800, color: ACCENT, letterSpacing: 1 }}>
        {labels.title}
      </div>

      {/* Customer and invoice details */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <InfoRow label="អតិថិជន | Customer" value={customer?.name ?? ''} />
          <InfoRow label="ទូរស័ព្ទ | Phone" value={customer?.phone ?? ''} />
          {customer?.address && <InfoRow label="អាសយដ្ឋាន | Address" value={customer.address} />}
        </div>
        <div style={{ flexShrink: 0 }}>
          <InfoRow label={labels.number} value={invoice.number} alignRight />
          <InfoRow label="កាលបរិច្ឆេទ | Date" value={formatDocDate(invoice.issueDate)} alignRight />
          {invoice.dueDate && (
            <InfoRow label={labels.due} value={formatDocDate(invoice.dueDate)} alignRight />
          )}
        </div>
      </div>

      {/* Items */}
      <table style={{ width: '100%', borderCollapse: 'collapse', border: `1.5px solid ${ACCENT}` }}>
        <thead>
          <tr>
            <th style={{ ...headCell, width: 48, borderLeft: 'none' }}>ល.រ<br />No.</th>
            {withPhotos && <th style={{ ...headCell, width: 76 }}>រូបភាព<br />Photo</th>}
            <th style={headCell}>ឈ្មោះ និងការពិពណ៌នា<br />Item &amp; Description</th>
            <th style={{ ...headCell, width: 64 }}>ចំនួន<br />Qty</th>
            <th style={{ ...headCell, width: 120 }}>តម្លៃ<br />Unit Price</th>
            <th style={{ ...headCell, width: 130 }}>សរុប<br />Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, index) => (
            <tr key={item.id}>
              <td style={{ ...cell, borderLeft: 'none', textAlign: 'center' }}>{index + 1}</td>
              {withPhotos && (
                <td style={{ ...cell, padding: 6, textAlign: 'center' }}>
                  {photos[item.id] && (
                    <img
                      src={safeImage(photos[item.id])}
                      alt=""
                      style={{ width: 60, height: 60, objectFit: 'contain', display: 'block', margin: '0 auto' }}
                    />
                  )}
                </td>
              )}
              <td style={{ ...cell, whiteSpace: 'pre-line' }}>
                {item.description}
                {item.details && (
                  <div style={{ marginTop: 2, fontSize: 11, lineHeight: 1.45, color: MUTED }}>{item.details}</div>
                )}
              </td>
              <td style={{ ...cell, textAlign: 'center' }}>{item.quantity}</td>
              <td style={{ ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{money(item.unitPriceMinor)}</td>
              <td style={{ ...cell, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                {money(lineTotal(item))}
              </td>
            </tr>
          ))}
          {Array.from({ length: fillerRows }, (_, index) => (
            <tr key={`filler-${index}`} style={{ height: 34 }}>
              <td style={{ ...cell, borderLeft: 'none' }} />
              {withPhotos && <td style={cell} />}
              <td style={cell} />
              <td style={cell} />
              <td style={cell} />
              <td style={cell} />
            </tr>
          ))}
        </tbody>
      </table>

      {/* Terms + totals */}
      <div style={{ display: 'flex', gap: 24, marginTop: 12 }}>
        <div style={{ flex: 1, minWidth: 0, color: MUTED, fontSize: 12.5 }}>
          {profile.paymentTerms && (
            <p style={{ margin: '0 0 6px', whiteSpace: 'pre-line' }}>
              <b style={{ color: DARK }}>លក្ខខណ្ឌបង់ប្រាក់ | Payment terms: </b>
              {profile.paymentTerms}
            </p>
          )}
          {invoice.note && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{invoice.note}</p>}
        </div>
        <table style={{ width: 300, borderCollapse: 'collapse', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
          <tbody>
            {(totals.discount > 0 || totals.tax > 0) && (
              <tr>
                <td style={{ padding: '4px 10px', color: MUTED }}>សរុបរង | Subtotal</td>
                <td style={{ padding: '4px 10px', textAlign: 'right' }}>{money(totals.subtotal)}</td>
              </tr>
            )}
            {totals.discount > 0 && (
              <tr>
                <td style={{ padding: '4px 10px', color: MUTED }}>បញ្ចុះតម្លៃ | Discount</td>
                <td style={{ padding: '4px 10px', textAlign: 'right' }}>−{money(totals.discount)}</td>
              </tr>
            )}
            {totals.tax > 0 && (
              <tr>
                <td style={{ padding: '4px 10px', color: MUTED }}>VAT {invoice.taxPercent}%</td>
                <td style={{ padding: '4px 10px', textAlign: 'right' }}>{money(totals.tax)}</td>
              </tr>
            )}
            <tr style={{ background: ACCENT, color: '#ffffff' }}>
              <td style={{ padding: '8px 10px', fontWeight: 700 }}>សរុប | Total</td>
              <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, fontSize: 16 }}>{money(totals.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Payment instruction */}
      {(profile.paymentInfo || profile.paymentQr) && (
        <div
          style={{
            display: 'flex',
            gap: 18,
            alignItems: 'center',
            marginTop: 20,
            padding: 14,
            border: `1px solid ${LINE}`,
            borderRadius: 10,
            background: '#f8fafc',
          }}
        >
          {profile.paymentQr && (
            <img
              src={safeImage(profile.paymentQr)}
              alt=""
              style={{ width: 130, height: 130, objectFit: 'contain', background: '#ffffff', borderRadius: 6, flexShrink: 0 }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: ACCENT, marginBottom: 4 }}>ការណែនាំបង់ប្រាក់ | Payment instruction</div>
            {profile.paymentInfo && <div style={{ whiteSpace: 'pre-line' }}>{profile.paymentInfo}</div>}
            {profile.paymentQr && (
              <div style={{ color: MUTED, fontSize: 12, marginTop: 4 }}>ស្កេន QR ដើម្បីបង់ប្រាក់ | Scan the QR code to pay</div>
            )}
          </div>
        </div>
      )}

      {/* Signatures */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 60, marginTop: 'auto', paddingTop: 40 }}>
        {[
          { km: 'ហត្ថលេខា និងឈ្មោះ អ្នកទិញ', en: "Customer's signature & name", image: null },
          { km: 'ហត្ថលេខា និងឈ្មោះ អ្នកលក់', en: "Seller's signature & name", image: profile.signature },
        ].map((sign) => (
          <div key={sign.en} style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: 80, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
              {safeImage(sign.image) && <img src={safeImage(sign.image)} alt="" style={{ maxHeight: 78, maxWidth: 220, objectFit: 'contain' }} />}
            </div>
            <div style={{ borderTop: `1px solid ${DARK}`, paddingTop: 6 }}>
              <div>{sign.km}</div>
              <div style={{ color: MUTED }}>{sign.en}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 28,
          paddingTop: 10,
          borderTop: `2px solid ${ACCENT}`,
          color: MUTED,
          fontSize: 12.5,
        }}
      >
        <span>Thank you for your support!</span>
        <span>សូមអរគុណចំពោះការគាំទ្រ!</span>
      </div>
    </div>
  )
}
