import React, { useState, useEffect, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Outlet,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom'
import {
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  Link2,
  ChartNoAxesCombined,
  QrCode,
  Settings,
  Shield,
  LogOut,
  Plus,
  Menu,
  X,
  ArrowRight,
  Unlink,
  Clock3,
  Compass,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import Home from './Home'
import { Logo, Header, Theme, Footer, api, useApp, Load, Context } from './shared'
import { Editor, QR, SettingsPage, Auth } from './Forms'
import { Links, Admin } from './Links'
const Analytics = lazy(() => import('./Analytics'))
const nav = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/links', 'My links', Link2],
  ['/create', 'Create link', Plus],
  ['/analytics', 'Analytics', ChartNoAxesCombined],
  ['/qr', 'QR codes', QrCode],
  ['/settings', 'Settings', Settings],
]
function Shell() {
  const { user, loading, error, setUser, notify } = useApp()
  const [collapsed, collapse] = useState(false)
  const [open, show] = useState(false),
    loc = useLocation(),
    go = useNavigate()
  useEffect(() => show(false), [loc])
  if (loading || error)
    return (
      <>
        <Header />
        <Load error={error} />
      </>
    )
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />
  const menu = user.role === 'admin' ? [...nav, ['/admin', 'Admin', Shield]] : nav
  async function logout() {
    try {
      await api('logout', 'POST')
      setUser(null)
      go('/')
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <div className={'workspace ' + (open ? 'open ' : '') + (collapsed ? 'collapsed' : '')}>
      <aside>
        <Logo />
        <nav>
          {menu.map(([href, text, Icon]) => (
            <NavLink to={href} key={href} title={text} aria-label={text}>
              <Icon />
              <span>{text}</span>
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <Link to="/settings">
            <b>{user.name.slice(0, 1).toUpperCase()}</b>
            <span className="truncate">{user.name}</span>
          </Link>
          <button className="icon" onClick={logout} aria-label="Log out">
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="toolbar">
          <div className="row">
            <button
              className="icon desktop"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => collapse(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <button
              className="icon mobile"
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => show(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
            <Logo />
          </div>
          <div className="row">
            <Theme />
            <Link to="/create" className="primary">
              <Plus />
              New link
            </Link>
          </div>
        </div>
        <main className="panel">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
function OutsideQR() {
  const { user, loading } = useApp()
  if (loading) return <Load />
  return user ? (
    <Shell />
  ) : (
    <>
      <Header />
      <main className="plain">
        <QR />
      </main>
      <Footer />
    </>
  )
}
function Info({ type }) {
  const pages = {
    expired: [Clock3, 'This link has expired', 'Ask the person who shared it for a new link.'],
    invalid: [
      Unlink,
      'Link unavailable',
      'This link is paused, removed or incorrect. Check the address with the sender.',
    ],
    missing: [Compass, '404 · Page not found', 'Check the address or head back to Lynvo.'],
  }
  const [Icon, title, copy] = pages[type]
  return (
    <>
      <Header />
      <main className="empty-state">
        <Icon />
        <h1>{title}</h1>
        <p>{copy}</p>
        <Link to="/" className="primary">
          Back home <ArrowRight />
        </Link>
      </main>
      <Footer />
    </>
  )
}
function Legal({ privacy }) {
  return (
    <>
      <Header />
      <article className="plain legal">
        {privacy ? (
          <>
            <h1>Privacy Policy</h1>
            <h2>What Lynvo stores</h2>
            <p>
              We store your name, email, salted password hash and links to operate your account. A short
              URL can be used by anyone who has it. Avoid private destinations or URLs containing
              credentials.
            </p>
            <h2>Traffic and storage</h2>
            <p>
              We count successful redirect requests. For account links, we retain the time, referring
              hostname when provided, device category and link identifier for up to 90 days, subject to
              database cleanup. We do not store visitor IP addresses in click records. Rate limits use
              temporary keyed identifiers derived from an IP address or account. Hosting providers may
              separately retain request logs.
            </p>
            <p>
              A necessary HTTP-only cookie keeps you signed in for up to seven days. A separate cookie
              lets your browser see the most recent guest link for 24 hours. Your theme is stored
              locally. Hosting and database providers process data for this service. External
              destinations have their own policies.
            </p>
            <h2>Your choices</h2>
            <p>
              Delete a link to remove the destination and click history. We reserve the alias to prevent
              reuse. Expiration disables redirection without erasing records. Account records stay until
              removed by the operator. Contact the operator through{' '}
              <a href="https://itsmahfuz.site">Mustafizur Rahman Mahfuz</a> for access, correction or
              deletion requests.
            </p>
          </>
        ) : (
          <>
            <h1>Terms of Use</h1>
            <h2>Using Lynvo</h2>
            <p>
              Only shorten destinations you have the right to share. Keep account credentials
              confidential. Do not use Lynvo to deceive people, distribute malware, send spam, infringe
              rights, or break the law.
            </p>
            <h2>Access and availability</h2>
            <p>
              Guest links expire after 24 hours and creation limits apply. We may disable links that
              violate these terms. We do not guarantee uninterrupted access or endorse external websites.
              Verify the destination before sharing a link.
            </p>
            <h2>Analytics and support</h2>
            <p>
              Click counts represent redirect requests. They can include repeat visits and automated
              requests. To report abuse or ask about these terms, contact{' '}
              <a href="https://itsmahfuz.site">Mustafizur Rahman Mahfuz</a>.
            </p>
          </>
        )}
      </article>
      <Footer />
    </>
  )
}
function App() {
  const loc = useLocation()
  const [user, setUser] = useState(null),
    [loading, wait] = useState(true),
    [error, report] = useState(''),
    [toast, notify] = useState('')
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('lynvo-theme') === 'dark'
    } catch {
      return false
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('lynvo-theme', dark ? 'dark' : 'light')
    } catch {}
  }, [dark])
  useEffect(() => {
    api('session')
      .then(setUser)
      .catch((e) => report(e.message))
      .finally(() => wait(false))
  }, [])
  useEffect(() => {
    if (!loc.hash) window.scrollTo(0, 0)
  }, [loc])
  useEffect(() => {
    const t = setTimeout(() => notify(''), 3300)
    return () => clearTimeout(t)
  }, [toast])
  return (
    <Context.Provider
      value={{
        user,
        setUser: (u) => {
          setUser(u)
          report('')
        },
        loading,
        error,
        dark,
        toggle: () => setDark(!dark),
        notify,
      }}
    >
      <Suspense fallback={<Load />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Auth key="login" />} />
          <Route path="/register" element={<Auth register key="register" />} />
          <Route path="/qr" element={<OutsideQR />}>
            <Route index element={<QR />} />
          </Route>
          <Route element={<Shell />}>
            <Route path="/dashboard" element={<Analytics overview key="overview" />} />
            <Route path="/links" element={<Links />} />
            <Route path="/create" element={<Editor key="create" />} />
            <Route path="/links/:id/edit" element={<Editor key="edit" />} />
            <Route path="/analytics/:id?" element={<Analytics key="analytics" />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="/admin"
              element={user?.role === 'admin' ? <Admin /> : <Info type="missing" />}
            />
          </Route>
          <Route path="/privacy" element={<Legal privacy />} />
          <Route path="/terms" element={<Legal />} />
          <Route path="/expired" element={<Info type="expired" />} />
          <Route path="/invalid" element={<Info type="invalid" />} />
          <Route path="*" element={<Info type="missing" />} />
        </Routes>
      </Suspense>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
