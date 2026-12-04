import { AlertTriangle, Camera, Crown, DoorOpen, History, IdCard, Loader2, LogOut, MapPin, Printer, QrCode, Repeat, Search, UserPlus, UserRound, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEMO } from '../../shared/planes';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import EscanerDocumento, { interpretarDocumento, type DatosDocumento } from '../components/EscanerDocumento';
import FotoCaptura from '../components/FotoCaptura';
import { AreaTexto, Aviso, Boton, Campo, Cargando, Casilla, cn, Encabezado, Entrada, Insignia, Modal, Selector, Tarjeta } from '../components/ui';
import { api, consulta } from '../lib/api';
import { imprimirEtiqueta } from '../lib/etiqueta';
import { puede, useSesion } from '../lib/sesion';
import { duracion, fechaCorta, fechaHora, hora12, hoyISO, sumarDias, TIPO_DOC } from '../lib/formato';

export interface Catalogo {
  id: number; nombre: string; piso?: string | null; activo?: number; usos?: number;
  todas_sedes?: number; sedes_ids?: number[];                          // áreas: en todas las sedes o en las indicadas
  tipo?: 'principal' | 'regional'; ubicacion?: string | null; usuarios?: number; // sedes
}
export interface Catalogos { sedes: Catalogo[]; areas: Catalogo[]; motivos: Catalogo[] }

const VACIO = {
  // La nacionalidad no se escribe: se toma del documento escaneado (o del visitante ya registrado)
  tipo_documento: 'cedula', numero_documento: '', nombres: '', apellidos: '', sexo: '', nacionalidad: '', fecha_nacimiento: '',
  procedencia: '', area_id: '', motivo_id: '', persona_visitada: '', detalle: '',
};

