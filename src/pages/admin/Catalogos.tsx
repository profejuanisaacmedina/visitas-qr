import { Building2, ListChecks, MapPin, Pencil, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Aviso, Boton, Campo, Cargando, Casilla, cn, Encabezado, Entrada, Insignia, Modal, Selector, Tabla, Tarjeta, Td } from '../../components/ui';
import { api } from '../../lib/api';
import { numero } from '../../lib/formato';
import type { Catalogo, Catalogos as Cat } from '../Registro';

type Tipo = 'sedes' | 'areas' | 'motivos';
const NOMBRE: Record<Tipo, { uno: string; nuevo: string }> = {
  sedes: { uno: 'sede', nuevo: 'Nueva sede o sucursal' },
  areas: { uno: 'área', nuevo: 'Nueva área' },
  motivos: { uno: 'motivo', nuevo: 'Nuevo motivo' },
};

export default function Catalogos() {
  const [datos, setDatos] = useState<Cat | null>(null);
  const [editar, setEditar] = useState<{ tipo: Tipo; item: Catalogo | null } | null>(null);
  const [sedeAreas, setSedeAreas] = useState('');
  const cargar = () => api.get<Cat>('/catalogos?todos=1').then(setDatos);
  useEffect(() => { cargar(); }, []);

  const estado = (x: Catalogo) => (x.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia>Inactivo</Insignia>);
  const lapiz = (tipo: Tipo, x: Catalogo) => <Boton tam="sm" variante="fantasma" title="Editar" onClick={() => setEditar({ tipo, item: x })}><Pencil className="size-4" /></Boton>;
  const titulo = (texto: string, Icono: typeof Building2) => <span className="inline-flex items-center gap-2"><Icono className="size-4 text-marca-700" />{texto}</span>;
  const agregar = (tipo: Tipo, texto = 'Agregar') => <Boton tam="sm" onClick={() => setEditar({ tipo, item: null })}><Plus className="size-4" />{texto}</Boton>;
  // Filtro: áreas disponibles en una sede (las propias y las de todas las sedes), o solo las comunes
  const areas = datos?.areas.filter((a) => !sedeAreas || (sedeAreas === 'todas' ? a.todas_sedes : a.todas_sedes || a.sedes_ids?.includes(Number(sedeAreas)))) ?? [];
  const nombreSede = (id: number) => datos?.sedes.find((s) => s.id === id)?.nombre ?? '';
  const sedesDeArea = (a: Catalogo) => {
    if (a.todas_sedes) return <Insignia color="azul">Todas las sedes</Insignia>;
    const nombres = (a.sedes_ids ?? []).map(nombreSede);
    return <span title={nombres.join('\n')}>{nombres.slice(0, 3).join(', ')}{nombres.length > 3 && <span className="text-slate-500"> y {nombres.length - 3} más</span>}</span>;
  };

  return (
    <>
      <Encabezado titulo="Sedes, áreas y motivos" descripcion="Las opciones del formulario de registro de tu organización. Los que ya tienen visitas no se borran: se desactivan." />
      {!datos ? <Cargando /> : (
        <div className="space-y-6">
          <Tarjeta sinRelleno titulo={titulo('Sedes o sucursales', MapPin)} acciones={agregar('sedes', 'Agregar sede')}>
            <Tabla columnas={['Sede', 'Tipo', 'Ubicación', 'Usuarios activos', 'Visitas', 'Estado', '']} vacio={!datos.sedes.length}>
              {datos.sedes.map((x) => (
                <tr key={x.id} className={cn('hover:bg-slate-50', !x.activo && 'opacity-60')}>
                  <Td className="whitespace-normal font-medium text-slate-900">{x.nombre}</Td>
                  <Td>{x.tipo === 'principal' ? <Insignia color="rojo">Sede principal</Insignia> : <Insignia color="gris">Sucursal</Insignia>}</Td>
                  <Td className="text-slate-500">{x.ubicacion ?? '—'}</Td>
                  <Td className="tabular-nums">{numero(x.usuarios ?? 0)}</Td>
                  <Td className="tabular-nums">{numero(x.usos ?? 0)}</Td>
                  <Td>{estado(x)}</Td>
                  <Td>{lapiz('sedes', x)}</Td>
                </tr>
              ))}
            </Tabla>
          </Tarjeta>

          <div className="grid items-start gap-6 min-[1800px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Tarjeta sinRelleno titulo={titulo('Áreas o departamentos', Building2)} acciones={<>
              <Selector aria-label="Sede" value={sedeAreas} onChange={(e) => setSedeAreas(e.target.value)} className="w-56 py-1">
                <option value="">Todas</option><option value="todas">Solo las de todas las sedes</option>
                {datos.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </Selector>
              {agregar('areas')}
            </>}>
              <Tabla columnas={['Nombre', 'Sedes', 'Visitas', 'Estado', '']} vacio={!areas.length}>
                {areas.map((x) => (
                  <tr key={x.id} className={cn('hover:bg-slate-50', !x.activo && 'opacity-60')}>
                    <Td className="whitespace-normal font-medium text-slate-900">{x.nombre}{x.piso && <span className="block text-xs font-normal text-slate-500">{x.piso}</span>}</Td>
                    <Td className="max-w-md whitespace-normal">{sedesDeArea(x)}</Td>
                    <Td className="tabular-nums">{numero(x.usos ?? 0)}</Td>
                    <Td>{estado(x)}</Td>
                    <Td>{lapiz('areas', x)}</Td>
                  </tr>
                ))}
              </Tabla>
            </Tarjeta>
            <Tarjeta sinRelleno titulo={titulo('Motivos de visita', ListChecks)} acciones={agregar('motivos')}>
              <Tabla columnas={['Nombre', 'Visitas', 'Estado', '']} vacio={!datos.motivos.length}>
                {datos.motivos.map((x) => (
                  <tr key={x.id} className={cn('hover:bg-slate-50', !x.activo && 'opacity-60')}>
                    <Td className="whitespace-normal font-medium text-slate-900">{x.nombre}</Td>
                    <Td className="tabular-nums">{numero(x.usos ?? 0)}</Td>
                    <Td>{estado(x)}</Td>
                    <Td>{lapiz('motivos', x)}</Td>
                  </tr>
                ))}
              </Tabla>
            </Tarjeta>
          </div>

        </div>
      )}
      {editar && datos && <FormCatalogo {...editar} sedes={datos.sedes} alCerrar={(ok) => { setEditar(null); if (ok) cargar(); }} />}
    </>
  );
}

