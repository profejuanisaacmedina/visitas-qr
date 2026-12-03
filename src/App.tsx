import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Funcion } from '../shared/planes'
import { Cargando } from './components/ui'
import Landing from './landing/Landing'
import { esAdministrador, puede, SesionProvider, useSesion } from './lib/sesion'

const Layout = lazy(() => import('./components/Layout'))
const Entrar = lazy(() => import('./pages/Entrar'))
const Registrarse = lazy(() => import('./pages/Registrarse'))
const CambiarClave = lazy(() => import('./pages/CambiarClave'))
const Registro = lazy(() => import('./pages/Registro'))
const MiPlan = lazy(() => import('./pages/MiPlan'))
const FuncionBloqueada = lazy(() => import('./pages/FuncionBloqueada'))
const Panel = lazy(() => import('./pages/admin/Panel'))
const Usuarios = lazy(() => import('./pages/admin/Usuarios'))
const Catalogos = lazy(() => import('./pages/admin/Catalogos'))
const EliminarVisitas = lazy(() => import('./pages/admin/EliminarVisitas'))
const Plataforma = lazy(() => import('./pages/plataforma/Plataforma'))

/**
 * Protege una página: `general` solo el administrador general; si no, también el de sede. `funcion`: función del plan.
 * Si falta la función del plan, se muestra qué incluye el plan completo (en lugar de redirigir).
 */
function Protegida({ children, general, funcion, superadmin }: { children: ReactNode; general?: boolean; funcion?: Funcion; superadmin?: boolean }) {
  const { yo } = useSesion()
  if (!yo) return null
  if (superadmin) return yo.superadmin ? <>{children}</> : <Navigate to="/app" replace />
  if (!(general ? yo.rol === 'admin' : esAdministrador(yo.rol))) return <Navigate to="/app/registro" replace />
  if (funcion && !puede(yo, funcion)) return <FuncionBloqueada funcion={funcion} />
  return <>{children}</>
}

function Aplicacion() {
  const { yo, cargando } = useSesion()
  if (cargando) return <Cargando />
  if (!yo) return <Navigate to="/entrar" replace />
  if (yo.debe_cambiar) return <CambiarClave />
  const inicio = esAdministrador(yo.rol) && puede(yo, 'dashboard') ? '/app/panel' : '/app/registro'
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={inicio} replace />} />
        <Route path="registro" element={<Registro />} />
        <Route path="plan" element={<MiPlan />} />
        <Route path="panel" element={<Protegida funcion="dashboard"><Panel /></Protegida>} />
        <Route path="usuarios" element={<Protegida funcion="usuarios"><Usuarios /></Protegida>} />
        <Route path="catalogos" element={<Protegida general funcion="catalogos"><Catalogos /></Protegida>} />
        <Route path="eliminar-visitas" element={<Protegida general funcion="eliminar"><EliminarVisitas /></Protegida>} />
        <Route path="plataforma" element={<Protegida superadmin><Plataforma /></Protegida>} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SesionProvider>
        <Suspense fallback={<Cargando />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/registrarse" element={<Registrarse />} />
            <Route path="/app/*" element={<Aplicacion />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </SesionProvider>
    </BrowserRouter>
  )
}
