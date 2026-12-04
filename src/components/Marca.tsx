import { cn } from './ui'

/** Logo de Visitas-QR: ícono + nombre. `claro`: para fondos oscuros. */
export function Marca({ claro, className, tam = 'md' }: { claro?: boolean; className?: string; tam?: 'sm' | 'md' | 'lg' }) {
  const icono = { sm: 'size-8', md: 'size-9', lg: 'size-12' }[tam]
  const texto = { sm: 'text-lg', md: 'text-xl', lg: 'text-3xl' }[tam]
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img src={claro ? '/marca/logo-claro.svg' : '/marca/logo.svg'} alt="" className={cn(icono, 'shrink-0')} />
      <span className={cn('font-display font-bold tracking-tight', texto, claro ? 'text-white' : 'text-marca-950')}>
        Visitas<span className="texto-degradado">-QR</span>
      </span>
    </span>
  )
}

/** "Un producto de MyTics AI". */
export const PorMyTics = ({ className }: { className?: string }) => (
  <a href="https://mytics-ai.com" target="_blank" rel="noopener noreferrer" className={cn('hover:underline', className)}>
    Un producto de <b>MyTics AI</b>
  </a>
)
