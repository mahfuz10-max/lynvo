import { useContext, createContext, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Moon, Sun, Copy, Check, ArrowRight, Menu, X, LoaderCircle } from 'lucide-react'
export const Context = createContext(null)
export const useApp = () => useContext(Context)
export async function api(path, method = 'GET', data = {}) {
  const response = await fetch('/api/' + path, {
    method,
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(data),
  })
  let value
  try {
    value = await response.json()
  } catch {
    throw Error('The server did not return a valid response.')
  }
  if (!response.ok) throw Object.assign(Error(value.message || 'Request failed.'), { details: value })
  return value
}
export function useData(path, refresh = 0) {
  const [state, set] = useState({})
  useEffect(() => {
    let current = true
    if (path)
      api(path)
        .then((data) => {
          if (current) set({ path, refresh, data })
        })
        .catch((err) => {
          if (current) set({ path, refresh, error: err.message })
        })
    return () => {
      current = false
    }
  }, [path, refresh])
  return path === state.path && refresh === state.refresh ? state : {}
}
export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Lynvo home">
      <img src="/mark.svg" alt="" width="34" height="34" />
      lynvo<span>.</span>
    </Link>
  )
}
export function Theme() {
  const { dark, toggle } = useApp()
  return (
    <button
      type="button"
      className="icon"
      aria-label={dark ? 'Light theme' : 'Dark theme'}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
export function clickCount(n) {
  return n.toLocaleString() + (n === 1 ? ' click' : ' clicks')
}
// Some embedded browsers don't provide the async clipboard API. Keep the
// browser's native selection copy tied to the user's button press.
function copySelection(value) {
  const field = document.createElement('textarea')
  const previous = document.activeElement
  field.value = value
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none'
  document.body.append(field)
  try {
    field.focus({ preventScroll: true })
    field.select()
    field.setSelectionRange(0, value.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    previous?.focus({ preventScroll: true })
  }
}

function ManualCopy({ value, close }) {
  const dialog = useRef(null)
  const input = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    input.current.select()
    return () => node.close()
  }, [])
  return createPortal(
    <dialog
      className="box confirm manual-copy"
      ref={dialog}
      aria-label="Copy short link"
      onClose={close}
    >
      <h2>Copy your short link</h2>
      <p>
        Automatic copy is unavailable. Press Ctrl+C or ⌘C, or touch and hold the link and choose Copy.
      </p>
      <textarea
        ref={input}
        aria-label="Short link"
        value={value}
        readOnly
        rows={4}
        onClick={(e) => e.currentTarget.select()}
      />
      <div className="between">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            input.current.focus()
            input.current.select()
          }}
        >
          Select link
        </button>
        <button type="button" className="primary" onClick={() => dialog.current.close()}>
          Done
        </button>
      </div>
    </dialog>,
    document.body,
  )
}

export function CopyLink({ value, label = false }) {
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    clearTimeout(timer.current)
    setCopied(false)
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      if (!copySelection(value)) {
        setManual(true)
        return
      }
    }
    setCopied(true)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className={label ? 'primary' : 'icon'}
        aria-label={copied ? 'Copied' : 'Copy link'}
        title={copied ? 'Copied' : 'Copy link'}
      >
        {copied ? <Check /> : <Copy />}
        {label && (copied ? 'Copied' : 'Copy link')}
      </button>
      {manual && <ManualCopy value={value} close={() => setManual(false)} />}
    </>
  )
}

export function ShortLinkRow({ value }) {
  return (
    <div className="row short-link-row">
      <a href={value} target="_blank" rel="noreferrer">
        {value}
      </a>
      <CopyLink value={value} label />
    </div>
  )
}
export function Load({ error }) {
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : (
    <div className="center py-10 skeleton">
      <LoaderCircle aria-label="Loading" className="animate-spin" />
    </div>
  )
}
export function useLinkCreation() {
  const [notice, setNotice] = useState(null)
  const dismiss = () => setNotice(null)
  async function create(input) {
    const key = JSON.stringify(input)
    try {
      const result = await api('links', 'POST', { ...input, allowLonger: notice?.key === key })
      dismiss()
      return result
    } catch (error) {
      if (error.details?.code !== 'NOT_SHORTER') throw error
      setNotice({ ...error.details, key })
      return null
    }
  }
  return { create, dismiss, notice }
}

export function LengthNotice({ notice }) {
  if (!notice) return null
  return (
    <div className="length-notice" role="status">
      <strong>This link wouldn’t be shorter.</strong>
      <p>
        Your URL is {notice.originalLength} characters. A redirect on this domain would be{' '}
        {notice.linkLength}. No link was created.
      </p>
    </div>
  )
}
export function LengthResult({ item }) {
  const saved = item.originalLength - item.short.length
  return (
    <p className="length-result">
      {item.originalLength} → {item.short.length} characters ·{' '}
      {saved > 0 ? saved + ' saved' : 'Redirect only'}
      {item.direct && (
        <small className="direct-info">Direct YouTube link · No Lynvo tracking or expiry</small>
      )}
    </p>
  )
}
export function Result({ item, reset }) {
  return (
    <div className="result">
      <LengthResult item={item} />
      <ShortLinkRow value={item.short} />
      <div className="center gap-5">
        <button type="button" onClick={reset}>
          Shorten another
        </button>
        <Link to={'/qr?url=' + encodeURIComponent(item.short)}>
          Create QR code <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  )
}
export function Header() {
  const { user } = useApp()
  const [open, set] = useState(false)
  useEffect(() => {
    function close(e) {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !e.target.closest('.top'))) set(false)
    }
    document.addEventListener('keydown', close)
    document.addEventListener('pointerdown', close)
    return () => {
      document.removeEventListener('keydown', close)
      document.removeEventListener('pointerdown', close)
    }
  }, [])
  return (
    <header className="top">
      <Logo />
      <nav id="mainnav" className={'row ' + (open ? 'expanded' : '')} onClick={() => set(false)}>
        <Link to="/#features">Features</Link>
        <Link to="/#how">How it works</Link>
        <Link to="/dashboard">Dashboard</Link>
        {!user && (
          <Link className="nav-login" to="/login">
            Log in
          </Link>
        )}
      </nav>
      <div className="row">
        <Theme />
        {!user && (
          <Link className="login" to="/login">
            Log in
          </Link>
        )}
        <Link className="primary" to={user ? '/create' : '/register'}>
          {user ? 'New link' : 'Get started'}
          <ArrowRight />
        </Link>
        <button
          type="button"
          className="icon menu"
          aria-label="Main menu"
          aria-controls="mainnav"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer>
      <div>
        <Logo />
        <p className="mt-2">Small links. Smarter connections.</p>
      </div>
      <section className="center gap-5 flex-wrap">
        <Link to="/#features">Features</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Use</Link>
        <a href="https://github.com/mahfuz10-max">GitHub</a>
      </section>
      <span>
        Developed by <a href="https://itsmahfuz.site">Mustafizur Rahman Mahfuz</a>
      </span>
    </footer>
  )
}
