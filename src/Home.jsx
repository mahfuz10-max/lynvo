import { maxDestination, withScheme, youtubeLink } from '../shared/urls.js'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Link2,
  ArrowRight,
  QrCode,
  Copy,
  Check,
  ChartNoAxesCombined,
  ShieldCheck,
  Clock3,
  Download,
  ChevronDown,
  MousePointerClick,
  RefreshCw,
  PenLine,
  ExternalLink,
  LockKeyhole,
  ArrowUpRight,
  Clipboard,
  Link as Chain,
} from 'lucide-react'
import QRCode from 'qrcode'
import Landscape from './Landscape'
import {
  Header,
  Footer,
  CopyLink,
  ShortLinkRow,
  useLinkCreation,
  LengthNotice,
  LengthResult,
  useApp,
  useData,
  clickCount,
} from './shared'

function QrPreview({ value, download = false }) {
  const [image, show] = useState('')
  useEffect(() => {
    let current = true
    QRCode.toDataURL(value, { width: 1024, margin: 4, color: { dark: '#173B39', light: '#fff' } })
      .then((url) => {
        if (current) show(url)
      })
      .catch(() => {
        if (current) show('')
      })
    return () => {
      current = false
    }
  }, [value])
  return image ? (
    <div className="qr-small">
      <img src={image} alt="QR code preview" />
      {download && (
        <a href={image} download="lynvo-qr.png" className="secondary">
          <Download />
          Download PNG
        </a>
      )}
    </div>
  ) : null
}
function Shortener({ onCreate }) {
  const { user, loading } = useApp()
  const loc = useLocation(),
    go = useNavigate()
  const draft = loc.state?.draft
  const [url, change] = useState(draft?.url || ''),
    [alias, name] = useState(draft?.alias || ''),
    [custom, expand] = useState(!!draft?.alias)
  const [item, set] = useState(null),
    [busy, wait] = useState(false),
    [error, report] = useState('')
  const [qr, tab] = useState(false)
  const [track, setTrack] = useState(false)
  const video = !qr && !(custom && alias) && youtubeLink(url)
  const direct = video && !track
  const input = useRef(null)
  const { create, notice, dismiss } = useLinkCreation()
  useEffect(() => {
    if (draft) go('/', { replace: true, state: null })
  }, [])
  function reset() {
    dismiss()
    setTrack(false)
    set(null)
    change('')
    name('')
    expand(false)
    report('')
  }
  async function submit(e) {
    e.preventDefault()
    const dest = withScheme(url.trim())
    report('')
    try {
      const parsed = new URL(dest)
      if (qr && parsed.href.length > 2048)
        return report('Shorten this URL first to fit it in a QR code.')
      if (parsed.href.length > maxDestination) return report('Use a URL up to 8,192 characters.')
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
        throw Error()
    } catch {
      return report('Enter a valid web address, such as https://example.com.')
    }
    if (qr) return set({ short: dest, onlyQR: true })
    if (direct) return set(video)
    if (custom && alias && !user)
      return go('/login', { state: { from: '/', draft: { url: url.trim(), alias } } })
    wait(true)
    try {
      const result = await create({ url: url.trim(), ...(custom && alias ? { alias } : {}) })
      if (!result) return
      set(result)
      onCreate()
    } catch (err) {
      report(err.message)
    } finally {
      wait(false)
    }
  }
  async function paste() {
    try {
      change(await navigator.clipboard.readText())
      dismiss()
      report('')
    } catch {
      report('Paste your link directly into the URL field.')
    }
    input.current?.focus()
  }
  return (
    <section className="tool" id="shorten" aria-label="Link creator">
      <div className="switcher">
        {['Short link', 'QR code'].map((text, i) => (
          <button
            type="button"
            key={text}
            disabled={busy}
            aria-pressed={qr === !!i}
            onClick={() => {
              if (qr !== !!i) {
                dismiss()
                tab(!!i)
                report('')
                set(null)
              }
            }}
          >
            {i ? <QrCode /> : <Link2 />}
            {text}
          </button>
        ))}
      </div>
      {item ? (
        <div className="created" aria-live="polite">
          <h3>
            <Check />
            {item.direct
              ? 'Your YouTube link is ready'
              : item.onlyQR
                ? 'Your QR code is ready'
                : item.short.length < item.originalLength
                  ? 'Your short link is ready'
                  : 'Your redirect is ready'}
          </h3>
          {!item.onlyQR && <LengthResult item={item} />}
          {!item.onlyQR && <ShortLinkRow value={item.short} />}
          <QrPreview value={item.short} download />
          <button type="button" onClick={reset}>
            {qr ? 'Create another code' : 'Shorten another link'} <ArrowRight />
          </button>
        </div>
      ) : (
        <form onSubmit={submit} onChange={dismiss}>
          <label htmlFor="longurl">Destination URL</label>
          <div className="url-input">
            <Link2 />
            <input
              id="longurl"
              ref={input}
              aria-label="Long URL"
              autoComplete="url"
              required
              inputMode="url"
              placeholder="Paste your long URL here"
              value={url}
              onChange={(e) => change(e.target.value)}
            />
            <button
              type="button"
              className="icon"
              title="Paste URL"
              aria-label="Paste URL"
              onClick={paste}
            >
              <Clipboard />
            </button>
          </div>
          {!qr && (
            <>
              <button
                type="button"
                aria-expanded={custom}
                className="custom-open"
                onClick={() => {
                  dismiss()
                  expand(!custom)
                }}
              >
                <PenLine />
                Custom alias <span>(optional)</span>
                <ChevronDown />
              </button>
              {custom && (
                <div className="alias-field">
                  <input
                    value={alias}
                    onChange={(e) => name(e.target.value)}
                    aria-label="Custom alias"
                    placeholder="your-alias"
                    minLength="3"
                    maxLength="40"
                    pattern="[A-Za-z0-9][A-Za-z0-9_\-]{2,39}"
                    title="3–40 letters, numbers, underscores or hyphens. Start with a letter or number."
                  />
                  {!user && <small>Log in to reserve a custom alias.</small>}
                </div>
              )}
            </>
          )}
          {video && (
            <label className="video-choice">
              <input type="checkbox" checked={!track} onChange={(e) => setTrack(!e.target.checked)} />
              Use YouTube’s short link (youtu.be)
            </label>
          )}
          <LengthNotice notice={notice} />
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary action" disabled={busy || loading}>
            {busy
              ? 'Shortening…'
              : qr
                ? 'Generate QR code'
                : custom && alias && !user
                  ? 'Log in to customize'
                  : notice
                    ? 'Create redirect anyway'
                    : 'Shorten link'}
            <ArrowRight />
          </button>
          <div className="note">
            {qr ? (
              <>
                <ShieldCheck />
                Generated privately on your device
              </>
            ) : direct ? (
              <>Direct link · No Lynvo tracking or expiry</>
            ) : user ? (
              <>
                <ShieldCheck />
                Saved to your dashboard
              </>
            ) : (
              <>
                <Clock3 />
                Guest links expire in 24 hours
              </>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
function Recent({ tick }) {
  const { user } = useApp()
  const [n, refresh] = useState(0)
  const { data: item } = useData('recent', tick + n)
  useEffect(() => {
    const focus = () => refresh((k) => k + 1)
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [])
  if (!item) return null
  return (
    <div className="latest box">
      <div className="between">
        <h3>Latest link</h3>
        <button className="icon" onClick={() => refresh((k) => k + 1)} aria-label="Refresh clicks">
          <RefreshCw />
        </button>
      </div>
      <div className="latest-row">
        <div className="min-w-0">
          <div className="row">
            <a className="truncate" href={item.short} target="_blank" rel="noreferrer">
              {item.short}
            </a>
            <CopyLink value={item.short} />
          </div>
          <p className="truncate">{item.url}</p>
        </div>
        <span className={'status ' + item.status}>{item.status}</span>
        <span className="row">
          <MousePointerClick />
          {clickCount(item.clicks)}
        </span>
        <Link to={'/qr?url=' + encodeURIComponent(item.short)}>
          <QrPreview value={item.short} />
        </Link>
        {user && (
          <Link className="secondary" to={'/analytics/' + item.id}>
            Analytics <ArrowUpRight />
          </Link>
        )}
      </div>
    </div>
  )
}
const features = [
  [
    'Smart URL shortening',
    'Turn a long URL into a short link you can share anywhere.',
    '/#shorten',
    Link2,
  ],
  [
    'Click analytics',
    'See which channels and devices bring people to your links.',
    '/analytics',
    ChartNoAxesCombined,
  ],
  ['Custom aliases', 'Pick an address people can read and remember.', '/create', PenLine],
  [
    'Dynamic QR codes',
    'Change a short link’s destination without reprinting its QR code.',
    '/qr',
    QrCode,
  ],
  ['Link expiration', 'Set an end date or pause a link whenever you need to.', '/create', Clock3],
  ['Secure link management', 'Manage destinations and access from your account.', '/links', LockKeyhole],
]
function Art({ index }) {
  return (
    <div className={'art art-' + index} aria-hidden="true">
      {index === 0 ? (
        <>
          <div className="url-sample">
            <Chain />
            example.com/products/summer-collection
          </div>
          <div className="sample">
            <Link2 />
            /r/summer <Copy />
          </div>
        </>
      ) : index === 1 ? (
        <div className="bars">
          {[22, 30, 25, 40, 54, 38, 55, 68, 58, 79, 92, 73, 96].map((v, i) => (
            <i key={i} style={{ height: v + '%' }} />
          ))}
        </div>
      ) : index === 2 ? (
        <div className="sample">
          <Link2 />
          /r/<b>launch</b>
          <Check />
        </div>
      ) : index === 3 ? (
        <div className="code">
          <QrPreview value={window.location.origin} />
        </div>
      ) : index === 4 ? (
        <div className="sample">
          <Clock3 />
          Expires <b>Tomorrow</b>
        </div>
      ) : (
        <div className="orbit">
          <ShieldCheck />
        </div>
      )}
    </div>
  )
}
export default function Home() {
  const loc = useLocation(),
    { user } = useApp()
  const [tick, refresh] = useState(0)
  useEffect(() => {
    if (loc.hash) {
      const target = document.getElementById(loc.hash.slice(1))
      target?.scrollIntoView({ block: 'start' })
      if (loc.hash === '#shorten') document.getElementById('longurl')?.focus({ preventScroll: true })
    }
  }, [loc])
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <Landscape />
          <div className="hero-body">
            <div className="intro">
              <h1>
                Make every
                <br />
                <span>
                  link count<span className="dot">.</span>
                </span>
              </h1>
              <p>
                Shorten URLs, create smart QR codes, and discover how your audience connects with your
                content.
              </p>
              <div className="benefits">
                <span>
                  <Check />
                  Free to use
                </span>
                <span>
                  <Check />
                  No sign-up required
                </span>
              </div>
            </div>
            <Shortener onCreate={() => refresh((i) => i + 1)} />
          </div>
        </section>
        <Recent tick={tick} />
        <section id="features">
          <div className="feat-title">
            <h2>
              More than a short link<span className="dot">.</span>
            </h2>
          </div>
          <div className="feature-grid">
            {features.map(([title, description, url, Icon], i) => (
              <Link className="feature" key={url + title} to={url}>
                <Art index={i} />
                <h3>
                  <Icon />
                  {title}
                  <ArrowUpRight />
                </h3>
                <p>{description}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="how">
          <h2>
            From long to powerful<span className="dot">.</span>
          </h2>
          <ol>
            {[
              'Paste your URL',
              'Create your short link',
              'Share it anywhere',
              'Understand your clicks',
            ].map((step, i) => (
              <li key={step}>
                <span>0{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </section>
        <section className="cta">
          <h2>Your next great connection starts here.</h2>
          <div className="center flex-wrap gap-5">
            <Link className="primary" to={user ? '/dashboard' : '/register'}>
              {user ? 'Open dashboard' : 'Get started free'}
              <ArrowRight />
            </Link>
            <Link className="direct" to="/#shorten">
              Shorten a link <ArrowUpRight />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
