import { ArrowDownRight, ArrowUpRight, CalendarRange, Clock, Download, Filter, Globe2, Loader2, LogIn, Maximize2, Minimize2, Repeat, Search, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BarrasH, Columnas, Reparto } from '../../components/Graficos';
import { Boton, Cargando, cn, Encabezado, Entrada, Insignia, Selector, Tabla, Tarjeta, Td } from '../../components/ui';
import { api, consulta, descargar } from '../../lib/api';
import { DIA_SEMANA, duracion, fechaCorta, fechaDiaMes, fechaHora, hora12, hoyISO, numero, sumarDias, TIPO_DOC } from '../../lib/formato';
import { usePantallaCompleta } from '../../components/Layout';
import { useSesion } from '../../lib/sesion';
import { DetalleVisita, FotoVisita, type Catalogos } from '../Registro';

type Rango = 'hoy' | '7' | '30' | 'mes' | 'anio' | 'personalizado';
const RANGOS: [Rango, string][] = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['mes', 'Este mes'], ['anio', 'Este año'], ['personalizado', 'Personalizado']];

function fechasDe(r: Rango, desde: string, hasta: string) {
  const h = hoyISO();
  if (r === 'hoy') return { desde: h, hasta: h };
  if (r === '7') return { desde: sumarDias(h, -6), hasta: h };
  if (r === '30') return { desde: sumarDias(h, -29), hasta: h };
  if (r === 'mes') return { desde: `${h.slice(0, 8)}01`, hasta: h };
  if (r === 'anio') return { desde: `${h.slice(0, 4)}-01-01`, hasta: h };
  return { desde, hasta };
}

const FILTROS_VACIOS = { sede_id: '', area_id: '', motivo_id: '', tipo_documento: '', sexo: '', registrado_por: '', estado: '', buscar: '' };
const POR_PAGINA = 25;

