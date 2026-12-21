import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Currency } from '../../types/finance'
import { formatMoney, formatMoneyCompact } from '../../utils/money'

export type IncomeExpensePoint = {
  label: string // e.g. "Jan"
  income: number // minor units
  expense: number // minor units
}

type IncomeExpenseChartProps = {
  data: IncomeExpensePoint[]
  currency: Currency
  incomeLabel: string
  expenseLabel: string
}

const INCOME_COLOR = '#16a34a' // success green
const EXPENSE_COLOR = '#ef4444' // red

// When every value is 0, the axis still needs a visible range ($100 or ៛400,000).
const EMPTY_AXIS_MAX: Record<Currency, number> = {
  USD: 10000, // 10000 cents = $100
  KHR: 400000, // ៛400,000
}

// Round the top of the axis up to a "nice" number (1, 2 or 5 x 10^n),
// so the 5 ticks are easy to read: 1250 -> 2000 gives $0, $5, $10, $15, $20.
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((n) => n * power >= value) ?? 10
  return step * power
}

// Bar chart comparing income and expenses for each month, in ONE currency.
export function IncomeExpenseChart({
  data,
  currency,
  incomeLabel,
  expenseLabel,
}: IncomeExpenseChartProps) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: '#64748b' }}
          />
          <YAxis
            width={56}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            domain={[0, (dataMax: number) => (dataMax > 0 ? niceMax(dataMax) : EMPTY_AXIS_MAX[currency])]}
            tickCount={5}
            tick={{ fontSize: 12, fill: '#64748b' }}
            tickFormatter={(value: number) => formatMoneyCompact(value, currency)}
          />
          <Tooltip
            cursor={{ fill: '#f1f5f9' }}
            formatter={(value) => formatMoney(Number(value), currency)}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name={incomeLabel} fill={INCOME_COLOR} radius={[6, 6, 0, 0]} />
          <Bar dataKey="expense" name={expenseLabel} fill={EXPENSE_COLOR} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}