import { Package } from 'lucide-react'
import type { CatalogItem } from '../../types/database'
import { safeImage } from '../../utils/safeImage'

// The photo of a library item, or a box icon when it has none.
export function ItemThumb({ item, size = 'h-10 w-10' }: { item: Pick<CatalogItem, 'name' | 'image'>; size?: string }) {
  return (
    <div
      className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-xl ${
        item.image ? 'border border-slate-200 bg-[#ffffff]' : 'bg-primary/10 text-primary'
      }`}
    >
      {item.image ? (
        <img src={safeImage(item.image)} alt={item.name} loading="lazy" className="h-full w-full object-contain" />
      ) : (
        <Package className="h-5 w-5" />
      )}
    </div>
  )
}
