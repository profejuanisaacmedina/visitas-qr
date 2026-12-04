import {
  ArrowRight, BadgeCheck, BarChart3, Building2, Camera, Check, ChevronDown, Clock, Download, FileLock2, IdCard, KeyRound, LogOut, Menu,
  MoonStar, Network, Printer, QrCode, Server, Repeat, ScanLine, ShieldCheck, Sparkles, Timer, UserCheck, Users, X, type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { COMPARATIVA, DEMO } from '../../shared/planes'
import { Marca, PorMyTics } from '../components/Marca'
import { cn } from '../components/ui'
import { useSesion } from '../lib/sesion'
import { ValorPlan } from '../components/ValorPlan'
import Contacto from './Contacto'
import { CONTACTO, contactarPor, PREGUNTAS } from './datos'

const ENLACES = [['funciones', 'Funciones'], ['instalacion-local', 'Instalación local'], ['como-funciona', 'Cómo funciona'], ['planes', 'Planes'], ['preguntas', 'Preguntas'], ['contacto', 'Contacto']] as const

const FUNCIONES: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: ScanLine, titulo: 'Escanea y listo', texto: 'Lee el QR de la cédula panameña, el código de la licencia de conducir y la zona MRZ del pasaporte con la cámara. Sin escribir.' },
  { icono: Repeat, titulo: 'Visitantes frecuentes', texto: 'Si la persona ya vino, sus datos, su foto y su última visita aparecen solos. Repite el destino con un clic.' },
  { icono: Camera, titulo: 'Foto del visitante', texto: 'Toma la foto con la cámara del equipo. Queda guardada de forma privada y solo la ve tu organización.' },
  { icono: QrCode, titulo: 'Cámara o lector USB', texto: 'Usa la cámara de la laptop, la tableta o el celular, o un lector de códigos USB en la recepción. También puedes escribir los datos a mano.' },
  { icono: UserCheck, titulo: '¿Quién está adentro?', texto: 'Mira en tiempo real quién sigue en tus instalaciones, desde cuándo y a quién visita. Ideal ante una emergencia.' },
  { icono: BarChart3, titulo: 'Dashboard en vivo', texto: 'Visitas por día, hora, área y motivo, tiempo de permanencia y visitantes frecuentes, con filtros y pantalla completa.' },
  { icono: Building2, titulo: 'Varias sedes', texto: 'Sede principal y sucursales con sus propias áreas y usuarios. Cada quien ve solo lo que le corresponde.' },
  { icono: Download, titulo: 'Exporta a Excel', texto: 'Descarga las visitas filtradas con todos sus datos para tus reportes, auditorías o el comité de seguridad.' },
  { icono: MoonStar, titulo: 'Salida automática', texto: 'Al final del día, el sistema cierra las visitas que olvidaron marcar, para que tus datos siempre cuadren.' },
]

const INTEGRACIONES: { icono: LucideIcon; titulo: string; texto: string; puntos: string[]; maqueta: ReactNode }[] = [
  {
    icono: KeyRound,
    titulo: 'Directorio Activo',
    texto: 'Tu personal de recepción y administración entra con su usuario y contraseña de Windows. Sin cuentas nuevas ni contraseñas que recordar.',
    puntos: [
      'Inicio de sesión con la cuenta del dominio de tu empresa',
      'Si deshabilitas a alguien en el Directorio Activo, pierde el acceso',
      'Conexión cifrada (LDAPS) con tu controlador de dominio',
      'Lo configuramos junto con tu equipo de TI',
    ],
    maqueta: <MaquetaDirectorio />,
  },
  {
    icono: Printer,
    titulo: 'Impresión de etiquetas',
    texto: 'Al registrar la visita, la etiqueta sale sola en la impresora más cercana a la recepción, con el nombre, el documento, el área y un código QR. Al salir, se escanea el QR y la salida queda registrada.',
    puntos: [
      'Impresión automática en tu Impresora de Etiquetas conectada a la red',
      'Una impresora por puesto o por sede, con prueba de impresión',
      'Salida por QR en un segundo, sin buscar al visitante',
      'Etiqueta de 100 mm con el nombre de tu organización',
    ],
    maqueta: <MaquetaEtiqueta />,
  },
]

