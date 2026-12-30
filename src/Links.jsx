import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Pause,
  Play,
  ChartNoAxesCombined,
  Search,
  Pencil,
  Trash2,
  QrCode,
  ArrowRight,
  Link2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Load, api, useApp, useData, clickCount, CopyLink } from './shared'
export function Metrics({ values }) {
  return (
    <div className={'metrics ' + (values.length === 4 ? 'four' : '')}>
      {values.map(([text, value]) => (
        <div key={text} className="box">
          <span>{text}</span>
          <b>{value.toLocaleString()}</b>
        </div>
      ))}
    </div>
  )
}
export function Admin() {
  const [tick, refresh] = useState(0)
  const { data, error } = useData('admin/stats', tick)
  return (
    <>
      <h1>Admin dashboard</h1>
      {data ? (
        <Metrics
          values={[
            ['Users', data.users],
            ['Links', data.links],
            ['Clicks', data.clicks],
          ]}
        />
      ) : (
        <Load error={error} />
      )}
      <Links admin changed={() => refresh((n) => n + 1)} />
    </>
  )
}
export function Links({ recent = false, admin = false, changed }) {
  const [query, search] = useState(''),
    [q, set] = useState(''),
    [page, move] = useState(1),
    [status, filter] = useState('all'),
    [tick, refresh] = useState(0),
    [busy, wait] = useState(false)
  const [sort, order] = useState('newest'),
    [pending, choose] = useState(null)
  const dialog = useRef(null)
  const { notify } = useApp()
  useEffect(() => {
    const t = setTimeout(() => {
      move(1)
      set(query)
    }, 260)
    return () => clearTimeout(t)
  }, [query])
  const path = admin ? 'admin/links' : 'links'
  const { data, error } = useData(
    path + '?' + new URLSearchParams({ q, page, status, sort, size: recent ? 4 : 8 }),
    tick,
  )
  useEffect(() => {
    if (data && page > Math.max(1, data.pages)) move(Math.max(1, data.pages))
  }, [data, page])
  async function edit(item, remove = false) {
    if (remove) dialog.current.close()
    wait(true)
    try {
      await api(
        path + '/' + item.id,
        remove ? 'DELETE' : 'PATCH',
        remove ? {} : { active: !item.active },
      )
      notify(remove ? 'Link deleted' : item.active ? 'Link paused' : 'Link activated')
      refresh((t) => t + 1)
      changed?.()
    } catch (e) {
      notify(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <section className="link-section">
      {recent ? (
        <div className="between mb-4">
          <h2>Recent links</h2>
          <Link className="back" to="/links">
            View all <ArrowRight />
          </Link>
        </div>
      ) : (
        <>
          {admin ? <h2 className="mb-5">Manage all links</h2> : <h1>My links</h1>}
          <div className="filters">
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search links"
                placeholder="Search links"
                value={query}
                maxLength={100}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Sort links"
              value={sort}
              onChange={(e) => {
                order(e.target.value)
                move(1)
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="clicks">Most clicks</option>
              <option value="name">Alias A–Z</option>
            </select>
            <select
              aria-label="Filter links"
              value={status}
              onChange={(e) => {
                filter(e.target.value)
                move(1)
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="expired">Expired</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
        </>
      )}
      <div className="box list">
        {!data ? (
          <Load error={error} />
        ) : data.items.length ? (
          data.items.map((item) => (
            <div key={item.id} className="record">
              <div className="min-w-0">
                <div className="row">
                  <a
                    className="truncate"
                    title={item.short}
                    href={item.short}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.title || item.short.split('://')[1]}
                  </a>
                  <CopyLink value={item.short} />
                </div>
                <div className="truncate muted" title={item.url}>
                  {item.url}
                </div>
                {item.expiresAt && (
                  <small>
                    {item.status === 'expired' ? 'Expired' : 'Expires'}{' '}
                    {new Date(item.expiresAt).toLocaleString()}
                  </small>
                )}
              </div>
              <span className={'status ' + item.status}>{item.status}</span>
              <span className="clicks">{clickCount(item.clicks)}</span>
              <div className="actions">
                {!admin && (
                  <>
                    <Link
                      className="icon"
                      title="Analytics"
                      aria-label="Link analytics"
                      to={'/analytics/' + item.id}
                    >
                      <ChartNoAxesCombined />
                    </Link>
                    <Link
                      className="icon"
                      title="QR code"
                      aria-label="QR code"
                      to={'/qr?url=' + encodeURIComponent(item.short)}
                    >
                      <QrCode />
                    </Link>
                  </>
                )}
                {!recent && (
                  <>
                    {!admin && !item.blocked && (
                      <Link
                        to={'/links/' + item.id + '/edit'}
                        className="icon"
                        aria-label="Edit link"
                        title="Edit"
                      >
                        <Pencil />
                      </Link>
                    )}
                    {(admin || !item.blocked) && (
                      <button
                        disabled={busy}
                        className="icon"
                        aria-label={item.active ? 'Pause' : 'Activate'}
                        title={item.active ? 'Pause' : 'Activate'}
                        onClick={() => edit(item)}
                      >
                        {item.active ? <Pause /> : <Play />}
                      </button>
                    )}
                    {!admin && (
                      <button
                        disabled={busy}
                        className="icon"
                        aria-label="Delete"
                        title="Delete"
                        onClick={() => {
                          choose(item)
                          dialog.current.showModal()
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="no-links">
            <Link2 />
            <h3>{q || status !== 'all' ? 'No matching links' : 'No links yet'}</h3>
            {!admin && !q && status === 'all' && (
              <Link className="secondary" to="/create">
                Create your first link <ArrowRight />
              </Link>
            )}
          </div>
        )}
      </div>
      {!recent && data?.pages > 1 && (
        <div className="center gap-4 my-5">
          <button
            className="icon"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => move(page - 1)}
          >
            <ChevronLeft />
          </button>
          {page} of {data.pages}
          <button
            className="icon"
            aria-label="Next page"
            disabled={page >= data.pages}
            onClick={() => move(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <dialog ref={dialog} className="box confirm" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this link?</h2>
        <p className="my-4 break-all">{pending?.short}</p>
        <p>Deleting this link permanently removes its destination and click history.</p>
        <div className="row mt-6 justify-end">
          <button className="secondary" onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button className="primary" onClick={() => edit(pending, true)}>
            Delete link
          </button>
        </div>
      </dialog>
    </section>
  )
}
