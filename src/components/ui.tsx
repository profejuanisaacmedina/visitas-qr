import { Loader2, X } from 'lucide-react';
import {
  useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variante = 'primario' | 'secundario' | 'fantasma' | 'peligro';
const VARIANTES: Record<Variante, string> = {
  primario: 'bg-marca-700 text-white hover:bg-marca-800 shadow-sm',
  secundario: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
  fantasma: 'text-slate-600 hover:bg-slate-100',
  peligro: 'bg-rose-600 text-white hover:bg-rose-700',
};

export function Boton({ variante = 'primario', cargando, tam = 'md', className, children, ...resto }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean; tam?: 'sm' | 'md' | 'lg' }) {
  return (
    <button {...resto} disabled={resto.disabled || cargando}
      className={cn('inline-flex items-center justify-center gap-2 rounded-lg font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
        tam === 'sm' ? 'px-2.5 py-1.5 text-sm' : tam === 'lg' ? 'px-6 py-3 text-base' : 'px-4 py-2 text-sm', VARIANTES[variante], className)}>
      {cargando && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Tarjeta({ titulo, acciones, className, children, sinRelleno }: { titulo?: ReactNode; acciones?: ReactNode; className?: string; children: ReactNode; sinRelleno?: boolean }) {
  return (
    <section className={cn('rounded-xl border border-slate-200 bg-white shadow-sm', className)}>
      {(titulo || acciones) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          <h2 className="text-base font-semibold text-slate-800">{titulo}</h2>
          <div className="flex flex-wrap items-center gap-2">{acciones}</div>
        </header>
      )}
      <div className={sinRelleno ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export function Campo({ etiqueta, ayuda, requerido, className, children }: { etiqueta: string; ayuda?: string; requerido?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{etiqueta}{requerido && <span className="text-marca-600"> *</span>}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-slate-500">{ayuda}</span>}
    </label>
  );
}

const clsInput = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-500/20 disabled:bg-slate-100';
const conAncho = (c?: string) => cn(c && /(^|\s)w-/.test(c) ? clsInput.replace('w-full ', '') : clsInput, c);
export const Entrada = (p: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) => <input {...p} className={conAncho(p.className)} />;
export const AreaTexto = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={conAncho(p.className)} />;
export const Selector = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={conAncho(p.className)} />;

export function Casilla({ etiqueta, checked, onChange }: { etiqueta: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" className="size-4 accent-marca-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {etiqueta}
    </label>
  );
}

const COLOR_INSIGNIA = {
  rojo: 'bg-marca-50 text-marca-700 ring-marca-200',
  azul: 'bg-sky-50 text-sky-700 ring-sky-200',
  verde: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ambar: 'bg-amber-50 text-amber-700 ring-amber-200',
  gris: 'bg-slate-100 text-slate-600 ring-slate-200',
};
export function Insignia({ color = 'gris', children }: { color?: keyof typeof COLOR_INSIGNIA; children: ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', COLOR_INSIGNIA[color])}>{children}</span>;
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'info' | 'exito' | 'alerta'; children: ReactNode }) {
  const c = {
    error: 'border-rose-200 bg-rose-50 text-rose-800', info: 'border-sky-200 bg-sky-50 text-sky-900',
    exito: 'border-emerald-200 bg-emerald-50 text-emerald-800', alerta: 'border-amber-200 bg-amber-50 text-amber-900',
  }[tipo];
  return <div role={tipo === 'error' ? 'alert' : 'status'} className={cn('rounded-lg border px-4 py-3 text-sm', c)}>{children}</div>;
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="size-5 animate-spin" />{texto}</div>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Tabla({ columnas, children, vacio }: { columnas: ReactNode[]; children: ReactNode; vacio?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            {columnas.map((c, i) => <th key={i} className="whitespace-nowrap px-4 py-2.5">{c}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {vacio && <Vacio>No hay registros.</Vacio>}
    </div>
  );
}
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cn('whitespace-nowrap px-4 py-2.5', className)}>{children}</td>;

export function Modal({ abierto, alCerrar, titulo, ancho = 'md', children }: { abierto: boolean; alCerrar: () => void; titulo: string; ancho?: 'md' | 'lg' | 'xl'; children: ReactNode }) {
  useEffect(() => {
    if (!abierto) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && alCerrar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [abierto, alCerrar]);
  if (!abierto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4" onMouseDown={alCerrar}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={cn('my-8 w-full rounded-xl bg-white shadow-xl', { md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' }[ancho])} onMouseDown={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h3 className="font-semibold text-slate-800">{titulo}</h3>
          <button onClick={alCerrar} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Cerrar"><X className="size-5" /></button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{titulo}</h1>
        {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
      </div>
      {acciones && <div className="no-imprimir flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

/** Muestra una contraseña temporal una sola vez. */
export function ClaveTemporal({ usuario, clave }: { usuario: string; clave: string }) {
  return (
    <Aviso tipo="info">
      <p className="font-medium">Entrega estos datos a la persona (la contraseña no se volverá a mostrar):</p>
      <p className="mt-1">Usuario: <b>{usuario}</b></p>
      <p>Contraseña temporal: <code className="rounded bg-white px-1.5 py-0.5 font-mono text-base">{clave}</code></p>
      <p className="mt-1 text-xs">Al entrar, el sistema le pedirá crear su propia contraseña.</p>
    </Aviso>
  );
}
