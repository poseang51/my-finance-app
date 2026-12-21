import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { Currency } from '../../types/finance'
import { formatMoney } from '../../utils/money'

export type DonutSlice = {
  name: string
  value: number // minor units
  color: string
}

type CategoryDonutProps = {
  data: DonutSlice[]
  currency: Currency
  centerLabel: string
  centerValue: string
}

// A ring chart: each slice is one category, using the category's own color.
export function CategoryDonut({ data, currency, centerLabel, centerValue }: CategoryDonutProps) {
  return (
    // A fixed square size keeps the total exactly in the middle of the ring,
    // also when printing (the page width changes, but the ring does not).
    <div className="relative mx-auto h-64 w-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="92%"
            paddingAngle={data.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => formatMoney(Number(value), currency)} />
        </PieChart>
      </ResponsiveContainer>
      {/* Total in the middle of the ring */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-slate-500">{centerLabel}</span>
        <span className="text-lg font-bold tabular-nums">{centerValue}</span>
      </div>
    </div>
  )
}
