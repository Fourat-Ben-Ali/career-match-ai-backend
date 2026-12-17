# CareerMatch · Finding jobs in Tunisia

Delivery backlog · 17 December 2026

## Sprint 1 delivery

TN01–TN06 implemented for the first three employer boards. The search area can be saved in Preferences or selected temporarily in Discovery and Opportunities. Existing accounts keep their previous preferences. Cities affect ranking and the location dropdown can narrow the catalog. Full governorate normalization is still pending.

- [Browse local jobs](http://localhost:5173/app/opportunities?market=tn) · [Remote jobs tagged Tunisia](http://localhost:5173/app/opportunities?market=tn-remote) · [Discovery](http://localhost:5173/app/discovery?market=tn)
- SmartRecruiters board IDs are Devoteam, SopraSteria1 and Inetum2. The connector uses public company postings filtered by country, paginates, checks the detail record, retains the source URL and only retires jobs on fully refreshed boards. Remote location tags describe the posting and do not guarantee work authorization.
- Refreshes in the API and browser returned 85 listings across the three boards. Of these, 69 were local or hybrid and 16 were remote. No local title matched the embedded engineering example. Counts change as employers update listings. ACTIA and Keejob are external links only.
- Tests covered language and partial title matching, separation of local and uncertain remote eligibility, saved filter reload, a live refresh, and opening a posting. Backend unit suite passed 20 tests. Frontend build and targeted lint passed.
- TN07, TN08 and TN10 have initial support. Remaining work includes embedded-specific employer feeds, richer skill evidence, cross-board deduplication, TND and local contracts, alerts, scale testing and persistent browser automation.

**Goal** — From [Discovery](http://localhost:5173/app/discovery), find genuine jobs in Tunisia using saved preferences. Start with embedded software engineering across the country. Let candidates narrow by city or expand to remote opportunities separately. Keep the existing international catalog available.

**Baseline** — The local audit found 320 live listings from one employer. All lacked a known contract type and salary. The six previous embedded title matches were global search results. None was verified as a Tunisia match. A refresh count measures catalog activity, not personal results.

## Sprint 1 · Reliable Tunisia results

| ID | Priority | Deliverable | Acceptance check |
|---|---|---|---|
| TN01 | P0 | Add a Tunisia scope to saved preferences and search. Store country code TN independently of optional governorates and cities. Keep existing preferences unchanged until saved. | Selecting Tunisia with no city covers the whole country. Reload and sign in again. The scope persists and other accounts keep their own choices. |
| TN02 | P0 | Verify source access and implement the first employer connector. Record employer ID, access method, allowed fields, pagination, update limits and original URL. | Fetch a current Tunisia listing from an approved source, open the original and compare title, company and location. If no live listing exists, mark live validation pending. |
| TN03 | P0 | Normalize location evidence per posting. Preserve the source wording. Support Tunisia, Tunisie, تونس and structured TN codes. Distinguish Tunis city from the country. | Tunis, Ariana, Ben Arous, Manouba, Sousse, Sfax and Bizerte fixtures resolve correctly. A company with a Tunis office and a Paris-only vacancy is excluded. |
| TN04 | P0 | Separate local jobs, remote jobs explicitly open to Tunisia, and remote jobs with unclear eligibility. Show the source evidence on each card. | Tunisia-only results exclude generic EMEA, Africa and worldwide listings. Broader remote results require a separate choice. Explicit country exclusions win. |
| TN05 | P0 | Apply one search rule to the discovery preview, count, full results and job details. Use saved titles as alternatives. Rank by other preferences and clearly identify strict filters. | For the same data and filters, the count equals the total across pages. Changing preferences refreshes the results. Missing contract or salary data is labeled unknown and does not lower fit. |
| TN06 | P0 | Replace the single zero-result state with actionable explanations. Show source status, last successful refresh, local listings and title matches separately. | Distinguish no local supply, no title match, restrictive filters and source failure. Offer retry, clear filters or broaden location. Never insert sample jobs or silently expand the country. |

### Source investigation for TN02

1. Start with the [SmartRecruiters Posting API](https://developers.smartrecruiters.com/reference/v1listpostings). Check employer identifiers against published listings such as [Devoteam](https://jobs.smartrecruiters.com/Devoteam/744000093710110-lead-developpeur-android). Verify current Tunisia coverage before enabling a board. This endpoint is company-specific.
2. Evaluate [Keejob industrial computing](https://www.keejob.com/offres-emploi/metiers/recrutement-informatique-multimedia-ingenieur-en-informatique-industrielle/) and [ANETI](https://emploi.nat.tn/) for local coverage. Confirm a permitted feed, API or partnership before importing. Otherwise provide clearly labeled search links. Links do not count as imported vacancies.
3. Prioritize direct career boards for embedded, automotive, semiconductor and industrial employers. Keep Canonical as a separate source. SmartRecruiters is connected for the three boards listed above.

## Sprint 2 · Embedded engineering and local job data

| ID | Priority | Deliverable | Acceptance check |
|---|---|---|---|
| TN07 | P1 | Expand English and French role matching. Include embedded software, firmware, logiciel embarqué and systèmes embarqués. Respect the adjacent-title preference. | The saved phrase “Embeded Software En” finds “Ingénieur logiciel embarqué”. A sales manager selling embedded products is excluded. Show the reason for related matches. |
| TN08 | P1 | Extract embedded skills from listing evidence. Include C, C++, STM32, ARM, RTOS, AUTOSAR, CAN, LIN, SPI, UART, I²C and Yocto. | Separate required and preferred skills. Avoid matching C inside other words or English “can” as the CAN bus. Link each claim to a source excerpt. |
| TN09 | P1 | Support local contract labels and Tunisian dinars in backend validation, forms, filters and cards. Preserve CDI, CDD, CIVP, stage and PFE separately from work hours. | A monthly TND salary retains its period and gross or net label when supplied. No implicit currency conversion. A CDI is not automatically classified as full-time. |
| TN10 | P1 | Add a second independent employer source and isolate refreshes by provider and board. Deduplicate by stable source ID, then confirmed employer requisition or canonical URL. | Repeat imports create no duplicates. One failed or incomplete feed cannot retire another employer’s jobs. Preserve distinct openings with identical titles. |

## Sprint 3 · Alerts and release checks

- **TN11 · P2** — Schedule discovery in Africa/Tunis using the existing worker. Show new matches since the last successful run and notify in-app once per new vacancy. Respect opt-out and never send email.
- **TN12 · P2** — Add database-backed country filtering and pagination, indexes, provider error reporting and a refresh history. Verify stable page order and counts with at least 1,000 synthetic listings.
- **TN13 · P2** — Automate API and browser tests for mobile and desktop, French labels, saved preferences, bookmarks, expired listings and provider outages. Verify that account-specific results and alerts remain private.

## Acceptance scenario

Use a controlled fixture set with the existing saved title and adjacent titles enabled. Include a Tunis embedded software engineer, a Sousse firmware engineer, a Paris-only engineer, a worldwide role without country evidence, a Tunis sales manager and one duplicate of the Tunis engineering vacancy. Expect **two unique local matches**. Selecting Sousse returns one. No location expansion occurs without a user action.

For release, repeat against real sources and record the date, source, local total, personal total and checked URLs. Real inventory varies. Do not promise a minimum match count. Keep SMTP, automatic applications and changes to existing user preferences outside this backlog.

Related work · [Backend integration](integration-backlog.md) · [General backlog](../../remaining-backlog.md)
