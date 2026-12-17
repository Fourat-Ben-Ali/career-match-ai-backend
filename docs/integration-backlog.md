# CareerMatch backend delivery backlog

This is the API implementation plan for the [open project work](../../remaining-backlog.md). Earlier integrated features remain in the [original inventory](../../backend-backlog.md). Status refers to verified behavior, with provider and deployment dependencies called out separately.

| ID | API work and dependencies | Frontend integration | Acceptance test | State |
|---|---|---|---|---|
| R01 | Configure existing recovery mail transport | Forgot and reset password | Controlled inbox delivery and recovery | Deferred by owner |
| R02–03 | Private CV text extraction and corrections | CV review and selective import | No duplicates, private ownership, unsupported input | Verified previously |
| R04 | Paginate and filter GET /opportunities, owner bookmarks and location facets | Catalog, details, resume and application routes | Find and reopen a role beyond 50, including bookmarked-only search | Integrated · tested page 11 and saved-only retrieval |
| R05 | Sync a public Greenhouse board, track provenance, retire missing jobs | Discovery and external listing links | Refresh twice, handle provider failures and unknown salaries | Integrated · two refreshes of 320 live postings |
| R06 | Durable scheduled and manual discovery, status and cancellation | Sources, schedule, latest result and retry | Survives closing the browser, deduplicates intervals, limits retries | Integrated · schedule, retries and cancellation |
| R07–08 | Local structured Ollama service and CV suggestions | Per-request consent and review | Quota, source checks and manual fallback | Verified previously |
| R09 | POST /ai/fit with source-checked profile evidence | Detail view beside preference score | Missing skills remain unverified, changed profile invalidates results | Integrated · exact skill evidence and local priority suggestion |
| R10 | Private resume versions, AI-assisted tailoring, explicit approval | Resume Builder editor, history, comparison and restore | Restoring preserves prior versions, access restricted by owner | Integrated · versions, comparison and restore |
| R11 | Isolated LaTeX renderer for approved versions | PDF preview and download | Built-ins, compatible custom sources, invalid templates and timeouts | Integrated · built-ins and compatible personal templates |
| R12 | Link existing CV or approved version to manual tracker entry | Review, employer link and record submission | Opening a link sends nothing. Manual recording names the chosen version | Integrated · manual confirmation and duplicate protection |
| R13 | Provider sandbox adapter, idempotency and receipt tracking | Explicit confirmation of answers, recipient and attachment | Sandbox success, rejection, ambiguity and duplicate prevention | Local rehearsal only · external adapter pending employer authorization and sandbox access |
| R14 | Email digest and opt-out after R01 and R06 | Notification settings | Verify sender and unsubscribe in test inbox | Deferred by owner |
| R15 | Honor saved locale and enforce private data access | English/French UI and formatting, explain privacy | Persist language across login and deny cross-user access | Partial · navigation and account settings localized, remaining forms and validation in English |
| R16 | Route-specific fetches and retry behavior | Lazy routes with independent loading and error states | Dashboard survives template outage, initial bundle under 500 kB | Verified · 395.70 kB initial JS chunk and simulated template outage |
| R17 | Local page OCR on scanned and mixed documents | CV progress, cancel, review and import | No duplicate text, cancellation preserves saved profile | Integrated · mixed PDF, cancellation and retry verified |

## Release checks

Run migrations against both empty and upgraded PostgreSQL databases, verify API ownership, run unit and integration tests, build both applications, lint the frontend and exercise main flows in a browser. Keep employer submissions disabled until explicitly configured and confirmed. Do not send test applications to real employers.

## Verification notes

- Run `npm test -- --runInBand` in the backend. Run migrations and `npm run test:e2e` only with DATABASE_URL and TEST_DATABASE_URL pointing to the same fresh disposable database. The tests insert fixture jobs and replace the public catalog there.
- Frontend checks use `npm run build` and `npm run lint`. Edge checks covered skill comparison, saved drafts, approval, restore, PDF preview, local rehearsal, manual tracker entry, reload of French settings and isolation of a failed template request.
- Live checks used Canonical's public Greenhouse board and the local Qwen3 1.7B model. No employer application was sent. Sandbox receipts are generated locally. They cannot establish employer delivery or support provider reconciliation.
- The renderer accepted accented text, escaped punctuation, long sections and compatible personal templates. Invalid input was rejected. The hard timeout remains to be exercised. OCR skips pages with existing searchable text, including hybrid pages with a text header and an image body.
- Before broader deployment, isolate the compiler from the API host, test worker recovery across process restarts, complete French translation and arrange authorized employer sandbox testing. SMTP remains deferred.