export default function Registro() {
  const { yo } = useSesion();
  const [catalogos, setCatalogos] = useState<Catalogos>({ sedes: [], areas: [], motivos: [] });
  const [lista, setLista] = useState<any[] | null>(null);
  const [filtro, setFiltro] = useState<'dentro' | 'todas'>('dentro');
  const [buscar, setBuscar] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [detalle, setDetalle] = useState<any | null>(null);
  const [salidaQr, setSalidaQr] = useState(false);          // escáner de etiqueta para dar salida
  const [porSalir, setPorSalir] = useState<any | null>(null); // visita encontrada por el QR, pendiente de confirmar
  const [avisoSalida, setAvisoSalida] = useState('');
  const [avisoImpresion, setAvisoImpresion] = useState<{ ok: boolean; texto: string } | null>(null);
  // El administrador general puede ver las visitas de cualquier sede; los demás, solo las de la suya
  const nacional = yo?.rol === 'admin' && catalogos.sedes.length > 1;
  const etiquetas = puede(yo, 'etiquetas');
  // Demo: solo se consultan los últimos días
  const fechaMinima = puede(yo, 'historial') ? undefined : sumarDias(hoyISO(), -(DEMO.diasHistorial - 1));
  const [sedeLista, setSedeLista] = useState(yo?.sede_id ? String(yo.sede_id) : '');
  const nombreSede = sedeLista ? catalogos.sedes.find((s) => String(s.id) === sedeLista)?.nombre ?? yo?.sede : 'Todas las sedes';
  const cargar = () => api.get(`/visitas${consulta({ sede_id: nacional ? sedeLista : yo?.rol === 'admin' ? '' : yo?.sede_id ?? '', desde: fecha, hasta: fecha, estado: filtro === 'dentro' ? 'dentro' : '', buscar })}`).then(setLista).catch(() => setLista([]));
  useEffect(() => { api.get<Catalogos>('/catalogos').then(setCatalogos); }, []);
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t); }, [filtro, buscar, fecha, sedeLista]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Al leer el QR de una etiqueta, trae la visita para confirmar y darle salida. */
  async function salidaPorQr(id: number) {
    setSalidaQr(false); setAvisoSalida('');
    try { setPorSalir(await api.get(`/visitas/${id}`)); }
    catch (e) { setAvisoSalida((e as Error).message); }
  }

  /** Imprime (o reimprime) la etiqueta con QR de una visita. */
  async function reimprimir(v: any) {
    setAvisoImpresion(null);
    try { await imprimirEtiqueta(v, yo?.organizacion ?? ''); }
    catch (e) { setAvisoImpresion({ ok: false, texto: (e as Error).message }); }
  }

  return (
    <>
      <Encabezado titulo={`Registro de visitas${yo?.sede ? ` · ${yo.sede}` : ''}`} descripcion="Escanea la cédula, la licencia de conducir o el pasaporte para llenar los datos en segundos, o escríbelos." />
      {yo && !yo.sede_id && <div className="mb-4"><Aviso tipo="alerta">Tu usuario no tiene una sede asignada: pide al administrador que la indique para poder registrar visitas.</Aviso></div>}
      {fechaMinima && (
        <div className="mb-4"><Aviso tipo="info">
          <span className="inline-flex flex-wrap items-center gap-x-1.5"><Crown className="size-4" />En la demo puedes consultar las visitas de los últimos {DEMO.diasHistorial} días (hasta {DEMO.maxListado} por consulta).
          El plan completo incluye todo el historial, el dashboard, la exportación a Excel, usuarios y varias sedes. <Link to="/app/plan" className="font-semibold underline">Ver el plan completo</Link></span>
        </Aviso></div>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <NuevaVisita catalogos={catalogos} alRegistrar={cargar} alImprimir={reimprimir} />
        <Tarjeta titulo={<span className="inline-flex items-center gap-2"><DoorOpen className="size-4 text-marca-700" />Visitas del día<span className="font-normal text-slate-500">· {nombreSede}</span></span>} acciones={<>
          {etiquetas && (
            <Boton tam="sm" variante="secundario" onClick={() => { setSalidaQr(true); setAvisoSalida(''); }} title="Escanear la etiqueta de una visita para registrar su salida">
              <QrCode className="size-4" />Salida por QR
            </Boton>
          )}
          {nacional && (
            <Selector aria-label="Sede" value={sedeLista} onChange={(e) => setSedeLista(e.target.value)} className="w-56 py-1">
              <option value="">Todas las sedes</option>{catalogos.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </Selector>
          )}
          <Entrada type="date" aria-label="Fecha" value={fecha} min={fechaMinima} max={hoyISO()} onChange={(e) => setFecha(e.target.value && (!fechaMinima || e.target.value >= fechaMinima) ? e.target.value : hoyISO())} className="w-40 py-1" />
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm" role="group" aria-label="Estado">
            {([['dentro', 'Adentro'], ['todas', 'Todas']] as const).map(([k, t]) => (
              <button key={k} onClick={() => setFiltro(k)} aria-pressed={filtro === k}
                className={cn('rounded-md px-3 py-1', filtro === k ? 'bg-white font-medium text-marca-800 shadow-sm' : 'text-slate-500')}>{t}</button>
            ))}
          </div>
        </>}>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Entrada className="pl-9" placeholder="Buscar por nombre, documento, institución o persona visitada" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          </div>
          {avisoSalida && <div className="mb-3"><Aviso tipo="error">{avisoSalida}</Aviso></div>}
          {avisoImpresion && <div className="mb-3"><Aviso tipo={avisoImpresion.ok ? 'exito' : 'error'}>{avisoImpresion.texto}</Aviso></div>}
          {!lista ? <Cargando /> : !lista.length ? (
            <p className="py-10 text-center text-sm text-slate-500">{filtro === 'dentro' ? 'No hay visitantes adentro.' : 'No hay visitas en esta fecha.'}</p>
          ) : (
            <>
              <p className="mb-1 text-xs text-slate-500">{lista.length} visita{lista.length === 1 ? '' : 's'}</p>
              <ul className="divide-y divide-slate-100">
                {lista.map((v) => (
                  <li key={v.id} className="flex gap-3 py-3">
                    <button onClick={() => setDetalle(v)} className="shrink-0" aria-label={`Ver detalle de ${v.nombres}`}>
                      <FotoVisita id={v.tiene_foto ? v.id : null} className="size-12 rounded-lg" />
                    </button>
                    <button onClick={() => setDetalle(v)} className="min-w-0 flex-1 text-left text-sm">
                      <p className="font-medium text-slate-900">{v.nombres} {v.apellidos ?? ''} <span className="font-normal text-slate-500">· {v.numero_documento}</span></p>
                      <p className="truncate text-slate-600">{v.area}{v.persona_visitada ? ` · ${v.persona_visitada}` : ''}</p>
                      <p className="truncate text-xs text-slate-500">{v.motivo}{v.procedencia ? ` · ${v.procedencia}` : ''}</p>
                      {catalogos.sedes.length > 1 && <p className="flex items-center gap-1 truncate text-xs font-medium text-marca-700"><MapPin className="size-3 shrink-0" />{v.sede}</p>}
                      <p className="text-xs text-slate-400">Entrada {hora12(v.entrada)}{v.salida ? ` · Salida ${hora12(v.salida)}${v.salida_automatica ? '' : ` (${duracion(v.minutos)})`}` : ''}</p>
                    </button>
                    <div className="flex items-center gap-1.5 self-center">
                      {etiquetas && !v.salida && (
                        <Boton tam="sm" variante="secundario" title="Imprimir etiqueta" aria-label="Imprimir etiqueta" onClick={() => reimprimir(v)}>
                          <Printer className="size-3.5" />
                        </Boton>
                      )}
                      {v.salida ? (v.salida_automatica ? <Insignia color="ambar">Salida automática</Insignia> : <Insignia>Salió</Insignia>) : (
                        <Boton tam="sm" variante="secundario" onClick={async () => { await api.post(`/visitas/${v.id}/salida`); cargar(); }}>
                          <LogOut className="size-3.5" />Salida
                        </Boton>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Tarjeta>
      </div>
      {detalle && <DetalleVisita visita={detalle} alCerrar={() => setDetalle(null)} />}
      {salidaQr && <EscanerDocumento alLeer={() => {}} alSalida={salidaPorQr} titulo="Escanear etiqueta para dar salida" alCerrar={() => setSalidaQr(false)} />}
      {porSalir && <ConfirmarSalida visita={porSalir} alCerrar={() => setPorSalir(null)} alHecho={() => { setPorSalir(null); cargar(); }} alAviso={(m) => { setPorSalir(null); setAvisoSalida(m); }} />}
    </>
  );
}

/** Confirma y registra la salida de la visita leída por su etiqueta QR. */
function ConfirmarSalida({ visita: v, alCerrar, alHecho, alAviso }: { visita: any; alCerrar: () => void; alHecho: () => void; alAviso: (m: string) => void }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const yaSalio = !!v.salida;
  async function marcar() {
    setEnviando(true); setError('');
    try {
      await api.post(`/visitas/${v.id}/salida`);
      alAviso(`Salida registrada: ${v.nombres} ${v.apellidos ?? ''} a las ${hora12(new Date().toTimeString().slice(0, 5))}.`);
      alHecho();
    } catch (e) { setError((e as Error).message); setEnviando(false); }
  }
  return (
    <Modal abierto titulo="Registrar salida" alCerrar={alCerrar}>
      <div className="space-y-4">
        <div className="flex gap-3">
          <FotoVisita id={v.tiene_foto ? v.id : null} className="size-16 shrink-0 rounded-lg" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-slate-900">{v.nombres} {v.apellidos ?? ''}</p>
            <p className="text-slate-600">{TIPO_DOC[v.tipo_documento]} {v.numero_documento}</p>
            <p className="truncate text-slate-600">{v.area}{v.sede ? ` · ${v.sede}` : ''}</p>
            <p className="text-xs text-slate-500">Entrada {fechaHora(v.entrada)}</p>
          </div>
        </div>
        {yaSalio ? (
          <Aviso tipo="info">Esta visita ya tiene salida registrada ({v.salida_automatica ? 'automática' : fechaHora(v.salida)}).</Aviso>
        ) : <p className="text-sm text-slate-600">¿Registrar la salida de esta visita ahora?</p>}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={alCerrar} disabled={enviando}>{yaSalio ? 'Cerrar' : 'Cancelar'}</Boton>
          {!yaSalio && <Boton cargando={enviando} onClick={marcar}><LogOut className="size-4" />Marcar salida</Boton>}
        </div>
      </div>
    </Modal>
  );
}

/** Foto del visitante (se descarga con la sesión; no es pública). */
export function FotoVisita({ id, className }: { id: number | null; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) { setUrl(null); return; }
    let u: string | null = null;
    fetch(`/api/visitas/${id}/foto`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {});
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [id]);
  return url ? <img src={url} alt="" className={cn('object-cover', className)} />
    : <div className={cn('grid place-items-center bg-slate-100 text-slate-400', className)}><UserRound className="size-1/2" /></div>;
}

export function DetalleVisita({ visita: v, alCerrar }: { visita: any; alCerrar: () => void }) {
  const filas: [string, string | null | undefined][] = [
    ['Documento', `${TIPO_DOC[v.tipo_documento]} ${v.numero_documento}`], ['Sexo', v.sexo === 'M' ? 'Masculino' : v.sexo === 'F' ? 'Femenino' : null],
    ['Nacionalidad', v.nacionalidad], ['Fecha de nacimiento', v.fecha_nacimiento ? fechaCorta(v.fecha_nacimiento) : null],
    ['Empresa o institución', v.procedencia], ['Sede', v.sede], ['Área', v.area], ['Persona visitada', v.persona_visitada], ['Motivo', v.motivo], ['Detalle', v.detalle],
    ['Entrada', fechaHora(v.entrada)],
    ['Salida', v.salida ? `${fechaHora(v.salida)} · ${v.salida_automatica ? 'automática' : duracion(v.minutos)}` : 'Aún adentro'],
    ['Registrado por', v.registrado_por], ['Salida marcada por', v.salida_por], ['Observación de salida', v.observacion_salida],
  ];
  return (
    <Modal abierto titulo={`${v.nombres} ${v.apellidos ?? ''}`} alCerrar={alCerrar} ancho="lg">
      <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
        <FotoVisita id={v.tiene_foto ? v.id : null} className="aspect-square w-40 rounded-xl" />
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          {filas.filter(([, x]) => x).map(([k, x]) => (
            <div key={k}><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</dt><dd className="text-slate-900">{x}</dd></div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}

/** Visitante ya registrado, encontrado por su documento. */
interface Conocido {
  id: number; tipo_documento: string; numero_documento: string; nombres: string; apellidos: string | null; sexo: string | null;
  nacionalidad: string | null; fecha_nacimiento: string | null; visitas_previas: number;
  ultima: { procedencia: string | null; area_id: number | null; area: string | null; motivo_id: number | null; motivo: string | null;
    persona_visitada: string | null; entrada: string; foto_id: number | null } | null;
  abierta: { id: number; entrada: string } | null;
}

/** Normaliza la cédula como la guarda el servidor ('08-0123-04567' → '8-123-4567'), para no repetir búsquedas. */
const claveDoc = (n: string) => n.trim().toUpperCase().split(/[\s-]+/).map((p) => (/^\d+$/.test(p) ? String(Number(p)) : p)).join('-');
const pareceDocumento = (n: string) => /^[0-9A-Z]{1,4}-\d{1,4}-\d{1,6}$/i.test(n.trim()) || /^[A-Z0-9]{6,12}$/i.test(n.trim());

function NuevaVisita({ catalogos, alRegistrar, alImprimir }: { catalogos: Catalogos; alRegistrar: () => void; alImprimir: (v: any) => void }) {
  const { yo, recargar } = useSesion();
  const etiquetas = puede(yo, 'etiquetas');
  // Imprimir la etiqueta al registrar (plan completo); se recuerda en este equipo
  const [autoEtiqueta, setAutoEtiqueta] = useState(() => localStorage.getItem('vqr.etiqueta') === 'si');
  useEffect(() => { localStorage.setItem('vqr.etiqueta', autoEtiqueta ? 'si' : 'no'); }, [autoEtiqueta]);
  const bloqueo = yo?.demo_vencida ? 'Tu prueba gratuita terminó.' : yo?.visitas_restantes === 0 ? `Usaste las ${DEMO.maxVisitas} visitas de la demo.` : '';
  const [d, setD] = useState(VACIO);
  const [foto, setFoto] = useState<string | null>(null);
  const [doc, setDoc] = useState<DatosDocumento | null>(null);
  const [conocido, setConocido] = useState<Conocido | null>(null);
  const [buscando, setBuscando] = useState(false);
  const buscado = useRef('');
  const lineaMrz = useRef('');
  const numeroRef = useRef<HTMLInputElement>(null);
  const [escanear, setEscanear] = useState(false);
  const [tomarFoto, setTomarFoto] = useState(false);
  const [msg, setMsg] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));
  const enfocarArea = () => setTimeout(() => document.getElementById('campo-area')?.focus(), 0);

  // Búsqueda automática: al terminar de escribir una cédula o pasaporte completo se traen los datos del visitante
  useEffect(() => {
    const n = d.numero_documento;
    if (lineaMrz.current || n.includes('<') || !pareceDocumento(n) || claveDoc(n) === buscado.current) return;
    const t = setTimeout(() => buscarVisitante(n), 700);
    return () => clearTimeout(t);
  }, [d.numero_documento]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Completa el formulario con lo leído; si el documento ya está registrado, trae sus datos. */
  async function aplicar(leido: DatosDocumento) {
    setEscanear(false); setMsg(null);
    setDoc(leido.tipo === 'otro' ? null : leido);
    setD((x) => ({
      ...x, tipo_documento: leido.tipo, numero_documento: leido.numero || x.numero_documento,
      nombres: leido.nombres || x.nombres, apellidos: leido.apellidos || x.apellidos, sexo: leido.sexo || x.sexo,
      nacionalidad: leido.nacionalidad || x.nacionalidad, fecha_nacimiento: leido.nacimiento || x.fecha_nacimiento,
    }));
    const encontrado = await buscarVisitante(leido.numero, leido.cedula, !!leido.revisar_nombres);
    if (!encontrado) enfocarArea();
  }

  /** Busca al visitante por su documento (o por la cédula que trae el pasaporte) y completa sus datos. */
  async function buscarVisitante(numero: string, otro?: string, reemplazarNombres = false): Promise<boolean> {
    if (numero.trim().length < 4) return false;
    buscado.current = claveDoc(numero);
    setBuscando(true);
    const p = await api.get<Conocido | null>(`/visitas/documento/${encodeURIComponent(numero.trim())}${consulta({ otro })}`).catch(() => null);
    setBuscando(false);
    if (buscado.current !== claveDoc(numero)) return false; // el número cambió mientras se buscaba
    setConocido(p);
    if (!p) return false;
    // Los datos guardados ganan sobre los escritos a medias; el nombre leído por OCR (pasaporte) se reemplaza por el ya confirmado
    setD((x) => ({
      ...x,
      tipo_documento: x.numero_documento && claveDoc(x.numero_documento) === claveDoc(p.numero_documento) ? p.tipo_documento : x.tipo_documento,
      nombres: reemplazarNombres || !x.nombres ? p.nombres : x.nombres,
      apellidos: reemplazarNombres || !x.apellidos ? p.apellidos ?? '' : x.apellidos,
      sexo: x.sexo || p.sexo || '', nacionalidad: x.nacionalidad || p.nacionalidad || '',
      fecha_nacimiento: x.fecha_nacimiento || p.fecha_nacimiento || '',
      procedencia: x.procedencia || p.ultima?.procedencia || '',
    }));
    if (!p.abierta) enfocarArea();
    return true;
  }

  /** Copia el destino de la última visita (área, motivo y persona visitada). */
  function repetirUltima() {
    const u = conocido?.ultima;
    if (!u) return;
    const activa = (lista: Catalogo[], id: number | null) => (id && lista.some((x) => x.id === id) ? String(id) : '');
    setD((x) => ({ ...x, area_id: activa(catalogos.areas, u.area_id), motivo_id: activa(catalogos.motivos, u.motivo_id), persona_visitada: u.persona_visitada ?? '' }));
  }

  async function marcarSalidaAbierta() {
    if (!conocido?.abierta) return;
    try {
      await api.post(`/visitas/${conocido.abierta.id}/salida`);
      setConocido({ ...conocido, abierta: null });
      alRegistrar();
      enfocarArea();
    } catch (err) { setMsg({ tipo: 'error', texto: (err as Error).message }); }
  }

  const resumenDoc = (x: DatosDocumento | null) => x && JSON.stringify({ tipo: x.tipo, numero: x.numero, cedula: x.cedula, nacionalidad: x.nacionalidad, vence: x.vence });
  const vencido = !!doc?.vence && doc.vence < hoyISO();

  function limpiar() {
    setD(VACIO); setFoto(null); setDoc(null); setConocido(null); lineaMrz.current = ''; buscado.current = '';
    setTimeout(() => numeroRef.current?.focus(), 0);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setMsg(null);
    try {
      const r = await api.post<{ id: number; nuevo: boolean; entrada: string; visitas_restantes: number | null }>('/visitas', { ...d, visitante_id: conocido?.id ?? null, foto, datos_documento: resumenDoc(doc) });
      const base = `Visita de ${d.nombres} ${d.apellidos} registrada a las ${hora12(r.entrada)}${r.nuevo ? ' (visitante nuevo).' : '.'}`;
      const quedan = r.visitas_restantes != null && r.visitas_restantes <= 10 ? ` Te quedan ${r.visitas_restantes} visitas en la demo.` : '';
      setMsg({ tipo: 'exito', texto: base + quedan });
      if (etiquetas && autoEtiqueta) {
        alImprimir({ id: r.id, nombres: d.nombres, apellidos: d.apellidos, numero_documento: d.numero_documento, entrada: r.entrada, sede: yo?.sede,
          area: catalogos.areas.find((a) => String(a.id) === d.area_id)?.nombre, persona_visitada: d.persona_visitada });
      }
      limpiar();
      alRegistrar();
      if (r.visitas_restantes != null) recargar();
    } catch (err) { setMsg({ tipo: 'error', texto: (err as Error).message }); }
    finally { setEnviando(false); }
  }

  const u = conocido?.ultima;
  return (
    <Tarjeta titulo={<span className="inline-flex items-center gap-2"><UserPlus className="size-4 text-marca-700" />Nueva visita</span>}
      acciones={<Boton tam="sm" onClick={() => setEscanear(true)}><QrCode className="size-4" />Escanear cédula, licencia o pasaporte</Boton>}>
      <form onSubmit={enviar} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
          <Campo etiqueta="Documento" requerido>
            <Selector value={d.tipo_documento} onChange={set('tipo_documento')}>
              <option value="cedula">Cédula</option><option value="pasaporte">Pasaporte</option><option value="otro">Otro</option>
            </Selector>
          </Campo>
          <Campo etiqueta="Número" requerido ayuda="Al escribirlo completo se buscan los datos del visitante. También acepta lector USB (Enter).">
            <div className="relative">
              <Entrada ref={numeroRef} required autoFocus value={d.numero_documento} placeholder="8-123-4567"
                onChange={(e) => {
                  const v = e.target.value;
                  // Si cambia el documento deja de ser el visitante encontrado: se quitan sus datos para no mezclarlos con otra persona
                  if (conocido && claveDoc(v) !== claveDoc(conocido.numero_documento)) {
                    setConocido(null); buscado.current = '';
                    setD((x) => (doc ? { ...x, numero_documento: v } : { ...VACIO, tipo_documento: x.tipo_documento, numero_documento: v,
                      area_id: x.area_id, motivo_id: x.motivo_id, persona_visitada: x.persona_visitada, detalle: x.detalle }));
                  } else setD((x) => ({ ...x, numero_documento: v }));
                }}
                onBlur={() => { if (!lineaMrz.current && claveDoc(d.numero_documento) !== buscado.current) buscarVisitante(d.numero_documento); }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  if (d.numero_documento.length <= 8) { buscarVisitante(d.numero_documento); return; }
                  // Lector de pasaportes: escribe la 1.ª línea de la MRZ, Enter, y luego la 2.ª
                  if (!lineaMrz.current && /^P[<A-Z][A-Z]{3}/.test(d.numero_documento) && d.numero_documento.length >= 40) {
                    lineaMrz.current = d.numero_documento; setD({ ...d, numero_documento: '' }); return;
                  }
                  const texto = lineaMrz.current ? `${lineaMrz.current}\n${d.numero_documento}` : d.numero_documento;
                  lineaMrz.current = '';
                  aplicar(interpretarDocumento(texto));
                }} />
              {buscando && <Loader2 className="absolute right-3 top-2.5 size-4 animate-spin text-slate-400" aria-label="Buscando" />}
            </div>
          </Campo>
        </div>

        {doc && (
          <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-sm', vencido ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900')}>
            <IdCard className="size-4" />
            <span className="font-medium">{doc.tipo === 'pasaporte' ? `Pasaporte ${doc.numero}` : `Cédula ${doc.numero}`}</span>
            {doc.cedula && <span>· cédula {doc.cedula}</span>}
            {doc.nacionalidad && <span>· {doc.nacionalidad}</span>}
            {doc.vence && <span>· {vencido ? <b className="inline-flex items-center gap-1"><AlertTriangle className="size-3.5" />vencido el {fechaCorta(doc.vence)}</b> : `vigente hasta ${fechaCorta(doc.vence)}`}</span>}
            {doc.revisar_nombres && !conocido && <span className="w-full text-xs text-slate-600">Confirma los nombres: en el pasaporte se leen de una foto y pueden tener errores.</span>}
          </div>
        )}
        {conocido && (
          <div className={cn('flex gap-3 rounded-lg p-3 text-sm', conocido.abierta ? 'bg-amber-50 text-amber-900' : 'bg-sky-50 text-sky-900')}>
            <FotoVisita id={u?.foto_id ?? null} className="size-14 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-1.5 font-medium">
                {conocido.abierta ? <AlertTriangle className="size-4 shrink-0" /> : <History className="size-4 shrink-0" />}
                Visitante registrado · {TIPO_DOC[conocido.tipo_documento]} {conocido.numero_documento} · {conocido.visitas_previas} visita{conocido.visitas_previas === 1 ? '' : 's'}
              </p>
              {conocido.abierta ? (
                <p>Tiene una visita de hoy sin salida (entrada {hora12(conocido.abierta.entrada)}). Marca su salida para registrar la nueva.</p>
              ) : u && (
                <p className="text-sky-800">Última: {fechaCorta(u.entrada.slice(0, 10))} · {u.area ?? 'sin área'}{u.motivo ? ` · ${u.motivo}` : ''}{u.persona_visitada ? ` · ${u.persona_visitada}` : ''}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {conocido.abierta
                  ? <Boton type="button" tam="sm" onClick={marcarSalidaAbierta}><LogOut className="size-3.5" />Marcar salida</Boton>
                  : u?.area_id && <Boton type="button" tam="sm" variante="secundario" onClick={repetirUltima}><Repeat className="size-3.5" />Repetir última visita</Boton>}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Nombres" requerido><Entrada required value={d.nombres} onChange={set('nombres')} /></Campo>
          <Campo etiqueta="Apellidos"><Entrada value={d.apellidos} onChange={set('apellidos')} /></Campo>
        </div>
        <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
          <Campo etiqueta="Sexo">
            <Selector value={d.sexo} onChange={set('sexo')}><option value="">—</option><option value="F">Femenino</option><option value="M">Masculino</option></Selector>
          </Campo>
          <Campo etiqueta="Empresa o institución que representa"><Entrada value={d.procedencia} onChange={set('procedencia')} placeholder="Particular, si no representa a ninguna" /></Campo>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Área a la que se dirige" requerido>
            <Selector id="campo-area" required value={d.area_id} onChange={set('area_id')}>
              <option value="">Selecciona…</option>
              {catalogos.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}{a.piso ? ` (${a.piso})` : ''}</option>)}
            </Selector>
          </Campo>
          <Campo etiqueta="Motivo de la visita" requerido>
            <Selector required value={d.motivo_id} onChange={set('motivo_id')}>
              <option value="">Selecciona…</option>
              {catalogos.motivos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </Selector>
          </Campo>
          <div className="sm:col-span-2"><Campo etiqueta="Persona a quien visita"><Entrada value={d.persona_visitada} onChange={set('persona_visitada')} /></Campo></div>
        </div>
        <Campo etiqueta="Detalle u observaciones"><AreaTexto rows={2} value={d.detalle} onChange={set('detalle')} /></Campo>

        <div className="flex flex-wrap items-center gap-3">
          {foto ? (
            <div className="relative">
              <img src={foto} alt="Foto del visitante" className="size-20 rounded-lg object-cover" />
              <button type="button" onClick={() => setFoto(null)} className="absolute -right-2 -top-2 rounded-full bg-white p-0.5 shadow" aria-label="Quitar foto"><X className="size-4" /></button>
            </div>
          ) : <Boton type="button" variante="secundario" onClick={() => setTomarFoto(true)}><Camera className="size-4" />{u?.foto_id ? 'Tomar foto nueva (opcional)' : 'Tomar foto (opcional)'}</Boton>}
        </div>

        {etiquetas && <Casilla etiqueta="Imprimir la etiqueta con QR al registrar" checked={autoEtiqueta} onChange={setAutoEtiqueta} />}
        {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        {bloqueo && (
          <Aviso tipo="alerta">
            <b>{bloqueo}</b> Para seguir registrando visitas, {yo?.rol === 'admin' ? 'activa' : 'pide al administrador que active'} el plan completo.{' '}
            <Link to="/app/plan" className="font-semibold underline">Ver el plan completo</Link>
          </Aviso>
        )}
        <div className="flex flex-wrap gap-2">
          <Boton tam="lg" cargando={enviando} disabled={!!conocido?.abierta || !!bloqueo}>Registrar visita</Boton>
          <Boton type="button" tam="lg" variante="secundario" onClick={() => { limpiar(); setMsg(null); }}>Limpiar</Boton>
        </div>
      </form>
      {escanear && <EscanerDocumento alLeer={aplicar} alCerrar={() => setEscanear(false)} />}
      {tomarFoto && <FotoCaptura titulo="Foto del visitante" alCerrar={(f) => { setTomarFoto(false); if (f) setFoto(f); }} />}
    </Tarjeta>
  );
}
