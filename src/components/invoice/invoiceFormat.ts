// Shared by the printed invoice and its preview page.

// An A4 page is 794 px wide at 96 dpi.
export const DOC_WIDTH = 794

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "2026-12-22" -> "22-Dec-2026"
export function formatDocDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}-${MONTHS[Number(month) - 1]}-${year}`
}
