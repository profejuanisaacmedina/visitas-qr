import { CheckCircle2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Boton, Campo, Entrada, Modal } from '../components/ui';
import { api } from '../lib/api';
import { useSesion } from '../lib/sesion';
import { botonPrincipal, CampoLinea, DisenoAcceso, ErrorTexto } from './Entrar';

function useCambio(alTerminar: () => void) {
  const [d, setD] = useState({ actual: '', nueva: '', repetir: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (d.nueva !== d.repetir) return setError('Las contraseñas nuevas no coinciden.');
    setEnviando(true); setError('');
    try { await api.post('/auth/cambiar-clave', { actual: d.actual, nueva: d.nueva }); alTerminar(); }
    catch (err) { setError((err as Error).message); }
    finally { setEnviando(false); }
  }
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  return { d, set, error, enviando, enviar };
}

/** Pantalla obligatoria al entrar con una contraseña temporal. */
export default function CambiarClave() {
  const { recargar, salir } = useSesion();
  const c = useCambio(recargar);
  return (
    <DisenoAcceso>
      <form onSubmit={c.enviar}>
        <h2 className="text-4xl font-bold tracking-tight text-slate-900">Crea tu contraseña</h2>
        <p className="mt-3 text-[15px] text-slate-500">Entraste con una contraseña temporal. Crea una propia: al menos 10 caracteres, con letras y números.</p>
        <div className="mt-10 space-y-5">
          <CampoLinea etiqueta="Contraseña temporal" type="password" autoComplete="current-password" required value={c.d.actual} onChange={c.set('actual')} />
          <CampoLinea etiqueta="Nueva contraseña" type="password" autoComplete="new-password" required value={c.d.nueva} onChange={c.set('nueva')} />
          <CampoLinea etiqueta="Repite la nueva contraseña" type="password" autoComplete="new-password" required value={c.d.repetir} onChange={c.set('repetir')} />
        </div>
        <div className="mt-8 space-y-3">
          {c.error && <ErrorTexto>{c.error}</ErrorTexto>}
          <button className={botonPrincipal} disabled={c.enviando}>{c.enviando && <Loader2 className="size-4 animate-spin" />}Guardar y continuar</button>
          <button type="button" onClick={salir} className="w-full py-2 text-sm font-medium text-slate-500 hover:text-slate-900">Salir</button>
        </div>
      </form>
    </DisenoAcceso>
  );
}

/** Cambio voluntario de contraseña (cuentas locales), desde el menú del usuario. */
export function ModalCambiarClave({ alCerrar }: { alCerrar: () => void }) {
  const [listo, setListo] = useState(false);
  const c = useCambio(() => setListo(true));
  return (
    <Modal abierto titulo="Cambiar mi contraseña" alCerrar={alCerrar}>
      {listo ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
          <p className="text-sm text-slate-600">Tu contraseña cambió. Se cerraron tus sesiones en otros equipos.</p>
          <Boton onClick={alCerrar}>Cerrar</Boton>
        </div>
      ) : (
        <form onSubmit={c.enviar} className="space-y-4">
          <Campo etiqueta="Contraseña actual"><Entrada type="password" autoComplete="current-password" required value={c.d.actual} onChange={c.set('actual')} /></Campo>
          <Campo etiqueta="Nueva contraseña" ayuda="Al menos 10 caracteres, con letras y números."><Entrada type="password" autoComplete="new-password" required value={c.d.nueva} onChange={c.set('nueva')} /></Campo>
          <Campo etiqueta="Repite la nueva contraseña"><Entrada type="password" autoComplete="new-password" required value={c.d.repetir} onChange={c.set('repetir')} /></Campo>
          {c.error && <ErrorTexto>{c.error}</ErrorTexto>}
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={alCerrar}>Cancelar</Boton>
            <Boton cargando={c.enviando}>Guardar</Boton>
          </div>
        </form>
      )}
    </Modal>
  );
}
