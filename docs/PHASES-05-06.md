# Bidayaat • Market and teacher tools

Development branch dev/bidayaat-phases-05-06 builds on 0a80723, the head of draft PR 9 in aazam-gh/bidayaat. The PR covers phases 1–4 only. This increment is local and awaits review.

## What changed

- The server settles virtual orders at the current bid or ask. It checks the verified account, round, whole shares, cash, holdings and a 2% price guard. The browser confirms the estimate and reuses the request ID on a transport retry. The ledger remembers the last 256 mutation receipts and shows the latest 100 trades.
- Each account has its own automatic simulation. One second represents one minute. The index starts at 100 and equally weights each price relative to its opening price. Portfolio value equals cash plus shares marked at the last price. Trading return excludes learning credits by adding them to the starting basis. Cost is reduced proportionally on partial sales. Reset creates a fresh 10,000 QAR round. One prior round is recoverable for 60 seconds or until the next trade, whichever comes first.
- Desktop has a company filter, chart and order ticket. Market, Portfolio and Orders divide the phone layout. The detail view has a trade dock and order sheet. Quotes use incremental candles during normal polling. Background tabs suspend polling.
- Teachers choose activity at creation. Quiz guests can follow an invitation with a name. Market invitations require a verified account. The lobby displays the code, local QR, roster and activity controls. Bank questions follow selection order, with a common points setting. Custom questions have individual points, up to five answers and optional evidence. The preview uses the live question renderer. Teachers can undo the last removed question.
- Quiz drafts save locally after 180 ms of inactivity and on page hide. Storage keys include actor and classroom. Deleting a classroom removes its draft on the deleting device. Other devices retain local drafts. Avoid shared machine profiles for confidential quizzes. Offline editing requires a loaded editor. Hosting requires connectivity.

## Installation and migration

Start from PR head 0a80723. Fetch the supplied Git bundle into a new branch or apply the patch once, never both. Run npm ci with the existing lockfile. Build with node node_modules/next/dist/bin/next build --webpack. Serve with node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4190.

Deploy the Worker and API together. The existing BIDAYAAT_DATA SQLite Durable Object binding creates market_data automatically in separate market objects. No Supabase table change. Local storage under .data/markets is for one Node process with persistent disk only. Back up before rollout. Browser portfolios cannot establish a trusted balance. Existing device snapshots remain available for export in Settings. New ledgers start fresh. Get product approval and notify users before rollout. Rollback restores the previous app and leaves new ledgers separate. Do not reconcile by adding both balances. Old bank games default to 1,000 points. QR code generation is bundled locally with notices in public/qr-LICENSE.txt.

## QA and issue log

Run node --test tests/*.test.mjs. All 138 passed locally. Production webpack build passed. The running API refused an unauthenticated market request with HTTP 401. For repeatable UI checks use LIVE_QA=1 QA_PORT=4193 node qa/fixture-server.mjs and visit /?view=market&student or /?view=classrooms&student on that loopback server. This deliberately uses a test teacher, an in-memory ledger and a shared test guest. Never deploy that fixture.

- Fixed a retained 612 px loading block. The buy button ended at y=618 on a 1366×768 laptop. Market document width matched the viewport at 320, 375, 430, 760, 768, 1024, 1366, 1920 and 2560 px. Corrected the phone index spanning both columns.
- Bought one simulated share at 552.06 on desktop and sold at 640.80 on phone. Orders showed both fills, cash 10,088.74 and profit 88.74 QAR. Reset, reload and restore worked. Unit checks include 12 concurrent duplicate submissions, stale quotes, overdraft, restore expiry, cost basis and rewards.
- Reopened a custom four-answer draft by invitation and verified all text. Preview included four choices. Automated bank workflow took about 14 seconds from classroom naming through five selections, previewing each and starting. A phone guest joined by name and earned 927 points. Separate command tests cover 12 learners across five custom questions, repeated joins, answer privacy, teacher access and competition trading. Fixed the initial quiz-only invitation window by persisting activity at creation.
- Screenshots show representative fixture states during testing. Some captures precede the final copy edits. The competition phone image covers admission only.

## Release decision

Pending independent sign-off. Keep this change out of production. Stage real Supabase sessions, Worker concurrency and storage costs, network interruption during submit, real QR scans, separate physical iOS and Android devices, cross-device refresh, real teacher timing and the phase 1–4 gates. Verify that a first-time teacher can build five questions within three minutes. Automated timings do not substitute for that test.

Reviewer __________________  Commit __________________  Date __________
Decision __________________  Evidence and outstanding issues __________________
