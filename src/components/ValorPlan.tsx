import { Check, Minus } from 'lucide-react'
import { cn } from './ui'

/** Celda de la comparativa de planes: ✓, — o el texto del límite. */
export function ValorPlan({ v, destacado }: { v: boolean | string; destacado?: boolean }) {
  if (v === true) return <Check className={cn('mx-auto size-5', destacado ? 'text-marca-600' : 'text-emerald-600')} aria-label="Incluido" />
  if (v === false) return <Minus className="mx-auto size-5 text-slate-300" aria-label="No incluido" />
  return <span className="text-sm font-medium text-slate-700">{v}</span>
}
