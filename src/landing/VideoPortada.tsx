import { Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../components/ui'

/**
 * Video de la portada «¿Quién entró hoy?» (37 s, con narración).
 * Computadora y tableta: versión horizontal 1920×1080. Celular: versión vertical 1080×1920.
 * Empieza en silencio y en bucle; «Ver con sonido» lo reinicia con la narración y muestra los controles.
 * Si el visitante pidió reducir el movimiento o ahorrar datos, no arranca solo: muestra la portada con un botón.
 */
const VIDEOS = {
  web: { src: '/video/quien-entro-hoy-web.mp4', poster: '/video/quien-entro-hoy-web.jpg' },
  movil: { src: '/video/quien-entro-hoy-movil.mp4', poster: '/video/quien-entro-hoy-movil.jpg' },
}
const CONSULTA_MOVIL = '(max-width: 767px)'

function usarVersion(): keyof typeof VIDEOS {
  const [movil, setMovil] = useState(() => window.matchMedia(CONSULTA_MOVIL).matches)
  useEffect(() => {
    const m = window.matchMedia(CONSULTA_MOVIL)
    const f = () => setMovil(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return movil ? 'movil' : 'web'
}

const sinAutoplay = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

export function VideoPortada() {
  const version = usarVersion()
  const video = useRef<HTMLVideoElement>(null)
  const [autoplay] = useState(() => !sinAutoplay())
  const [conSonido, setConSonido] = useState(false)
  const [iniciado, setIniciado] = useState(autoplay)
  const v = VIDEOS[version]

  // Al cambiar de versión (girar el celular, redimensionar) se vuelve al modo silencioso
  useEffect(() => { setConSonido(false); setIniciado(autoplay) }, [version, autoplay])

  // Safari (iPhone) solo reproduce solo si el video tiene el atributo `muted`, que React no siempre escribe
  useEffect(() => {
    const el = video.current
    if (!el) return
    el.muted = true
    el.defaultMuted = true
    el.setAttribute('muted', '')
    if (autoplay) el.play().catch(() => setIniciado(false)) // si el navegador lo bloquea, queda la portada con el botón
  }, [version, autoplay])

  function verConSonido() {
    const el = video.current
    if (!el) return
    el.muted = false
    el.loop = false
    el.currentTime = 0
    el.play().catch(() => {})
    setConSonido(true); setIniciado(true)
  }
  function silenciar() {
    const el = video.current
    if (!el) return
    el.muted = true
    el.loop = true
    setConSonido(false)
  }

  const boton = 'inline-flex items-center gap-2 rounded-full bg-noche/80 px-4 py-2 text-sm font-semibold text-white shadow-lg ring-1 ring-white/20 backdrop-blur transition hover:bg-noche'

  return (
    <div className={cn('relative mx-auto w-full', version === 'movil' ? 'max-w-[300px]' : 'max-w-xl lg:max-w-none')}>
      <div className={cn('overflow-hidden border border-white/10 bg-white/[0.06] shadow-2xl shadow-black/50 backdrop-blur',
        version === 'movil' ? 'rounded-[2rem] p-2' : 'rounded-2xl p-3')}>
        {version === 'web' && (
          <div className="flex items-center gap-1.5 px-1 pb-2.5">
            <span className="size-2.5 rounded-full bg-rose-400/80" /><span className="size-2.5 rounded-full bg-amber-400/80" /><span className="size-2.5 rounded-full bg-emerald-400/80" />
            <span className="ml-3 text-xs text-marca-200">¿Quién entró hoy?</span>
          </div>
        )}
        <div className={cn('relative overflow-hidden bg-noche', version === 'movil' ? 'aspect-[9/16] rounded-[1.6rem]' : 'aspect-video rounded-xl')}>
          <video key={version} ref={video} src={v.src} poster={v.poster}
            className="absolute inset-0 size-full object-cover"
            autoPlay={autoplay} muted={!conSonido} loop={!conSonido} playsInline preload={autoplay ? 'auto' : 'none'}
            controls={conSonido} onEnded={silenciar}
            aria-label="Video: ¿Quién entró hoy? Cómo registra Visitas-QR a cada visitante en segundos" />
          {!iniciado ? (
            <button type="button" onClick={verConSonido} className="absolute inset-0 grid place-items-center bg-noche/20 transition hover:bg-noche/10" aria-label="Reproducir el video con sonido">
              <span className="degradado grid size-16 place-items-center rounded-full shadow-xl shadow-black/40"><Play className="ml-1 size-7 fill-white text-white" /></span>
            </button>
          ) : (
            <div className={cn('absolute right-3', conSonido ? 'top-3' : 'bottom-3')}>
              {conSonido
                ? <button type="button" onClick={silenciar} className={boton}><VolumeX className="size-4" />Silenciar</button>
                : <button type="button" onClick={verConSonido} className={boton}><Volume2 className="size-4" />Ver con sonido</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
