import { youtubeLink } from '../shared/urls.js'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, Download, QrCode, ArrowLeft } from 'lucide-react'
import { api, Load, Result, useLinkCreation, LengthNotice, useData, useApp, Logo, Theme } from './shared'
import Landscape from './Landscape'
import QRCode from 'qrcode'
function Form({ submit, button, children, onChange }) {
  const [busy, wait] = useState(false),
    [error, set] = useState('')
  async function send(e) {
    e.preventDefault()
    set('')
    wait(true)
    try {
      await submit(Object.fromEntries(new FormData(e.currentTarget)), e.currentTarget)
    } catch (err) {
      set(err.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form onSubmit={send} className="fields" onChange={onChange}>
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy ? 'Please wait…' : button}
        <ArrowRight />
      </button>
    </form>
  )
}
export function Auth({ register }) {
  const [visible, reveal] = useState(false)
  const { setUser, user } = useApp(),
    go = useNavigate(),
    loc = useLocation()
  const from = loc.state?.from || '/dashboard'
  const state = { draft: loc.state?.draft }
  if (user) return <Navigate to={from} state={state} replace />
  async function send(values) {
    setUser(await api(register ? 'register' : 'login', 'POST', values))
    go(from, { replace: true, state })
  }
  return (
    <div className="auth">
      <div className="top">
        <Logo />
        <Theme />
      </div>
      <div className="backdrop">
        <Landscape />
      </div>
      <section className="box">
        <h1>
          {register ? 'Create your account' : 'Welcome back'}
          <span className="dot">.</span>
        </h1>
        <p>{register ? 'Keep your links and track their reach.' : 'Log in to manage your links.'}</p>
        <Form submit={send} button={register ? 'Create account' : 'Log in'}>
          {register && (
            <label>
              Full name
              <input autoComplete="name" name="name" maxLength={70} required />
            </label>
          )}
          <label>
            Email address
            <input type="email" autoComplete="email" name="email" maxLength={254} required />
          </label>
          <div className="password">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type={visible ? 'text' : 'password'}
              name="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              minLength={10}
              maxLength={128}
              placeholder={register ? 'At least 10 characters' : ''}
              required
            />
            <button
              className="icon"
              type="button"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </Form>
        <p>
          {register ? 'Already have an account?' : 'New to Lynvo?'}{' '}
          <Link to={register ? '/login' : '/register'} state={{ from, ...state }}>
            {register ? 'Log in' : 'Sign up'}
          </Link>
        </p>
        {register && (
          <small>
            By registering, you agree to our <Link to="/terms">Terms</Link> and{' '}
            <Link to="/privacy">Privacy Policy</Link>.
          </small>
        )}
      </section>
    </div>
  )
}
export function Editor() {
  const { create, notice, dismiss } = useLinkCreation()
  const [alternative, offer] = useState(null)
  const { id } = useParams(),
    { data, error } = useData(id ? 'links/' + id : null)
  const [item, set] = useState(null)
  const go = useNavigate(),
    { notify } = useApp()
  if (id && !data) return <Load error={error} />
  const date = data?.expiresAt ? new Date(data.expiresAt) : null
  async function send(v) {
    if (!v.alias) delete v.alias
    v.expiresAt = v.expiresAt ? new Date(v.expiresAt).toISOString() : null
    if (id) {
      await api('links/' + id, 'PATCH', v)
      notify('Changes saved')
      go('/links')
    } else {
      const result = await create(v)
      offer(!result && !v.alias && !v.title && !v.expiresAt ? youtubeLink(v.url) : null)
      set(result)
    }
  }
  return (
    <>
      <Link className="back" to="/links">
        <ArrowLeft />
        My links
      </Link>
      <h1>
        {id
          ? 'Edit link'
          : item?.direct
            ? 'YouTube link ready'
            : item
              ? 'Link created'
              : 'Create short link'}
      </h1>
      <div className="box medium">
        {item ? (
          <Result item={item} reset={() => set(null)} />
        ) : (
          <Form
            submit={send}
            onChange={dismiss}
            button={id ? 'Save changes' : notice ? 'Create redirect anyway' : 'Shorten link'}
          >
            <label>
              Destination URL
              <input
                type="url"
                name="url"
                defaultValue={data?.url}
                required
                placeholder="https://example.com/product"
              />
            </label>
            <label>
              Title <small>Optional</small>
              <input
                name="title"
                maxLength={100}
                defaultValue={data?.title}
                placeholder="Product launch"
              />
            </label>
            {id ? (
              <p>Short link · {data.short}</p>
            ) : (
              <label>
                Custom alias <small>Optional</small>
                <input name="alias" minLength={3} maxLength={40} placeholder="spring-launch" />
                <small>
                  Use letters, numbers, underscores or hyphens. Aliases stay fixed after creation.
                </small>
              </label>
            )}
            <label>
              Expiration <small>Local time, optional</small>
              <input
                type="datetime-local"
                name="expiresAt"
                defaultValue={
                  date
                    ? new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
                    : ''
                }
              />
            </label>
            <LengthNotice notice={notice} />
            {notice && alternative && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  dismiss()
                  set(alternative)
                }}
              >
                Use youtu.be without tracking
              </button>
            )}
          </Form>
        )}
      </div>
    </>
  )
}
export function QR() {
  const [params] = useSearchParams()
  const [code, set] = useState(''),
    [url, change] = useState(params.get('url') || '')
  async function generate() {
    let u
    try {
      u = new URL(url)
    } catch {
      throw Error('Enter a valid web address.')
    }
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
      throw Error('Enter a valid web address.')
    if (u.href.length > 2048) throw Error('Shorten this URL first to fit it in a QR code.')
    set(
      await QRCode.toDataURL(u.href, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'M',
        color: { dark: '#173B39', light: '#ffffff' },
      }),
    )
  }
  useEffect(() => {
    if (params.has('url')) generate().catch(() => {})
  }, [])
  return (
    <>
      <h1>QR code generator</h1>
      <div className="box qrbox">
        <Form button="Generate QR code" submit={generate}>
          <label>
            Website URL
            <input
              type="url"
              value={url}
              placeholder="https://example.com"
              required
              onChange={(e) => {
                change(e.target.value)
                set('')
              }}
            />
          </label>
          <p>Download a 1024 × 1024 PNG. Your URL is encoded on this device.</p>
        </Form>
        <div className="qrprint">
          {code ? (
            <>
              <img alt="Generated QR code" src={code} />
              <a className="secondary" href={code} download="lynvo-qr.png">
                <Download />
                Download PNG
              </a>
            </>
          ) : (
            <QrCode strokeWidth={1} />
          )}
        </div>
      </div>
    </>
  )
}
export function SettingsPage() {
  const { user, setUser, dark, toggle, notify } = useApp()
  async function send(v, form) {
    if (!v.password) {
      delete v.password
      delete v.current
    }
    setUser(await api('profile', 'PATCH', v))
    form.elements.password.value = ''
    form.elements.current.value = ''
    notify('Profile updated')
  }
  return (
    <>
      <h1>Profile & settings</h1>
      <div className="box medium">
        <Form submit={send} button="Save changes">
          <label>
            Full name
            <input name="name" maxLength={70} required defaultValue={user.name} />
          </label>
          <label>
            Email
            <input disabled value={user.email} />
          </label>
          <h3>Change password</h3>
          <label>
            Current password
            <input type="password" name="current" maxLength={128} autoComplete="current-password" />
          </label>
          <label>
            New password
            <input
              type="password"
              name="password"
              minLength={10}
              maxLength={128}
              autoComplete="new-password"
              placeholder="Leave empty to keep current password"
            />
          </label>
        </Form>
        <div className="between mt-8">
          <h3>Dark theme</h3>
          <input type="checkbox" aria-label="Use dark theme" checked={dark} onChange={toggle} />
        </div>
        <div className="row mt-6 text-sm">
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms of Use</Link>
        </div>
      </div>
    </>
  )
}