function FormCatalogo({ tipo, item, sedes, alCerrar }: { tipo: Tipo; item: Catalogo | null; sedes: Catalogo[]; alCerrar: (ok?: boolean) => void }) {
  const [d, setD] = useState({
    nombre: item?.nombre ?? '', piso: item?.piso ?? '', ubicacion: item?.ubicacion ?? '',
    todas_sedes: item ? !!item.todas_sedes : true, sedes: item?.sedes_ids ?? [] as number[], activo: item ? !!item.activo : true,
  });
  const marcarSede = (id: number, si: boolean) => setD({ ...d, sedes: si ? [...d.sedes, id] : d.sedes.filter((x) => x !== id) });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setError('');
    try {
      if (item) await api.put(`/catalogos/${tipo}/${item.id}`, d); else await api.post(`/catalogos/${tipo}`, d);
      alCerrar(true);
    } catch (err) { setError((err as Error).message); }
    finally { setEnviando(false); }
  }
  const principal = tipo === 'sedes' && item?.tipo === 'principal';
  return (
    <Modal abierto titulo={item ? `Editar ${NOMBRE[tipo].uno}` : NOMBRE[tipo].nuevo} alCerrar={() => alCerrar()}>
      <form onSubmit={enviar} className="space-y-4">
        <Campo etiqueta="Nombre" requerido>
          <Entrada required autoFocus value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} placeholder={tipo === 'sedes' ? 'Ej.: Sucursal David' : undefined} />
        </Campo>
        {tipo === 'sedes' && (
          <Campo etiqueta="Ubicación (provincia, ciudad o dirección)"><Entrada value={d.ubicacion} onChange={(e) => setD({ ...d, ubicacion: e.target.value })} placeholder="Ej.: David, Chiriquí" /></Campo>
        )}
        {tipo === 'areas' && (
          <>
            <Campo etiqueta="Sedes donde está esta área" requerido
              ayuda="Al registrar una visita solo aparecen las áreas de la sede del usuario. Una misma área puede estar en varias sedes.">
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                <Casilla etiqueta="Todas las sedes" checked={d.todas_sedes} onChange={(v) => setD({ ...d, todas_sedes: v })} />
                {!d.todas_sedes && (
                  <>
                    <div className="flex gap-3 border-t border-slate-100 pt-2 text-xs">
                      <button type="button" className="text-marca-700 hover:underline" onClick={() => setD({ ...d, sedes: sedes.filter((s) => s.activo).map((s) => s.id) })}>Marcar todas</button>
                      <button type="button" className="text-marca-700 hover:underline" onClick={() => setD({ ...d, sedes: sedes.filter((s) => s.activo && s.tipo !== 'principal').map((s) => s.id) })}>Solo sucursales</button>
                      <button type="button" className="text-slate-500 hover:underline" onClick={() => setD({ ...d, sedes: [] })}>Ninguna</button>
                    </div>
                    <div className="grid max-h-60 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {sedes.filter((s) => s.activo || d.sedes.includes(s.id)).map((s) => (
                        <Casilla key={s.id} etiqueta={s.nombre} checked={d.sedes.includes(s.id)} onChange={(v) => marcarSede(s.id, v)} />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </Campo>
            <Campo etiqueta="Ubicación (piso, edificio)"><Entrada value={d.piso} onChange={(e) => setD({ ...d, piso: e.target.value })} placeholder="Ej.: Piso 3" /></Campo>
          </>
        )}
        {!principal && (
          <Casilla etiqueta={tipo === 'sedes' ? 'Activa (se puede asignar a usuarios)' : 'Activo (aparece en el formulario de registro)'}
            checked={d.activo} onChange={(v) => setD({ ...d, activo: v })} />
        )}
        {error && <Aviso>{error}</Aviso>}
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={() => alCerrar()}>Cancelar</Boton>
          <Boton cargando={enviando}>Guardar</Boton>
        </div>
      </form>
    </Modal>
  );
}
