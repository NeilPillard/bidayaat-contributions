# Bidayaat release checklist · phases 19–24

A check means the stated scope is implemented with local evidence. Unchecked work still needs implementation, verification or independent approval. Preserve the current release until rollout approval. Use synthetic records in automated tests. Recheck the 116 earlier acceptance items in AUDIT-13-18.md after each increment.

## 19 · Activity integrity and recovery

- [x] Freeze quiz attendance at finish. Joining later must leave the displayed standings and archive identical after refresh.
- [x] Separate classroom membership from activity participation. Returning members must explicitly enter each new activity.
- [ ] Show ready, absent, connected and disconnected counts with honest fallback when presence is unavailable.
- [x] Allow the teacher to exclude inactive participants before launch. Prevent self-removal and cross-room edits.
- [x] Disambiguate duplicate display names and keep reconnects idempotent. Use the same labels on screen and in reports.
- [x] Keep late joiners out of the current question denominator and omit ineligible players from the final results.
- [x] Keep empty submissions and zero scores off the podium. Preserve ties among eligible scorers.
- [x] Reject active resets on the server. Finish early, save partial results exactly once, then allow a reset.
- [x] Check the activity identifier on teacher finish and reset requests sent by the current client. Validate the question index before advancing.
- [x] Merge bookmarks and revision records by account with offline recovery and sync status.
- [ ] Verify independent browsers against deployed authentication and storage.
- [x] Save and reopen a private quiz copy per classroom with stale-write protection.
- [ ] Automatically synchronize teacher drafts, competition presets and reusable templates. Recover offline edits with conflict resolution and visible save state.
- [ ] Test two tabs, network retry, disconnect, multiple rooms and teacher recovery against the real deployment.

## 20 · Experience, mobile and access

- [ ] Use shared typography, colour, radius, spacing, focus and elevation tokens. Remove duplicate CSS rules and unnecessary wrapper cards.
- [ ] Compare homepage company identities, risk descriptions and graph events. Keep 100 QAR and simulation disclosure visible through outcome.
- [ ] Show the selected date, comparison and alternative dates with keyboard and touch. Returning users can resume their learning path.
- [x] Run light and dark responsive checks across 12 viewport sizes for navigation overflow and wrapping.
- [ ] Verify physical safe areas and keyboard behavior on the same routes.
- [ ] Test long quiz prompts, charts, tables, snapshots and choices at 320px with large text. Preserve immediate access to evidence and time.
- [ ] Keep trading actions reachable with the mobile keyboard open. Test portrait, landscape, 200% and 400% zoom.
- [ ] Check every dialog for labels, tab order, Escape, focus return and error announcements. Verify chart alternatives and colour-independent feedback.
- [ ] Test tours through actual actions, continuous dimming, rounded targets, scrolling, resize, interruptions, replay and reduced motion.
- [ ] Persist tour progress across devices. Never interrupt live sessions.
- [ ] Collect screenshot baselines and review diffs for all supported widths, themes and critical states.
- [ ] Verify VoiceOver and TalkBack on physical phones and complete a WCAG 2.2 AA review.

## 21 · Teacher workflow and quizzes

- [x] Rename classes and replace an invite code, invalidating the old link while preserving enrollment.
- [ ] Archive, duplicate and schedule classes and activities.
- [x] Duplicate and reorder custom questions, retaining time limits and question materials. Search bank questions by title, topic or level.
- [ ] Provide bulk question import and editing history.
- [x] Add per-question limits and synchronized pause with adjusted deadlines.
- [ ] Add individual accommodations and untimed mode.
- [x] Paste and validate comma-separated or tab-separated chart, table and market data with signed values.
- [ ] Add file import and row reordering. Verify units across evidence types. Preserve editor focus and scroll.
- [ ] Review the entire sequence and preview phone and projector layouts before launch.
- [ ] Show scoring rules, submission acknowledgement, reveal, accuracy, speed, rank movement and tie policy. Provide optional audio with quiet default.
- [x] Export spreadsheet-compatible teacher results with formula-safe text and units. Keep JSON for full fidelity.
- [x] Preserve per-question answer counts, skips, topic accuracy and average response times for later review.
- [ ] Compare historical classes and generate printable summaries with appropriate privacy controls.
- [ ] Observe a new teacher creating a classroom within 30 seconds and five questions within three minutes.

