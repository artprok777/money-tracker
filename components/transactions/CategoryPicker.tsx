import { Category } from '@/types'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface Props {
  value: string
  onChange: (value: string) => void
  categories: Category[]
}

export function CategoryPicker({ value, onChange, categories }: Props) {
  const visible = categories.filter(c => !['internal_conversion', 'internal_savings', 'refund'].includes(c.key))
  return (
    <Select value={value} onValueChange={(v) => v != null && onChange(v)}>
      <SelectTrigger className="bg-slate-700 border-slate-600">
        <SelectValue placeholder="Категорія" />
      </SelectTrigger>
      <SelectContent className="bg-slate-800 border-slate-700">
        {visible.map(c => (
          <SelectItem key={c.key} value={c.key}>
            {c.emoji} {c.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
