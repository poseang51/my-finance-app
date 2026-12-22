// Shared by the printed invoice and its preview page.

// The library photo of each line: by the library item it was picked from, otherwise by the same name.
export function linePhotos(
  items: { id: string; description: string; catalogId?: string }[],
  catalog: { id: string; name: string; image?: string }[],
): Record<string, string> {
  const byId = new Map(catalog.map((item) => [item.id, item.image ?? '']))
  const byName = new Map(catalog.map((item) => [item.name.trim().toLowerCase(), item.image ?? '']))
  const photos: Record<string, string> = {}
  for (const line of items) {
    const photo = (line.catalogId && byId.get(line.catalogId)) || byName.get(line.description.trim().toLowerCase())
    if (photo) photos[line.id] = photo
  }
  return photos
}

// Look of the white buttons above the page.
export const toolButton =
  'flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary hover:text-primary disabled:opacity-60'

// An A4 page is 794 px wide at 96 dpi.
export const DOC_WIDTH = 794

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "2026-12-22" -> "22-Dec-2026"
export function formatDocDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}-${MONTHS[Number(month) - 1]}-${year}`
}