## 22 · Trading and competition

- [ ] Separate beginner and advanced detail with a saved preference. Show dated news on the chart and label simulated events.
- [x] Preview spread, remaining cash, resulting shares and exposure before confirmation.
- [ ] Verify bid and ask visibility on both layouts. Show order receipts, specific rejections and searchable history.
- [ ] Preview reset consequences and show the actual remaining restore window. Test expiry, new trades and refresh.
- [x] Align benchmark weighting and show open gain and loss leaders, leading sector and cash allocation.
- [ ] Complete portfolio history, all position contributions, sector weights, realised returns and drawdown.
- [x] Handle cash-only and one-investment outcomes without misleading best and worst labels.
- [x] Measure sector allocation by value. A token second investment should not beat a balanced portfolio.
- [x] Compare final returns to the shared market index and show the largest exposure with a plain-language explanation.
- [ ] Save custom events, companies, timing, severity and reproducible scenario seeds. Preview the timeline before launch.
- [ ] Show students holding-specific event impacts, rank changes, expiry warnings and recovery after dropped connections.
- [ ] Score risk management and investment reasoning independently of transaction frequency. Verify fairness using identical input histories.
- [ ] Test host disconnect, emergency recovery, event timing, concurrent orders and late joins on separate devices.

## 23 · Learning quality and language

- [x] Preserve first-attempt accuracy. Corrected mistakes leave immediate revision and return after spaced intervals.
- [ ] Show why revision is due, distinguish mastery and history, and prevent duplicate rewards.
- [ ] Add placement assessment, prerequisites, objectives, time estimates, pre/post assessment and topic trends.
- [ ] Review all 150 cases for arithmetic, sources, difficulty, ambiguity, age suitability, Qatar relevance and explanations of every alternative.
- [ ] Link lessons to related simulations, provide contextual definitions and an English and Arabic glossary.
- [ ] Translate interface, financial content and charts. Test RTL layouts and mixed numeral and currency strings with native reviewers.
- [ ] Review adaptive tutoring for factual grounding, uncertainty, privacy, age suitability and safe fallback before enabling a provider.
- [ ] Validate certificates, teacher resources, historical scenarios and team competitions with educators before rollout.

## 24 · Operations and release

- [ ] Restrict the admin directory by role, with institution and status filters, activity, progress, participation, controlled exports and audit logs.
- [ ] Verify MFA, recovery, suspension, deletion and retention with a separate admin identity. Exclude secrets and student content from telemetry.
- [ ] Split large UI modules and separate transaction, rendering and synchronization code. Track bundle changes in CI.
- [ ] Verify production classroom fanout, reconnection and end-to-end updates under 500ms. Exercise concurrent rooms, simultaneous launches and long sessions.
- [ ] Measure LCP <1.8s, INP <150ms, CLS <0.05, cached transitions <200ms, feedback <100ms and sustained 60fps on representative devices.
- [x] Repeat local 10, 30, 60, 100, 250 and 500 participant join, answer and trade tests. Record observed peaks, latency and retries.
- [ ] Establish the production ceiling with distributed clients.
- [ ] Identify the operator, contact, student permissions and retention policy. Obtain legal, privacy, security, finance and Shariah review.
- [ ] Recruit 10 beginners, 10 experienced learners and 5 teachers with consent. Measure unaided comprehension and first case within 10s, join within 15s, first trade within 30s and competition launch within 60s.
- [ ] Observe a 30-student class through results. Retest failures with new participants.
- [ ] Rehearse staging backup, migration, monitoring, alerting, rollback and reconciliation. Obtain product, engineering and QA sign-off before gradual rollout.

## Evidence for this increment