export default function Panel() {
  const { yo } = useSesion();
  const [rango, setRango] = useState<Rango>('30');
  const [libre, setLibre] = useState({ desde: sumarDias(hoyISO(), -29), hasta: hoyISO() });
  const [f, setF] = useState(FILTROS_VACIOS);
  const [catalogos, setCatalogos] = useState<Catalogos>({ sedes: [], areas: [], motivos: [] });
  const nacional = yo?.rol === 'admin' && catalogos.sedes.length > 1;
  const [usuarios, setUsuarios] = useState<{ id: number; nombre: string }[]>([]);
  const [datos, setDatos] = useState<any | null>(null);
  const [lista, setLista] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [pagina, setPagina] = useState(0);
  const [detalle, setDetalle] = useState<any | null>(null);
  const [exportando, setExportando] = useState(false);
  const pantalla = usePantallaCompleta();
  const [actualizado, setActualizado] = useState<Date | null>(null);

  const fechas = fechasDe(rango, libre.desde, libre.hasta);
  const q = consulta({ ...fechas, ...f });
  const activos = Object.values(f).filter(Boolean).length;

  useEffect(() => {
    api.get<Catalogos>('/catalogos?todos=1').then(setCatalogos);
    api.get('/usuarios').then(setUsuarios).catch(() => {});
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      setError(''); setPagina(0);
      Promise.all([api.get(`/panel${q}`), api.get(`/visitas${q}${q ? '&' : '?'}limite=2000`)])
        .then(([p, l]) => { setDatos(p); setLista(l); setActualizado(new Date()); })
        .catch((e) => setError((e as Error).message));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  // Los indicadores se actualizan solos cada minuto (en pantalla completa también el detalle, para dejarlo en un monitor)
  useEffect(() => {
    const t = setInterval(() => {
      api.get(`/panel${q}`).then((p) => { setDatos(p); setActualizado(new Date()); }).catch(() => {});
      if (pantalla.activa) api.get(`/visitas${q}${q ? '&' : '?'}limite=2000`).then(setLista).catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, [q, pantalla.activa]);

  const k = datos?.kpis;
  const variacion = k && k.total_anterior ? Math.round(((k.total - k.total_anterior) / k.total_anterior) * 100) : null;
  const porDia = useMemo(() => (datos?.por_dia ?? []).map((d: any) => ({ etiqueta: fechaDiaMes(d.fecha), detalle: fechaCorta(d.fecha), valor: d.n })), [datos]);
  const set = (c: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [c]: e.target.value });

  return (
    <>
      <Encabezado titulo={yo?.rol === 'admin' ? `Dashboard de visitas${nacional ? ' · Todas las sedes' : ''}` : `Dashboard de visitas · ${yo?.sede ?? ''}`} descripcion={datos ? `Del ${fechaCorta(fechas.desde)} al ${fechaCorta(fechas.hasta)} · ${datos.rango.dias} día${datos.rango.dias === 1 ? '' : 's'}` : ' '}
        acciones={<>
          {actualizado && <span className="text-xs text-slate-500">Actualizado a las {actualizado.toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' })} · cada minuto</span>}
          {!pantalla.activa && (
            <Boton variante="secundario" cargando={exportando} onClick={async () => {
              setExportando(true);
              try { await descargar(`/visitas/exportar/csv${q}`, 'visitas.csv'); } catch (e) { alert((e as Error).message); } finally { setExportando(false); }
            }}><Download className="size-4" />Exportar a Excel (CSV)</Boton>
          )}
          <Boton variante={pantalla.activa ? 'primario' : 'secundario'} onClick={pantalla.alternar} title={pantalla.activa ? 'Salir de pantalla completa (Esc)' : 'Ver el Dashboard en pantalla completa, por ejemplo en un monitor aparte'}>
            {pantalla.activa ? <><Minimize2 className="size-4" />Salir de pantalla completa</> : <><Maximize2 className="size-4" />Pantalla completa</>}
          </Boton>
        </>} />

      {/* Filtros: una sola fila arriba de los gráficos */}
      <section className="no-imprimir mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Filtros">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarRange className="size-4 text-slate-500" />
          <div className="flex flex-wrap rounded-lg bg-slate-100 p-0.5 text-sm" role="group" aria-label="Periodo">
            {RANGOS.map(([r, t]) => (
              <button key={r} onClick={() => setRango(r)} aria-pressed={rango === r}
                className={cn('rounded-md px-3 py-1', rango === r ? 'bg-white font-medium text-marca-800 shadow-sm' : 'text-slate-600 hover:text-slate-900')}>{t}</button>
            ))}
          </div>
          {rango === 'personalizado' && (
            <div className="flex items-center gap-2 text-sm">
              <Entrada type="date" aria-label="Desde" value={libre.desde} max={libre.hasta} onChange={(e) => setLibre({ ...libre, desde: e.target.value })} className="w-40 py-1" />
              <span className="text-slate-500">a</span>
              <Entrada type="date" aria-label="Hasta" value={libre.hasta} min={libre.desde} max={hoyISO()} onChange={(e) => setLibre({ ...libre, hasta: e.target.value })} className="w-40 py-1" />
            </div>
          )}
          {!datos && !error && <Loader2 className="size-4 animate-spin text-slate-400" />}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 min-[1800px]:grid-cols-8">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
            <Entrada className="pl-8" placeholder="Nombre, documento…" aria-label="Buscar" value={f.buscar} onChange={set('buscar')} />
          </div>
          {nacional && (
            <Selector aria-label="Sede" value={f.sede_id} onChange={(e) => setF({ ...f, sede_id: e.target.value, area_id: '' })}>
              <option value="">Todas las sedes</option>{catalogos.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </Selector>
          )}
          <Selector aria-label="Área" value={f.area_id} onChange={set('area_id')}>
            <option value="">Todas las áreas</option>
            {catalogos.areas.filter((a) => !f.sede_id || a.todas_sedes || a.sedes_ids?.includes(Number(f.sede_id)))
              .map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </Selector>
          <Selector aria-label="Motivo" value={f.motivo_id} onChange={set('motivo_id')}>
            <option value="">Todos los motivos</option>{catalogos.motivos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </Selector>
          <Selector aria-label="Tipo de documento" value={f.tipo_documento} onChange={set('tipo_documento')}>
            <option value="">Todo documento</option><option value="cedula">Cédula</option><option value="pasaporte">Pasaporte</option><option value="otro">Otro</option>
          </Selector>
          <Selector aria-label="Sexo" value={f.sexo} onChange={set('sexo')}>
            <option value="">Ambos sexos</option><option value="F">Femenino</option><option value="M">Masculino</option>
          </Selector>
          <Selector aria-label="Registrado por" value={f.registrado_por} onChange={set('registrado_por')}>
            <option value="">Todo usuario</option>{usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </Selector>
          <Selector aria-label="Estado" value={f.estado} onChange={set('estado')}>
            <option value="">Con y sin salida</option><option value="dentro">Sin salida</option><option value="salio">Con salida</option>
          </Selector>
        </div>
        {activos > 0 && (
          <button onClick={() => setF(FILTROS_VACIOS)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-marca-700 hover:underline">
            <X className="size-3.5" />Quitar {activos} filtro{activos === 1 ? '' : 's'}
          </button>
        )}
      </section>

      {error && <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {!datos ? <Cargando /> : (
        <div className="space-y-6">
          {/* Indicadores */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <Kpi icono={Users} titulo="Visitas" valor={numero(k.total)}
              detalle={variacion === null ? 'Sin visitas en el periodo anterior' : (
                <span className={cn('inline-flex items-center gap-0.5 font-medium', variacion >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                  {variacion >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(variacion)} %
                  <span className="font-normal text-slate-500">&nbsp;vs. periodo anterior ({numero(k.total_anterior)})</span>
                </span>
              )} />
            <Kpi icono={Repeat} titulo="Visitantes únicos" valor={numero(k.unicos)} detalle={k.total ? `${numero(k.total / Math.max(1, k.unicos), 1)} visitas por persona` : '—'} />
            <Kpi icono={LogIn} titulo="Adentro ahora" valor={numero(k.dentro_ahora)} detalle="Registrados hoy sin salida" destacado />
            <Kpi icono={Clock} titulo="Permanencia promedio" valor={duracion(k.promedio_min)} detalle={k.salidas_automaticas ? `${numero(k.salidas_automaticas)} con salida automática (no se cuentan)` : 'Entre la entrada y la salida'} />
            <Kpi icono={CalendarRange} titulo="Promedio diario" valor={numero(k.promedio_diario, 1)} detalle={`en ${datos.rango.dias} día${datos.rango.dias === 1 ? '' : 's'}`} />
            <Kpi icono={Globe2} titulo="Con pasaporte" valor={numero(k.pasaporte ?? 0)} detalle={k.total ? `${Math.round(((k.pasaporte ?? 0) / k.total) * 100)} % de las visitas` : '—'} />
          </div>

          {datos.rango.dias > 1 && (
            <Tarjeta titulo="Visitas por día">
              <Columnas datos={porDia} alto={220} />
            </Tarjeta>
          )}

          {nacional && !f.sede_id && datos.por_sede.length > 0 && (
            <Tarjeta titulo="Visitas por sede"><BarrasH datos={datos.por_sede.map((x: any) => ({ etiqueta: x.nombre, valor: x.n }))} total={k.total} max={30} /></Tarjeta>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta titulo="Visitas por hora de entrada">
              <Columnas datos={datos.por_hora.map((h: any) => ({ etiqueta: String(h.hora % 12 || 12) + (h.hora < 12 ? 'a' : 'p'), detalle: `${hora12(`${h.hora}:00`)} – ${hora12(`${h.hora}:59`)}`, valor: h.n }))} cadaEtiqueta={1} />
            </Tarjeta>
            <Tarjeta titulo="Visitas por día de la semana">
              <Columnas datos={datos.por_dia_semana.map((d: any) => ({ etiqueta: DIA_SEMANA[d.dia], valor: d.n }))} cadaEtiqueta={1} />
            </Tarjeta>
            <Tarjeta titulo="Visitas por área"><BarrasH datos={datos.por_area.map((x: any) => ({ etiqueta: x.nombre, valor: x.n }))} total={k.total} /></Tarjeta>
            <Tarjeta titulo="Visitas por motivo"><BarrasH datos={datos.por_motivo.map((x: any) => ({ etiqueta: x.nombre, valor: x.n }))} total={k.total} /></Tarjeta>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Tarjeta titulo="Perfil de los visitantes">
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Documento</p>
                  <Reparto partes={[
                    { etiqueta: 'Cédula', valor: k.cedula ?? 0, clase: 'bg-marca-600' },
                    { etiqueta: 'Pasaporte', valor: k.pasaporte ?? 0, clase: 'bg-sky-700' },
                    { etiqueta: 'Otro', valor: k.otro ?? 0, clase: 'bg-slate-300' },
                  ]} />
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Sexo</p>
                  <Reparto partes={[
                    { etiqueta: 'Femenino', valor: k.mujeres ?? 0, clase: 'bg-marca-600' },
                    { etiqueta: 'Masculino', valor: k.hombres ?? 0, clase: 'bg-sky-700' },
                    { etiqueta: 'No indicado', valor: k.total - (k.mujeres ?? 0) - (k.hombres ?? 0), clase: 'bg-slate-300' },
                  ]} />
                </div>
              </div>
            </Tarjeta>
            <Tarjeta titulo="Nacionalidad"><BarrasH datos={datos.por_nacionalidad.map((x: any) => ({ etiqueta: x.nombre, valor: x.n }))} total={k.total} max={6} /></Tarjeta>
            <Tarjeta titulo="Registradas por usuario"><BarrasH datos={datos.por_usuario.map((x: any) => ({ etiqueta: x.nombre, valor: x.n }))} total={k.total} max={6} /></Tarjeta>
          </div>

          <Tarjeta titulo="Visitantes frecuentes" sinRelleno>
            <Tabla columnas={['Visitante', 'Documento', 'Empresa o institución', 'Visitas', 'Última visita']} vacio={!datos.frecuentes.length}>
              {datos.frecuentes.map((x: any) => (
                <tr key={x.numero_documento} className="hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">{x.nombre}</Td><Td>{x.numero_documento}</Td><Td>{x.procedencia ?? '—'}</Td>
                  <Td className="tabular-nums font-semibold">{x.n}</Td><Td>{fechaHora(x.ultima)}</Td>
                </tr>
              ))}
            </Tabla>
          </Tarjeta>

          {/* Listado (vista en tabla de los mismos datos) */}
          <Tarjeta sinRelleno titulo={<span className="inline-flex items-center gap-2"><Filter className="size-4 text-marca-700" />Detalle de visitas</span>}
            acciones={lista && <span className="text-sm text-slate-500">{numero(lista.length)}{lista.length >= 2000 ? '+ (exporta para verlas todas)' : ''} registros</span>}>
            {!lista ? <Cargando /> : (
              <>
                <Tabla columnas={['', 'Fecha y sede', 'Visitante', 'Documento', 'Área', 'Motivo', 'Entrada', 'Salida', 'Registró']} vacio={!lista.length}>
                  {lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((v) => (
                    <tr key={v.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setDetalle(v)}>
                      <Td><FotoVisita id={v.tiene_foto ? v.id : null} className="size-8 rounded-md" /></Td>
                      <Td>{fechaCorta(v.entrada)}<span className="block max-w-40 truncate text-xs text-slate-500">{v.sede}</span></Td>
                      <Td className="font-medium text-slate-900">{v.nombres} {v.apellidos ?? ''}{v.procedencia && <span className="block text-xs font-normal text-slate-500">{v.procedencia}</span>}</Td>
                      <Td><span className="text-xs text-slate-500">{TIPO_DOC[v.tipo_documento]}</span><br />{v.numero_documento}</Td>
                      <Td className="max-w-56 truncate">{v.area}</Td>
                      <Td>{v.motivo}</Td>
                      <Td>{hora12(v.entrada)}</Td>
                      <Td>{v.salida ? <>{hora12(v.salida)}<span className="block text-xs text-slate-500">{v.salida_automatica ? 'Automática' : duracion(v.minutos)}</span></> : <Insignia color="ambar">Sin salida</Insignia>}</Td>
                      <Td className="text-slate-500">{v.registrado_por}</Td>
                    </tr>
                  ))}
                </Tabla>
                {lista.length > POR_PAGINA && (
                  <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
                    <span className="text-slate-500">Página {pagina + 1} de {Math.ceil(lista.length / POR_PAGINA)}</span>
                    <div className="flex gap-2">
                      <Boton tam="sm" variante="secundario" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Boton>
                      <Boton tam="sm" variante="secundario" disabled={(pagina + 1) * POR_PAGINA >= lista.length} onClick={() => setPagina(pagina + 1)}>Siguiente</Boton>
                    </div>
                  </div>
                )}
              </>
            )}
          </Tarjeta>
        </div>
      )}
      {detalle && <DetalleVisita visita={detalle} alCerrar={() => setDetalle(null)} />}
    </>
  );
}

function Kpi({ icono: I, titulo, valor, detalle, destacado }: { icono: LucideIcon; titulo: string; valor: ReactNode; detalle?: ReactNode; destacado?: boolean }) {
  return (
    <div className={cn('rounded-xl border p-4 shadow-sm', destacado ? 'border-marca-200 bg-marca-50' : 'border-slate-200 bg-white')}>
      <div className="flex items-center gap-2">
        <span className={cn('grid size-8 place-items-center rounded-lg', destacado ? 'bg-marca-700 text-white' : 'bg-marca-50 text-marca-700')}><I className="size-4" /></span>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{valor}</p>
      {detalle && <p className="mt-1 text-xs text-slate-500">{detalle}</p>}
    </div>
  );
}
