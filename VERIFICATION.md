# Local verification

Validated with Node 24, MongoDB 8.0.12, Chromium, and the production Vite build.

| Check | Result |
| --- | --- |
| npm run build | Passed |
| npm test | 13 passed |
| npm run test:ui | 9 passed |
| npm audit | 0 known vulnerabilities reported at verification |
| Desktop, tablet and mobile | Screenshots inspected at 1440, 768 and 360 pixels, plus a 390-pixel landing page |
| Database persistence | Link retrieved after restarting a disk-backed local replica set |
| Host adapters | Local Vercel and Netlify request, session and redirect checks passed |

With a test origin matching the 68-character Cloud origin, a 120-character destination produced a 75-character URL and a 302 to the original. An equal-length input was declined. A separate test using a 15-character HTTPS origin produced a 22-character URL. These tests use local requests and do not verify public DNS.

The mobile browser test copied a 33-character YouTube link from a 57-character source, retaining the 90-second start time without submitting it to the API. Redirect tests verified the full Location header for a portal URL and an 8,192-character signed download fixture. An oversized URL was rejected. These checks used test URLs and did not fetch a file or play a video.

The clipboard tests paste the copied value into a separate input, compare it with the QR payload, and check that an embedded browser can fall back to a selected short URL when automatic copying is unavailable. The browser flows create actual accounts, shorten URLs, validate redirects, read activity, edit and delete links, toggle themes and decode downloaded QR images. The API suite also covers guest limits, expired links, multiple concurrent clicks, password changes, admin moderation, cross-account restrictions, pagination, sorting and origin enforcement.

## Production checks remaining

No live Atlas cluster, GitHub repository or hosting project was connected during verification. The Cloud preview runs on a private origin using a local MongoDB instance. Complete the provider checks in README.md against the final public HTTPS domain. Traffic to the preview requires workspace access. A public domain is required for links and QR codes intended for outside visitors.
