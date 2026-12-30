import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ResponsiveContainer, AreaChart, Area, Tooltip, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowLeft } from 'lucide-react'
import { useData, Load, clickCount } from './shared'
import { Metrics, Links } from './Links'
function Ranking({ title, rows, total }) {
  return (
    <section className="box">
      <h3>{title}</h3>
      {!rows.length ? (
        <p className="mt-4">No traffic in this period.</p>
      ) : (
        rows.map((row) => (
          <div className="rank" key={row._id}>
            <div className="between">
              <span className="truncate">{row._id}</span>
              <b>{row.count}</b>
            </div>
            <div>
              <i style={{ width: (100 * row.count) / total + '%' }} />
            </div>
          </div>
        ))
      )}
    </section>
  )
}
export default function Analytics({ overview }) {
  const { id } = useParams()
  const [days, set] = useState(7)
  const { data, error } = useData('analytics?days=' + days + (id ? '&link=' + id : ''))
  const { data: link } = useData(id ? 'links/' + id : null)
  const total = data?.daily.reduce((n, row) => n + row.clicks, 0)
  return (
    <>
      {id && (
        <Link className="back" to="/links">
          <ArrowLeft />
          My links
        </Link>
      )}
      <div className="between heading">
        <h1>{overview ? 'Dashboard' : id ? 'Link analytics' : 'Analytics'}</h1>
        <select aria-label="Date range" value={days} onChange={(e) => set(+e.target.value)}>
          {[7, 30, 90].map((v) => (
            <option key={v} value={v}>
              Last {v} days
            </option>
          ))}
        </select>
      </div>
      {link && <p className="mb-5 break-all">{link.short}</p>}
      {data ? (
        <>
          <Metrics
            values={
              id
                ? [
                    ['Total clicks', data.clicks],
                    ['Last ' + days + ' days', total],
                    ['Status', link?.status || '…'],
                  ]
                : [
                    ['Total clicks', data.clicks],
                    ['Total links', data.total],
                    ['Active links', data.active],
                    ['Expired links', data.expired],
                  ]
            }
          />
          <section className="box chart">
            <div className="between mb-6">
              <h2>Click activity</h2>
              <span className="muted">{clickCount(total)} · UTC</span>
            </div>
            <div className="graph">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily} margin={{ top: 6, left: -17, bottom: 0, right: 14 }}>
                  <defs>
                    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F28C60" stopOpacity=".5" />
                      <stop offset="100%" stopColor="#F28C60" stopOpacity=".02" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="4 4" />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: 'var(--muted)' }}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    minTickGap={24}
                    tickFormatter={(v) => v.slice(5)}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'var(--muted)' }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    domain={[0, (max) => Math.max(1, max)]}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    strokeWidth={3}
                    dataKey="clicks"
                    name="Clicks"
                    fill="url(#fade)"
                    stroke="#F28C60"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {!total && (
              <p className="text-center mt-4 text-sm">
                Clicks will appear here when someone follows a link.
              </p>
            )}
          </section>
          {!overview && (
            <div className="rank-grid">
              <Ranking title="Top sources" rows={data.sources} total={total} />
              <Ranking title="Devices" rows={data.devices} total={total} />
            </div>
          )}
        </>
      ) : (
        <Load error={error} />
      )}
      {overview && <Links recent />}
    </>
  )
}
