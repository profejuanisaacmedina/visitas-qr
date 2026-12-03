export class ErrorApi extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje); }
}

async function llamar<T>(metodo: string, ruta: string, datos?: unknown): Promise<T> {
  const r = await fetch(`/api${ruta}`, {
    method: metodo,
    credentials: 'same-origin',
    // Siempre JSON: el servidor rechaza escrituras sin JSON (protección CSRF)
    headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: metodo === 'GET' ? undefined : JSON.stringify(datos ?? {}),
  });
  let j: unknown = null;
  try { j = await r.json(); } catch { /* sin cuerpo */ }
  if (!r.ok) {
    const msg = (j as { error?: string })?.error || (r.status >= 500 ? 'El servidor no responde. Intenta de nuevo.' : `Error ${r.status}`);
    if (r.status === 401 && !ruta.startsWith('/auth/')) window.dispatchEvent(new CustomEvent('visitas:sesion-terminada'));
    throw new ErrorApi(r.status, msg);
  }
  return j as T;
}

export const api = {
  get: <T = any>(ruta: string) => llamar<T>('GET', ruta),
  post: <T = any>(ruta: string, datos?: unknown) => llamar<T>('POST', ruta, datos),
  put: <T = any>(ruta: string, datos?: unknown) => llamar<T>('PUT', ruta, datos),
  del: <T = any>(ruta: string, datos?: unknown) => llamar<T>('DELETE', ruta, datos),
};

/** Descarga un archivo y lo guarda con el nombre que indica el servidor. */
export async function descargar(ruta: string, nombre = 'archivo') {
  const r = await fetch(`/api${ruta}`, { credentials: 'same-origin' });
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    throw new ErrorApi(r.status, j?.error || `Error ${r.status}`);
  }
  const m = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await r.blob());
  a.download = m ? decodeURIComponent(m[1]) : nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

/** Lee un archivo de imagen como data URL, reduciéndolo a `max` px de lado. */
export function imagenComoDataUrl(archivo: File, max = 1200): Promise<string> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => mal(new Error('No se pudo leer la imagen'));
    img.src = URL.createObjectURL(archivo);
  });
}

/** Convierte un objeto de filtros en "?a=1&b=2" (omite los vacíos). */
export const consulta = (f: Record<string, string | number | null | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== '' && v != null) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
