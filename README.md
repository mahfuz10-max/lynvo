# lynvo.

Small links. Smarter connections.

Lynvo is a self-hosted URL shortener built with React, Vite, Tailwind CSS, Express, Mongoose and MongoDB. Recharts renders traffic reports. QR generation happens in the browser. Manrope and Inter are bundled locally.

Developed by **Mustafizur Rahman Mahfuz** · [Portfolio](https://itsmahfuz.site) · [GitHub](https://github.com/mahfuz10-max)

**Live demo:** [lynvo-peach.vercel.app](https://lynvo-peach.vercel.app)

## Tech stack

- **Frontend:** React, Vite and Tailwind CSS
- **Backend:** Express with Mongoose
- **Database:** MongoDB
- **Charts and QR codes:** Recharts and browser-generated QR PNGs

## Screenshots

| Home — shorten a link | Features |
| --- | --- |
| ![Lynvo home page in light mode](docs/screenshots/01-hero-light.png) | ![Lynvo features in light mode](docs/screenshots/02-features-light.png) |
| **Dashboard — manage your links** | **Analytics — dark mode** |
| ![Lynvo dashboard in light mode](docs/screenshots/03-dashboard-light.png) | ![Lynvo analytics in dark mode](docs/screenshots/04-analytics-dark.png) |

## Features

- **URL shortener** — turn long links into short, shareable ones, as a guest or with an account
- **Custom aliases** — choose your own short path, e.g. `/r/portfolio`
- **QR codes** — generate and download a 1024 × 1024 PNG for any link
- **Click analytics** — total clicks, traffic over time, top referring sites and device breakdown
- **Link expiration** — set links to stop working after a chosen date and time
- **Dashboard** — edit destinations, pause or resume links, and delete them anytime
- **YouTube shortcut** — supported YouTube videos can use a direct `youtu.be` link
- **Dark mode** — light and dark themes across the whole app
- **Guest links** — shorten without signing up; guest links expire after 24 hours

## Run locally without an Atlas account

Use Node.js 22.13 or newer with npm on a machine supported by MongoDB. From the project directory run

```sh
npm ci
npm run local
```

Open http://localhost:3000 using that exact hostname. This command builds the app and runs it on loopback with a single-node MongoDB replica set. The first launch downloads a MongoDB binary. Keep ports 3000 and 37127 available. The local database and random signing secret live in .local/. Use Ctrl+C for a clean shutdown. Keep this directory private. This convenience runner is for development only.


```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Never put server secrets in VITE_ variables or in the repository. Local configuration is ignored by Git. Use npm ci to reproduce the committed lockfile. Run npm audit and review dependency licenses before launch.

## Account administration

Register an account, verify the exact user record and its owner in MongoDB, then run the following from a trusted terminal with .env pointing to that database. Replace USER_OBJECT_ID with the account's MongoDB ID. No user can self-select an admin role.

```sh
npm run admin -- USER_OBJECT_ID admin
npm run admin -- USER_OBJECT_ID user
```

The first command promotes and the second revokes. Each invalidates existing sessions for the target. Log in again. The admin dashboard can pause or restore any link. Admin-blocked destinations cannot be edited or re-enabled by the owner. Registration does not verify email ownership. Confirm identity independently before promoting anyone.

## User flows

- Guests can create five random links per UTC day per rate-limit identity. They expire after 24 hours and stay separate from accounts. An HTTP-only cookie grants the current browser a 24-hour preview of its latest guest link.
- Accounts get up to 100 creations per hour, custom aliases and optional expiration. Aliases are lowercased and permanent. Owners may edit destinations, titles and expiration, pause or resume links, or delete them.
- A redirect is a GET of a six-character path such as `/7k3m2z` or an alias under `/r/ALIAS`. Existing `/r/` links still resolve. It returns 302 and disables caching. A HEAD check does not count. Redirect requests, including repeat visits and automated traffic, count as clicks. A click does not prove the destination loaded.
- A transaction increments the link counter and, for a registered owner, writes a timestamp, referring hostname and approximate device category. Raw click events expire after 90 days via MongoDB TTL cleanup. All-time counters remain until deletion. Dates are grouped in UTC. Top sources show up to six hostnames.
- Expiration stops redirects immediately on the next request. Expired records remain until deletion. Deletion clears the destination, ownership and metrics, and reserves the alias to discourage takeover. Manage abandoned guest data under your retention policy.
- Generate a PNG for any web URL at /qr. Generating a code for a Lynvo link lets scans go through the redirect service.

## YouTube, portal and download URLs

- The home form offers a direct `youtu.be` link for supported YouTube videos, Shorts and live streams when it would save characters. The browser keeps playback time, playlist and index, and strips common share tracking parameters. This option makes no request to the Lynvo API. The copied text and QR code use the same direct URL.
- Clear the YouTube checkbox to use Lynvo analytics, expiration or link management. A custom alias also uses Lynvo. The dashboard creates managed links by default.
- Portal and download destinations can be up to 8,192 characters after URL serialization. Lynvo preserves the query string, including repeated keys and encoded signatures. Verify header size limits on your host. A destination may still require sign-in or expire independently. Treat a signed download link like a credential. Only share it with authorized recipients.
- Direct QR input accepts up to 2,048 characters. For a longer address, shorten it first and download the QR code from the result.

## Link length and a dedicated short domain

The automatic code adds seven characters to the HTTPS origin, including the slash. The creation form and API compare the complete URL against the trimmed input. For example, a 68-character origin produces a 75-character link. A 120-character destination saves 45 characters. A custom alias may change the length.

If a link would be the same length or longer, the server returns HTTP 422 with `code: "NOT_SHORTER"`, `originalLength` and `linkLength`. This uses no creation quota and saves nothing. The user can then choose **Create redirect anyway** for tracking. API clients can request that behavior with `allowLonger: true`.

To use a short domain while keeping the main app address:

1. Deploy to a public HTTPS host. Keep `APP_ORIGIN` set to the main app URL. Leave `SHORT_ORIGIN` empty initially.
2. Add the short domain or subdomain to the same production project and follow the host’s DNS instructions. Wait for a valid certificate. Serve the redirect routes directly on both domains. Avoid a blanket redirect to the main site and keep existing domains active for previously shared URLs.
3. Create a test link with a long destination. Request its path on the new domain with `curl -sS -D - -o /dev/null https://go.example.com/7k3m2z`, substituting your hostname and real code. Expect a 302 with the exact destination in Location. The GET counts as a click. Test a custom alias too.
4. Set `SHORT_ORIGIN=https://go.example.com` with your verified hostname, no path or trailing slash. Redeploy. Confirm the copied URL and decoded QR use the new host and open from a signed-out browser. The UI and authenticated API still run at `APP_ORIGIN`.

A private Cloud preview requires authentication. A short hostname alone cannot make that preview public.

## Test and release

```sh
npm run build
npm test
npx playwright install --with-deps chromium
npm run test:ui
```

The API tests and browser server use isolated temporary replica sets with MongoDB 8.0.12. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to an installed Chromium binary if the bundled browser is unavailable. No Atlas credentials are used in those tests. Browser tests exercise widths 360, 768 and 1440, both themes, registration, guest and custom shortening, link management, QR download and decoding, redirect tracking, password visibility, sidebar controls, editing, deletion and horizontal overflow. Inspect the captured screenshots under test-results. GitHub Actions is configured in .github/workflows/checks.yml. Do not ship until these checks pass and the provider-specific tests below have been run.

| Method | Path | Access |
| --- | --- | --- |
| GET | /api/recent | Latest link for current browser or account |
| GET | /api/session | Current account or null |
| POST | /api/register, /api/login, /api/logout | Same origin |
| PATCH | /api/profile | Account |
| POST | /api/links | Guest or account |
| GET | /api/links?q=&status=all&sort=newest&page=1&size=8 | Owner |
| GET, PATCH, DELETE | /api/links/:id | Owner |
| GET | /api/analytics?days=7&link=OPTIONAL_ID | Owner |
| GET | /api/admin/stats, /api/admin/links | Admin |
| PATCH | /api/admin/links/:id | Admin |
| GET, HEAD | /:code (digit followed by five lowercase letters or digits) | Public |
| GET, HEAD | /r/:alias | Public |

## Structure

- src/ contains route components, forms, responsive CSS and the original landscape illustration.
- shared/ contains destination length rules and YouTube URL handling.
- server/ contains shared Express routes, Mongoose models, authentication, quotas and CLI scripts.
- api/ and netlify/ contain hosting adapters.
- tests/ contains unit, API and browser suites.

## Hosting references

The Vercel handler supports both the original path and the function rewrite target. The Netlify handler uses custom paths and handles buffered request bodies. The local integration suite exercises both adapters with cookie sessions and redirects. These tests do not cover the hosting providers' gateways or an Atlas network policy.

- [Vercel rewrite rules and SPA fallback](https://vercel.com/docs/project-configuration/vercel-json#rewrites)
- [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)
- [Netlify function API](https://docs.netlify.com/build/functions/api/)
- [Netlify Lambda compatibility migration](https://docs.netlify.com/build/functions/lambda-compatibility/)
- [Netlify rewrite rules](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/)

## Contributing

Issues and pull requests are welcome. Please run `npm test` and `npm run build` before opening a pull request, and never commit `.env` files or secrets.

## License

MIT. See LICENSE.
