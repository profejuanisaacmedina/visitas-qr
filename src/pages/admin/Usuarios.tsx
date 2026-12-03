import { KeyRound, Lock, Pencil, ShieldCheck, UserPlus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, Cargando, Casilla, ClaveTemporal, cn, Encabezado, Entrada, Insignia, Modal, Selector, Tabla, Tarjeta, Td } from '../../components/ui'
import { api } from '../../lib/api'
import { fechaHora, numero } from '../../lib/formato'
import { NOMBRE_ROL, useSesion, type Rol } from '../../lib/sesion'
import type { Catalogo, Catalogos } from '../Registro'

interface U { id: number; usuario: string; nombre: string; correo: string | null; rol: Rol; activo: number; debe_cambiar: number; ultimo_acceso: string | null; bloqueado: number; visitas: number; sede_id: number | null; sede: string | null }

export default function Usuarios() {
  const { yo } = useSesion()
  const general = yo?.rol === 'admin'
  const [lista, setLista] = useState<U[] | null>(null)
  const [editar, setEditar] = useState<U | 'nuevo' | null>(null)
  const [clave, setClave] = useState<{ usuario: string; clave: string } | null>(null)
  const [sedes, setSedes] = useState<Catalogo[]>([])
  const [sede, setSede] = useState('')
  const [error, setError] = useState('')
  const cargar = () => api.get<U[]>('/usuarios').then(setLista).catch((e) => { setError(e.message); setLista([]) })
  useEffect(() => { cargar(); api.get<Catalogos>('/catalogos').then((c) => setSedes(c.sedes)) }, [])
  const variasSedes = sedes.length > 1
  const visibles = lista?.filter((u) => !sede || String(u.sede_id) === sede)

  return (
    <>
      <Encabezado titulo={general ? 'Usuarios' : `Usuarios · ${yo?.sede ?? ''}`}
        descripcion={general ? 'Quién puede entrar al sistema, en qué sede trabaja y con qué perfil.' : 'Usuarios de tu sede y su perfil.'}
        acciones={<>
          {general && variasSedes && (
            <Selector aria-label="Sede" value={sede} onChange={(e) => setSede(e.target.value)} className="w-64">
              <option value="">Todas las sedes</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </Selector>
          )}
          <Boton onClick={() => setEditar('nuevo')}><UserPlus className="size-4" />Nuevo usuario</Boton>
        </>} />
      {error && <div className="mb-4"><Aviso>{error}</Aviso></div>}
      {clave && <div className="mb-4"><ClaveTemporal {...clave} /></div>}
      <div className={cn('mb-4 grid gap-3', general ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
        {general && <Aviso tipo="info"><b>{NOMBRE_ROL.admin}:</b> todo en todas las sedes: dashboard, usuarios, sedes, áreas y motivos, y el plan de la cuenta.</Aviso>}
        <Aviso tipo="info"><b>{NOMBRE_ROL.admin_regional}:</b> dashboard, exportación y usuarios solo de su sede; también registra visitas.</Aviso>
        <Aviso tipo="info"><b>{NOMBRE_ROL.recepcion}:</b> registra visitas y marca salidas en su sede (recepción, seguridad).</Aviso>
      </div>
      <Tarjeta sinRelleno>
        {!visibles ? <Cargando /> : (
          <Tabla columnas={['Usuario', 'Nombre', ...(variasSedes ? ['Sede'] : []), 'Perfil', 'Estado', 'Visitas registradas', 'Último acceso', '']} vacio={!visibles.length}>
            {visibles.map((u) => (
              <tr key={u.id} className={cn('hover:bg-slate-50', !u.activo && 'opacity-60')}>
                <Td className="font-mono text-slate-900">{u.usuario}</Td>
                <Td><span className="font-medium text-slate-900">{u.nombre}</span>{u.correo && u.correo !== u.usuario && <span className="block text-xs text-slate-500">{u.correo}</span>}</Td>
                {variasSedes && <Td className="whitespace-normal">{u.sede ?? <Insignia color="ambar">Sin sede</Insignia>}</Td>}
                <Td><Insignia color={u.rol === 'admin' ? 'rojo' : u.rol === 'admin_regional' ? 'ambar' : 'gris'}>{u.rol !== 'recepcion' && <ShieldCheck className="size-3" />}{NOMBRE_ROL[u.rol]}</Insignia></Td>
                <Td>
                  {!u.activo ? <Insignia>Inactivo</Insignia> : u.bloqueado ? <Insignia color="ambar"><Lock className="size-3" />Bloqueado</Insignia>
                    : u.debe_cambiar ? <Insignia color="ambar">Clave temporal</Insignia> : <Insignia color="verde">Activo</Insignia>}
                </Td>
                <Td className="tabular-nums">{numero(u.visitas)}</Td>
                <Td className="text-slate-500">{u.ultimo_acceso ? fechaHora(u.ultimo_acceso) : 'Nunca'}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <Boton tam="sm" variante="fantasma" title="Nueva contraseña temporal" onClick={async () => {
                      if (!confirm(`¿Generar una nueva contraseña temporal para ${u.usuario}? La actual dejará de funcionar.`)) return
                      try { setClave(await api.post(`/usuarios/${u.id}/restablecer`)); cargar() } catch (e) { setError((e as Error).message) }
                    }}><KeyRound className="size-4" /></Boton>
                    <Boton tam="sm" variante="fantasma" title="Editar" onClick={() => setEditar(u)}><Pencil className="size-4" /></Boton>
                  </div>
                </Td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {editar && <FormUsuario sedes={sedes} general={general} sedePropia={yo?.sede_id ?? null} u={editar === 'nuevo' ? null : editar} esYo={editar !== 'nuevo' && editar.id === yo?.id}
        alCerrar={(r) => { setEditar(null); if (r) { if (r.clave) setClave({ usuario: r.usuario, clave: r.clave }); cargar() } }} />}
    </>
  )
}

function FormUsuario({ u, sedes, general, sedePropia, esYo, alCerrar }:
  { u: U | null; sedes: Catalogo[]; general: boolean; sedePropia: number | null; esYo: boolean; alCerrar: (r?: { usuario: string; clave: string | null }) => void }) {
  const unaSede = sedes.length === 1 ? String(sedes[0].id) : ''
  const [d, setD] = useState({
    usuario: u?.usuario ?? '', nombre: u?.nombre ?? '', correo: u?.correo ?? '', rol: u?.rol ?? 'recepcion',
    sede_id: u?.sede_id ? String(u.sede_id) : !general && sedePropia ? String(sedePropia) : unaSede, activo: u ? !!u.activo : true,
  })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true); setError('')
    try {
      if (u) { await api.put(`/usuarios/${u.id}`, d); alCerrar({ usuario: u.usuario, clave: null }) }
      else alCerrar(await api.post('/usuarios', d))
    } catch (err) { setError((err as Error).message) }
    finally { setEnviando(false) }
  }

  return (
    <Modal abierto titulo={u ? `Editar ${u.usuario}` : 'Nuevo usuario'} alCerrar={() => alCerrar()}>
      <form onSubmit={enviar} className="space-y-4">
        <Campo etiqueta="Usuario" requerido ayuda="Con lo que entrará al sistema: su correo, o un nombre como recepcion.norte. Es único en Visitas-QR.">
          <Entrada required disabled={!!u} value={d.usuario} onChange={set('usuario')} autoCapitalize="none" spellCheck={false} />
        </Campo>
        <Campo etiqueta="Nombre completo" requerido><Entrada required value={d.nombre} onChange={set('nombre')} /></Campo>
        <Campo etiqueta="Correo"><Entrada type="email" value={d.correo} onChange={set('correo')} /></Campo>
        {sedes.length > 1 && (
          <Campo etiqueta="Sede donde trabaja" requerido ayuda={general ? 'Las visitas que registre quedan en esta sede.' : 'Los usuarios que crees quedan en tu sede.'}>
            <Selector required value={d.sede_id} onChange={set('sede_id')} disabled={!general}>
              <option value="">Selecciona…</option>
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}{s.tipo === 'principal' ? ' (principal)' : ''}</option>)}
            </Selector>
          </Campo>
        )}
        <Campo etiqueta="Perfil" requerido>
          <Selector value={d.rol} onChange={set('rol')} disabled={esYo}>
            <option value="recepcion">{NOMBRE_ROL.recepcion}</option>
            <option value="admin_regional">{NOMBRE_ROL.admin_regional}</option>
            {(general || d.rol === 'admin') && <option value="admin">{NOMBRE_ROL.admin}</option>}
          </Selector>
        </Campo>
        {u && !esYo && <Casilla etiqueta="Activo (puede entrar al sistema)" checked={d.activo} onChange={(v) => setD({ ...d, activo: v })} />}
        {!u && <Aviso tipo="info">Al guardar se mostrará una contraseña temporal. La persona deberá cambiarla al entrar.</Aviso>}
        {error && <Aviso>{error}</Aviso>}
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={() => alCerrar()}>Cancelar</Boton>
          <Boton cargando={enviando}>Guardar</Boton>
        </div>
      </form>
    </Modal>
  )
}