const PASOS = [
  { n: '1', titulo: 'Crea tu cuenta', texto: 'En un minuto, con tu correo. Ya trae áreas y motivos de visita para empezar de inmediato.' },
  { n: '2', titulo: 'Escanea el documento', texto: 'La recepción apunta la cámara a la cédula, la licencia o el pasaporte. Los datos se llenan solos.' },
  { n: '3', titulo: 'Controla y analiza', texto: 'Marca la salida, mira quién sigue adentro y consulta el dashboard desde cualquier lugar.' },
]

const PARA_QUIEN = ['Empresas y oficinas', 'Instituciones públicas', 'Edificios y PH', 'Clínicas y hospitales', 'Colegios y universidades', 'Bancos y financieras', 'Coworkings', 'Plantas y bodegas']

export default function Landing() {
  const { yo } = useSesion()
  const [menu, setMenu] = useState(false)
  const [sombra, setSombra] = useState(false)
  useEffect(() => {
    const f = () => setSombra(window.scrollY > 10)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])

  const botonesCuenta = yo ? (
    <Link to="/app" className="degradado inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-md hover:brightness-110">Ir a mi cuenta <ArrowRight className="size-4" /></Link>
  ) : (
    <>
      <Link to="/entrar" className="rounded-lg px-3 py-2 text-sm font-medium text-marca-100 hover:text-white">Entrar</Link>
      <Link to="/registrarse" className="degradado rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-md shadow-marca-900/40 hover:brightness-110">Prueba gratis</Link>
    </>
  )

  return (
    <div className="bg-white">
      {/* ---------------------------------------------------------------- Barra de navegación */}
      <header className={cn('fixed inset-x-0 top-0 z-40 transition', sombra ? 'bg-noche/90 shadow-lg shadow-black/20 backdrop-blur' : 'bg-transparent')}>
        <div className="mx-auto flex h-[72px] max-w-6xl items-center gap-6 px-5">
          <a href="#inicio" aria-label="Visitas-QR, inicio"><Marca claro /></a>
          <nav className="ml-auto hidden items-center gap-6 text-sm text-marca-100 lg:flex" aria-label="Secciones">
            {ENLACES.map(([id, t]) => <a key={id} href={`#${id}`} className="hover:text-white">{t}</a>)}
          </nav>
          <div className="ml-auto hidden items-center gap-2 lg:ml-0 lg:flex">{botonesCuenta}</div>
          <button className="ml-auto rounded-lg p-2 text-white lg:hidden" onClick={() => setMenu(!menu)} aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menu}>
            {menu ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
        {menu && (
          <div className="border-t border-white/10 bg-noche/95 px-5 pb-5 lg:hidden">
            <nav className="flex flex-col py-2 text-marca-100">
              {ENLACES.map(([id, t]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)} className="py-2.5 hover:text-white">{t}</a>)}
            </nav>
            <div className="flex items-center gap-2">{botonesCuenta}</div>
          </div>
        )}
      </header>

      {/* ---------------------------------------------------------------- Portada */}
      <section id="inicio" className="rejilla relative overflow-hidden bg-noche pb-24 pt-32 text-white sm:pb-32 sm:pt-40">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[40rem] rounded-full bg-cian/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -right-40 top-40 size-[36rem] rounded-full bg-violeta/25 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-cian">
              <Sparkles className="size-3.5" />Registro de visitantes en la nube · Hecho en Panamá
            </p>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Registra a cada visitante <span className="texto-degradado">en segundos</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-marca-100">
              Escanea la cédula, la licencia de conducir o el pasaporte y la visita queda registrada con foto, área y motivo.
              Sabe quién está en tus instalaciones y mide la atención con un dashboard en tiempo real.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to={yo ? '/app' : '/registrarse'} className="degradado inline-flex items-center gap-2 rounded-xl px-6 py-3.5 font-semibold shadow-lg shadow-marca-700/40 transition hover:brightness-110">
                {yo ? 'Ir a mi cuenta' : `Prueba gratis ${DEMO.dias} días`} <ArrowRight className="size-5" />
              </Link>
              <a href="#contacto" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 font-semibold hover:bg-white/10">Solicitar una demostración</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-marca-200">
              {['Sin tarjeta de crédito', 'Nada que instalar', 'Lista en un minuto'].map((t) => <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-cian" />{t}</li>)}
            </ul>
          </div>
          <MaquetaRegistro />
        </div>
      </section>

      {/* ---------------------------------------------------------------- Para quién */}
      <section className="border-b border-slate-100 bg-white py-10">
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-center text-sm font-medium text-slate-500">Para cualquier lugar que recibe visitas</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2.5">
            {PARA_QUIEN.map((t) => <li key={t} className="rounded-full bg-slate-100 px-4 py-1.5 text-sm text-slate-700">{t}</li>)}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Funciones */}
      <section id="funciones" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5">
          <Titulo kicker="Funciones" titulo="Todo lo que tu recepción necesita" texto="Del libro de visitas en papel a un registro confiable, rápido y con indicadores, en el mismo día." />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FUNCIONES.map((f) => (
              <article key={f.titulo} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-marca-200 hover:shadow-lg hover:shadow-marca-900/5">
                <span className="degradado grid size-12 place-items-center rounded-xl text-white shadow-md shadow-marca-700/20"><f.icono className="size-6" /></span>
                <h3 className="mt-5 font-display text-lg font-semibold text-slate-900">{f.titulo}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{f.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Instalación local (on-premise) */}
      <section id="instalacion-local" className="rejilla relative overflow-hidden bg-noche py-20 text-white sm:py-28">
        <div className="pointer-events-none absolute -right-40 top-10 size-[32rem] rounded-full bg-violeta/20 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 -left-40 size-[30rem] rounded-full bg-cian/15 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-cian"><Server className="size-4" />Instalación local</p>
            <h2 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">Visitas-QR en tu propia infraestructura</h2>
            <p className="mt-5 text-lg text-marca-100/90">Para instituciones que necesitan que los datos no salgan de su red. Se instala en tus servidores e incluye
              funciones avanzadas que solo están disponibles en esta modalidad.</p>
          </div>
          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            {INTEGRACIONES.map((x) => (
              <article key={x.titulo} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <span className="degradado grid size-12 shrink-0 place-items-center rounded-xl shadow-lg shadow-black/30"><x.icono className="size-6" /></span>
                  <span className="rounded-full border border-cian/40 px-3 py-0.5 text-xs font-semibold text-cian">Solo instalación local</span>
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold">{x.titulo}</h3>
                <p className="mt-3 text-marca-100/90">{x.texto}</p>
                <ul className="mt-5 space-y-2.5 text-[15px] text-marca-50">
                  {x.puntos.map((p) => <li key={p} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-cian" />{p}</li>)}
                </ul>
                <div className="mt-8 flex flex-1 items-end">{x.maqueta}</div>
              </article>
            ))}
          </div>
          <div className="mt-6 flex flex-col items-center justify-between gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:flex-row sm:px-8">
            <ul className="grid gap-x-8 gap-y-2 text-[15px] text-marca-50 sm:grid-cols-2">
              {['Todas las funciones del plan completo', 'Tus datos se quedan en tus servidores', 'Instalación y capacitación incluidas', 'Soporte directo de MyTics AI'].map((t) => (
                <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-cian" />{t}</li>
              ))}
            </ul>
            <button type="button" onClick={() => contactarPor('local')}
              className="degradado inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3 font-semibold shadow-lg shadow-black/30 hover:brightness-110">
              Solicitar propuesta <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Cómo funciona */}
      <section id="como-funciona" className="bg-slate-50 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5">
          <Titulo kicker="Cómo funciona" titulo="Empieza hoy, en tres pasos" />
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {PASOS.map((p) => (
              <li key={p.n} className="relative rounded-2xl bg-white p-7 shadow-sm ring-1 ring-slate-200">
                <span className="font-display text-5xl font-bold texto-degradado">{p.n}</span>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">{p.titulo}</h3>
                <p className="mt-2 text-slate-600">{p.texto}</p>
              </li>
            ))}
          </ol>
          <div className="mt-16 grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h3 className="font-display text-3xl font-bold tracking-tight text-slate-900">Indicadores que antes no tenías</h3>
              <p className="mt-4 text-lg text-slate-600">El dashboard muestra cuántas personas atiendes, en qué horarios hay más afluencia, a qué áreas van, por qué motivos y cuánto tiempo permanecen.</p>
              <ul className="mt-6 space-y-3 text-slate-700">
                {[[Clock, 'Horas y días de mayor afluencia'], [Timer, 'Tiempo promedio de permanencia'], [Users, 'Visitantes frecuentes y nuevos'], [LogOut, 'Personas adentro en este momento']].map(([Icono, t]) => {
                  const I = Icono as LucideIcon
                  return <li key={t as string} className="flex items-center gap-3"><I className="size-5 text-marca-600" />{t as string}</li>
                })}
              </ul>
            </div>
            <MaquetaDashboard />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Planes */}
      <section id="planes" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5">
          <Titulo kicker="Planes" titulo="Pruébalo gratis. Crece cuando lo necesites." texto="Empieza con la demo y activa el plan completo sin perder tus datos, o instálalo en tus propios servidores." />
          <div className="mx-auto mt-14 grid max-w-md gap-6 lg:max-w-none lg:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-slate-200 p-8 shadow-sm">
              <h3 className="font-display text-2xl font-bold text-slate-900">Demo gratuita</h3>
              <p className="mt-1 text-slate-500">Para conocer Visitas-QR en tu recepción.</p>
              <p className="mt-6 font-display text-4xl font-bold text-slate-900">$0 <span className="text-base font-medium text-slate-500">· {DEMO.dias} días</span></p>
              <ul className="mt-6 flex-1 space-y-2.5 text-[15px] text-slate-700">
                {['Escaneo de cédula, licencia y pasaporte', 'Foto y visitantes frecuentes', `Hasta ${DEMO.maxVisitas} visitas`, `Consulta de los últimos ${DEMO.diasHistorial} días`, '1 usuario y 1 sede'].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-emerald-600" />{t}</li>
                ))}
              </ul>
              <Link to="/registrarse" className="mt-8 rounded-xl border-2 border-marca-600 py-3 text-center font-semibold text-marca-700 hover:bg-marca-50">Crear cuenta gratis</Link>
            </div>
            <div className="relative flex flex-col overflow-hidden rounded-2xl bg-noche p-8 text-white shadow-xl shadow-marca-900/20 ring-1 ring-marca-500/30">
              <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-violeta/30 blur-3xl" aria-hidden />
              <p className="degradado absolute right-6 top-6 rounded-full px-3 py-0.5 text-xs font-semibold">Recomendado</p>
              <h3 className="relative font-display text-2xl font-bold">Plan completo</h3>
              <p className="relative mt-1 text-marca-200">En la nube, para operar todos los días en una o varias sedes.</p>
              <p className="relative mt-6 font-display text-4xl font-bold">A tu medida</p>
              <ul className="relative mt-6 flex-1 space-y-2.5 text-[15px] text-marca-50">
                {['Todo lo de la demo, sin límites de visitas', 'Todo el historial', 'Dashboard y exportación a Excel', 'Usuarios y administradores por sede', 'Varias sedes, áreas y motivos propios', 'Soporte y acompañamiento'].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-cian" />{t}</li>
                ))}
              </ul>
              <button type="button" onClick={() => contactarPor('nube')} className="degradado relative mt-8 rounded-xl py-3 text-center font-semibold shadow-lg hover:brightness-110">Solicitar propuesta</button>
            </div>
            <div className="flex flex-col rounded-2xl border border-slate-200 p-8 shadow-sm">
              <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900"><Server className="size-6 text-marca-600" />Instalación local</h3>
              <p className="mt-1 text-slate-500">En tus servidores, con funciones avanzadas.</p>
              <p className="mt-6 font-display text-4xl font-bold text-slate-900">A tu medida</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-[15px] text-slate-700">
                {['Todas las funciones del plan completo', 'Tus datos no salen de tu red', 'Inicio de sesión con Directorio Activo', 'Impresión automática en Impresora de Etiquetas', 'Salida de visitantes por QR', 'Instalación, capacitación y soporte'].map((t) => (
                  <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-marca-600" />{t}</li>
                ))}
              </ul>
              <button type="button" onClick={() => contactarPor('local')} className="mt-8 rounded-xl border-2 border-marca-600 py-3 text-center font-semibold text-marca-700 hover:bg-marca-50">Solicitar propuesta</button>
            </div>
          </div>
          <details className="group mx-auto mt-10 max-w-5xl rounded-2xl border border-slate-200">
            <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-medium text-slate-800">
              Comparar los planes en detalle <ChevronDown className="size-5 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="overflow-x-auto border-t border-slate-200">
              <table className="w-full text-sm">
                <thead><tr className="text-left"><th className="px-6 py-3 font-medium text-slate-500">Función</th><th className="w-32 px-3 py-3 text-center">Demo</th><th className="w-32 px-3 py-3 text-center text-marca-800">Completo</th><th className="w-32 px-3 py-3 text-center">Local</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPARATIVA.map((f) => (
                    <tr key={f.texto}><td className="px-6 py-2.5 text-slate-700">{f.texto}</td><td className="px-3 py-2.5 text-center"><ValorPlan v={f.demo} /></td><td className="bg-marca-50/50 px-3 py-2.5 text-center"><ValorPlan v={f.completo} destacado /></td><td className="px-3 py-2.5 text-center"><ValorPlan v={f.local} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Seguridad */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-marca-600">Seguridad y privacidad</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Datos personales bien cuidados</h2>
            <p className="mt-4 text-lg text-slate-600">Registrar visitantes es tratar datos personales. Visitas-QR está diseñado para hacerlo con responsabilidad, conforme a la Ley 81 de 2019 de Panamá.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {([[FileLock2, 'Conexión cifrada', 'Todo viaja por HTTPS y las fotos nunca son públicas.'], [ShieldCheck, 'Acceso por perfiles', 'Recepción, administradores de sede y administración general.'],
              [BadgeCheck, 'Bitácora de acciones', 'Entradas, registros, exportaciones y eliminaciones quedan auditadas.'], [IdCard, 'Cada cuenta, aislada', 'Los datos de tu organización solo los ve tu organización.']] as const).map(([Icono, t, d]) => (
              <li key={t} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <Icono className="size-6 text-marca-600" />
                <p className="mt-3 font-semibold text-slate-900">{t}</p>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Preguntas frecuentes */}
      <section id="preguntas" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-5">
          <Titulo kicker="Preguntas frecuentes" titulo="¿Tienes dudas?" />
          <div className="mt-12 divide-y divide-slate-200 rounded-2xl border border-slate-200">
            {PREGUNTAS.map((q) => (
              <details key={q.p} className="group px-6 py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-slate-900">
                  {q.p}<ChevronDown className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <p className="pb-5 leading-relaxed text-slate-600">{q.r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- Llamado final */}
      <section className="bg-white pb-20">
        <div className="degradado mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-3xl px-6 py-14 text-center text-white shadow-xl shadow-marca-700/20 sm:mx-5 lg:mx-auto">
          <h2 className="font-display text-3xl font-bold sm:text-4xl">Tu próxima visita puede quedar registrada en segundos</h2>
          <p className="max-w-2xl text-lg text-white/90">Crea tu cuenta gratis y pruébalo hoy mismo en tu recepción.</p>
          <Link to={yo ? '/app' : '/registrarse'} className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-semibold text-marca-800 shadow-lg hover:bg-marca-50">
            {yo ? 'Ir a mi cuenta' : 'Empezar gratis'} <ArrowRight className="size-5" />
          </Link>
        </div>
      </section>

      <Contacto />

      {/* ---------------------------------------------------------------- Pie */}
      <footer className="border-t border-white/10 bg-noche py-10 text-sm text-marca-200">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-5 md:flex-row">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <Marca claro tam="sm" />
            <p>© {new Date().getFullYear()} Visitas-QR · <PorMyTics className="text-white" /> · Panamá</p>
          </div>
          <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2" aria-label="Enlaces legales">
            <a href="https://mytics-ai.com/privacidad" className="hover:text-white">Privacidad</a>
            <a href="https://mytics-ai.com/terminos" className="hover:text-white">Términos</a>
            <a href={`mailto:${CONTACTO.correo}`} className="hover:text-white">{CONTACTO.correo}</a>
            <Link to="/entrar" className="hover:text-white">Entrar</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function Titulo({ kicker, titulo, texto }: { kicker: string; titulo: string; texto?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-marca-600">{kicker}</p>
      <h2 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">{titulo}</h2>
      {texto && <p className="mt-5 text-lg text-slate-600">{texto}</p>}
    </div>
  )
}

/** Ilustración de la pantalla de registro: la cámara lee la cédula y el formulario se llena. */
function MaquetaRegistro() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
      <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-2xl shadow-black/40 backdrop-blur">
        <div className="flex items-center gap-1.5 pb-3"><span className="size-2.5 rounded-full bg-rose-400/80" /><span className="size-2.5 rounded-full bg-amber-400/80" /><span className="size-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-3 text-xs text-marca-200">Nueva visita</span></div>
        <div className="grid gap-4 sm:grid-cols-[1fr_1.15fr]">
          {/* Cámara con la cédula */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 sm:aspect-auto">
            <div className="absolute inset-4 rounded-lg bg-gradient-to-br from-sky-100 to-sky-200 p-2.5 shadow-lg">
              <div className="flex h-full gap-2">
                <div className="grid aspect-square h-[62%] grid-cols-5 grid-rows-5 gap-px rounded bg-white p-1">
                  {Array.from({ length: 25 }, (_, i) => <span key={i} className={cn('rounded-[1px]', [0, 1, 3, 5, 6, 8, 12, 14, 16, 18, 19, 20, 22, 24].includes(i) ? 'bg-slate-900' : 'bg-transparent')} />)}
                </div>
                <div className="flex-1 space-y-1.5 pt-1">
                  {[80, 60, 70, 45].map((w, i) => <div key={i} className="h-1.5 rounded bg-slate-500/40" style={{ width: `${w}%` }} />)}
                </div>
              </div>
            </div>
            <div className="absolute inset-x-2 h-0.5 bg-cian shadow-[0_0_14px_3px_rgba(34,211,238,0.7)]" style={{ animation: 'escaneo 2.6s ease-in-out infinite' }} />
            <span className="absolute bottom-2 left-2 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-white">Cédula leída ✓</span>
          </div>
          {/* Formulario lleno */}
          <div className="space-y-2.5 text-xs">
            {[['Documento', 'Cédula 8-123-4567'], ['Nombre', 'María Fernanda'], ['Apellidos', 'González Ríos'], ['Área', 'Recursos Humanos'], ['Motivo', 'Entrevista']].map(([k, v]) => (
              <div key={k}><p className="text-[10px] uppercase tracking-wide text-marca-200/70">{k}</p><p className="mt-0.5 rounded-md bg-white/10 px-2.5 py-1.5 font-medium text-white">{v}</p></div>
            ))}
            <div className="degradado rounded-md py-2 text-center text-[13px] font-semibold text-white">Registrar visita</div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-6 -left-4 flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-slate-800 shadow-xl sm:-left-8" style={{ animation: 'flotar 5s ease-in-out infinite' }}>
        <span className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><UserCheck className="size-5" /></span>
        <div><p className="text-xs text-slate-500">Adentro ahora</p><p className="font-display text-lg font-bold leading-none">23 visitantes</p></div>
      </div>
      <div className="absolute -right-3 -top-5 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-slate-800 shadow-xl sm:flex" style={{ animation: 'flotar 6s ease-in-out 1s infinite' }}>
        <Timer className="size-4 text-marca-600" /><span className="text-xs font-semibold">Registro en 5 segundos</span>
      </div>
    </div>
  )
}

/** Ilustración del dashboard (datos de ejemplo). */
function MaquetaDashboard() {
  const barras = [32, 48, 41, 64, 58, 72, 38, 22, 45, 60, 69, 52]
  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl shadow-marca-900/10 ring-1 ring-slate-200" aria-hidden>
      <div className="grid grid-cols-3 gap-3">
        {[['Visitas del mes', '1.284'], ['Permanencia', '34 min'], ['Adentro ahora', '23']].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{k}</p><p className="font-display text-xl font-bold text-slate-900">{v}</p></div>
        ))}
      </div>
      <p className="mt-5 text-xs font-medium text-slate-500">Visitas por hora</p>
      <div className="mt-2 flex h-36 items-end gap-1.5">
        {barras.map((h, i) => <div key={i} className="degradado flex-1 rounded-t-md opacity-90" style={{ height: `${h}%` }} />)}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400"><span>7 a. m.</span><span>12 p. m.</span><span>6 p. m.</span></div>
      <p className="mt-3 text-center text-[11px] text-slate-400">Datos de ejemplo</p>
    </div>
  )
}

/** Ilustración: inicio de sesión con la cuenta de Windows, validada contra el Directorio Activo. */
function MaquetaDirectorio() {
  return (
    <div className="w-full rounded-xl bg-white p-5 text-slate-800 shadow-2xl shadow-black/40" aria-hidden>
      <div className="flex items-center gap-3">
        <img src="/marca/logo.svg" alt="" className="size-8" />
        <div><p className="font-display text-sm font-bold">Entrar a Visitas-QR</p><p className="text-xs text-slate-500">Con tu cuenta de Windows</p></div>
      </div>
      <div className="mt-4 space-y-2.5 text-sm">
        <p className="rounded-md border-b-2 border-marca-600 bg-slate-50 px-3 py-2 font-medium">jperez@empresa.com.pa</p>
        <p className="rounded-md border-b-2 border-slate-300 bg-slate-50 px-3 py-2 tracking-[0.3em] text-slate-500">••••••••••</p>
        <p className="degradado rounded-md py-2 text-center text-[13px] font-semibold text-white">Entrar</p>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
        <Network className="size-4 shrink-0" />Verificado con el Directorio Activo · Grupo «Recepción»
      </div>
    </div>
  )
}

/** Ilustración: gafete de 100 × 62 mm como el que imprime el sistema. */
function MaquetaEtiqueta() {
  // QR real (como el de la etiqueta impresa); la librería se carga solo cuando se muestra la maqueta
  const [qr, setQr] = useState('')
  useEffect(() => {
    import('qrcode').then((m) => m.toDataURL('VQR:1284', { margin: 0, scale: 6, color: { dark: '#0f172a', light: '#ffffff' } })).then(setQr).catch(() => {})
  }, [])
  return (
    <div className="w-full" aria-hidden>
      <div className="relative mx-auto flex aspect-[100/62] w-full max-w-md gap-4 rounded-lg bg-white p-4 text-slate-900 shadow-2xl shadow-black/40 ring-1 ring-black/5 sm:p-5">
        <div className="absolute -top-3 left-1/2 h-3 w-24 -translate-x-1/2 rounded-t-md bg-slate-700" />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate text-[11px] font-bold uppercase tracking-wide text-marca-700">Constructora del Istmo</p>
          <p className="mt-1 self-start rounded bg-noche px-2 py-0.5 text-[10px] font-bold tracking-[0.15em] text-white">VISITANTE</p>
          <p className="mt-2 font-display text-xl font-extrabold leading-tight sm:text-2xl">María Fernanda González</p>
          <div className="mt-auto space-y-0.5 text-[11px] leading-snug sm:text-xs">
            <p><b>Cédula:</b> 8-123-4567</p>
            <p><b>Área:</b> Recursos Humanos</p>
            <p><b>Entrada:</b> 03/12/2026 9:42 a. m.</p>
          </div>
        </div>
        <div className="flex w-[34%] shrink-0 flex-col items-center justify-center text-center">
          {qr ? <img src={qr} alt="" className="aspect-square w-full [image-rendering:pixelated]" /> : <div className="aspect-square w-full rounded bg-slate-100" />}
          <p className="mt-1.5 text-[9px] text-slate-500">Escanear al salir</p>
        </div>
      </div>
    </div>
  )
}
