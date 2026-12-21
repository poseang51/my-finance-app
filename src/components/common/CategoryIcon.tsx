import {
  ArrowLeftRight,
  Award,
  Briefcase,
  Bus,
  CircleDollarSign,
  CircleEllipsis,
  Clapperboard,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Utensils,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react'

// Categories store their icon as a name (text). This map turns the name into
// the real icon component. Importing only these icons keeps the app small.
const ICONS: Record<string, LucideIcon> = {
  ArrowLeftRight,
  Award,
  Briefcase,
  Bus,
  CircleDollarSign,
  CircleEllipsis,
  Clapperboard,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Utensils,
  Wifi,
  Zap,
}

type CategoryIconProps = {
  icon: string
  color: string
}

// A colored square with the category icon inside.
export function CategoryIcon({ icon, color }: CategoryIconProps) {
  const Icon = ICONS[icon] ?? CircleEllipsis
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      style={{ backgroundColor: `${color}1a`, color }}
    >
      <Icon className="h-5 w-5" />
    </div>
  )
}
