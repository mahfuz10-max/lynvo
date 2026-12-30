import { memo, useRef, useLayoutEffect } from 'react'

// Draw individual ridges, conifers and fine ripples. Keep the center open for the form.
export default memo(function Landscape() {
  const landscape = useRef(null)
  useLayoutEffect(() => {
    const node = landscape.current
    const sun = node.querySelector('ellipse')
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) {
        const radius = Math.min((50 * height) / 650, Math.max(22, width * 0.034))
        sun.setAttribute('rx', String((radius * 1600) / width))
        sun.setAttribute('cy', String(502 - (radius * 650) / height))
        sun.setAttribute('ry', String((radius * 650) / height))
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  let seed = 735
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const ridge = (n, left, right, y, amp, fill, trees) => {
    const points = []
    let needles = ''
    const step = trees ? 2 : 5
    for (let x = left; x <= right; x += step) {
      const t = (x - left) / (right - left)
      const side = left === 0 ? 1 - t : t
      const h =
        y +
        Math.max(0, 1 - side * 2) ** 2 * ((y > 510 ? Math.min(650, y + 26) : 502) - y) -
        amp *
          (side ** 1.2 +
            Math.min(1, side * 4) *
              (Math.sin(t * 7 + n) * 0.1 + Math.cos(t * 15 + n) * 0.045 + Math.sin(t * 36) * 0.015)) -
        rand() * 2
      points.push(x + ',' + h.toFixed(1))
      if (trees) {
        const size = (0.18 + rand() ** 3) * trees * (0.045 + side)
        const w = size * 0.14
        needles +=
          'M' +
          (x - w).toFixed(1) +
          ' ' +
          (h + 3).toFixed(1) +
          'l' +
          w.toFixed(1) +
          ' -' +
          size.toFixed(1) +
          ' ' +
          w.toFixed(1) +
          ' ' +
          size.toFixed(1) +
          'z'
      }
    }
    const shore = y > 510 ? Math.min(650, y + 26) : 502
    return (
      <g fill={fill}>
        <path
          d={'M' + left + ' ' + shore + ' L' + points.join(' ') + ' L' + right + ' ' + shore + 'Z'}
        />
        <path d={needles} />
      </g>
    )
  }
  return (
    <svg
      className="land"
      ref={landscape}
      viewBox="0 0 1600 650"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--paper)" />
          <stop offset=".55" stopColor="var(--haze)" />
          <stop offset="1" stopColor="var(--peach)" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="var(--lake)" />
          <stop offset="1" stopColor="var(--mist)" />
        </linearGradient>
        <radialGradient id="sunlight">
          <stop stopColor="#ffab78" stopOpacity=".33" />
          <stop offset="1" stopColor="#ffcc8c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fa956e" />
          <stop offset="1" stopColor="#ffc8a0" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" stitchTiles="stitch" />
        </filter>
      </defs>
      <path fill="url(#sky)" d="M0 0H1600V650H0Z" />
      <circle cx="795" cy="441" r="272" fill="url(#sunlight)" />
      <ellipse cx="795" cy="452" rx="50" ry="50" fill="url(#sun)" />
      <g opacity=".62" stroke="#ffe3c7" strokeLinecap="round">
        {[...Array(21)].map((_, i) => (
          <path
            key={i}
            d={'M' + (665 + rand() * 235) + ' ' + (444 + rand() * 59) + 'h' + rand() * 110}
            strokeWidth={rand() * 4}
          />
        ))}
      </g>
      <g stroke="var(--pine)" strokeWidth="2.6" fill="none" strokeLinecap="round">
        {[
          [662, 400, 1.2],
          [704, 376, 0.83],
          [724, 411, 0.64],
          [618, 431, 0.52],
          [910, 449, 0.54],
        ].map(([x, y, s]) => (
          <path
            key={x}
            transform={'translate(' + x + ' ' + y + ') scale(' + s + ') rotate(-11)'}
            d="M-12 -6Q-4 -6 0 1 Q3 -5 11 -6"
          />
        ))}
      </g>
      {ridge(2, 0, 710, 473, 174, 'var(--mist)', 0)}
      {ridge(3, 914, 1600, 472, 139, 'var(--mist)', 0)}
      {ridge(4, 0, 592, 482, 153, 'var(--far)', 8)}
      {ridge(2, 1030, 1600, 486, 132, 'var(--far)', 9)}
      {ridge(1, 0, 509, 493, 111, 'var(--mid)', 17)}
      {ridge(4, 1110, 1600, 497, 100, 'var(--mid)', 18)}
      <path fill="url(#water)" d="M0 502H1600V650H0Z" />
      <g strokeLinecap="round">
        {Array.from({ length: 160 }, (_, i) => (
          <path
            key={i}
            stroke={i % 3 ? 'var(--paper)' : 'var(--mid)'}
            opacity={0.15 + rand() * 0.32}
            d={'M' + rand() * 1570 + ' ' + (503 + rand() * 147) + 'h' + (6 + rand() * 48)}
            strokeWidth={rand() * 2.3}
          />
        ))}
      </g>
      <path fill="var(--pine)" d="M0 520L320 546 654 650H0ZM1600 513L1300 558 990 650H1600Z" />
      {ridge(4, 0, 408, 536, 113, 'var(--near)', 55)}
      {ridge(1, 1238, 1600, 537, 95, 'var(--near)', 54)}
      <path fill="var(--near)" d="M0 540Q319 506 685 650H0ZM1600 528Q1237 528 966 650H1600Z" />
      {ridge(1, 0, 302, 616, 103, 'var(--pine)', 116)}
      {ridge(4, 1298, 1600, 611, 112, 'var(--pine)', 134)}
      <path fill="var(--pine)" d="M0 592Q293 564 553 650H0ZM1600 572Q1340 583 1120 650H1600Z" />
      <path
        filter="url(#grain)"
        opacity=".115"
        style={{ mixBlendMode: 'multiply' }}
        d="M0 0H1600V650H0Z"
      />
    </svg>
  )
})
