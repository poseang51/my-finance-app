import { CircleEllipsis } from 'lucide-react'
import { CATEGORY_ICONS } from './categoryIcons'

type CategoryIconProps = {
  icon: string
  color: string
}

// A colored square with the category icon inside.
export function CategoryIcon({ icon, color }: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[icon] ?? CircleEllipsis
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      style={{ backgroundColor: `${color}1a`, color }}
    >
      <Icon className="h-5 w-5" />
    </div>
  )
}