- 164 automated tests passed. New cases cover archive consistency, post-finish joins, duplicate names, active resets, check-in across sessions, teacher permissions, stale controls, paused scoring, question reports, CSV escaping, cash, concentration and spaced revision.
- The isolated Next production build used dummy authentication settings. It generated eight static pages. Real identity, email and cloud services still need deployment testing.
- The browser fixture passed 120 page checks and 48 activity checks across both themes. It measured route presence, horizontal overflow and navigation layout. It did not certify visual quality, zoom or assistive technology.
- Manual browser checks exercised teacher pause and resume, early termination, a zero-score podium, report controls, the next waiting room and duplicating and moving a custom question with a 35-second timer. The confirmation prompt and class settings were added afterwards.
- The current interface checks in new joins automatically. Subsequent activities need a fresh check-in. Mark away removes readiness without expelling a student. The student can check in again. Market participation locks at launch.
- Reports use the existing last-20-activities retention limit. Previous sessions lack question detail. CSV contains summaries and JSON retains the question counts. Exported data belongs in restricted teacher storage.
- Activity fields are additive. Older clients can still issue commands without the new identifiers for compatibility. Drain sessions and refresh clients before deployment or rollback. Never roll back during a pause. Existing archives are not rewritten.
- Sector balance uses the reciprocal of the sum of squared sector weights among invested holdings. Cash is excluded. Index change uses the competition base of 10,000. Neither measure is an investment recommendation.
- Study intervals use local timestamps. Completed reviews skip the reward transaction. Cross-device synchronization is still open.

### Loopback load measurements

The test uses synthetic identities with a local HTTP server and serialized file store. Peak and p95 columns show join, answer and trade in that order. They exclude the time to render on a second device. The warm 500-user trade burst exceeded 500 ms at p95. Investigate serialization and full leaderboard payloads before capacity claims.

| Run | Students | Peak concurrent requests | p95 milliseconds | Retries | Integrity |
| --- | ---: | --- | --- | ---: | --- |
| Warm | 10 | 10 / 10 / 10 | 3 / 9 / 8 | 0 | pass |
| Warm | 30 | 30 / 30 / 30 | 4 / 15 / 10 | 0 | pass |
| Warm | 60 | 60 / 60 / 60 | 6 / 28 / 19 | 0 | pass |
| Warm | 100 | 100 / 100 / 100 | 9 / 40 / 34 | 0 | pass |
| Warm | 250 | 250 / 250 / 250 | 16 / 119 / 136 | 0 | pass |
| Warm | 500 | 500 / 500 / 500 | 38 / 374 / 516 | 0 | pass |
| Cold | 10 | 10 / 10 / 10 | 4 / 10 / 5 | 0 | pass |
| Cold | 30 | 29 / 30 / 30 | 6 / 14 / 10 | 0 | pass |
| Cold | 60 | 58 / 60 / 60 | 9 / 27 / 17 | 0 | pass |
| Cold | 100 | 99 / 100 / 100 | 12 / 44 / 34 | 0 | pass |
| Cold | 250 | 141 / 250 / 250 | 103 / 102 / 141 | 22 | pass |
| Cold | 500 | 295 / 433 / 500 | 184 / 337 / 458 | 122 | pass |


## December 20 regression evidence

- All 171 Node tests passed. The isolated Next build used placeholder authentication settings.
- Local browser fixtures passed 120 page and 48 live activity layout checks across 12 sizes and both themes. A teacher pasted 100 and −20 into a chart, verified the student preview and backed up an incomplete quiz. The learner fixture reported successful study sync.
- Local load runs covered 10, 30, 60, 100, 250 and 500 simulated participants. At 500 warm participants the 95th percentiles were 36 ms for joins, 333 ms for answers and 453 ms for trades. The cold run needed 116 join retries. These timings exclude real classroom network and device conditions.
- Deploy the study endpoint and worker together before browser assets. Back up local .data/study and classroom storage before rollout. The new quiz copy field is optional. Roll clients back first and retain account records. Verify deployed storage, access control and recovery before release.
