# Bidayaat • Phases 1–4

Development branch dev/bidayaat-phases-01-04. Base aazam-gh/bidayaat f026cd4. Review pending. No deployment or PR.

## Implementation and critique

1. Shared design. Reapplied the earlier design scale to the integrated shell. Typography, colour, focus states, input contrast, controls and continuous corners share CSS variables. Legacy rules can still override tokens. Text and interaction review is required on secondary overlays.
2. Navigation. One desktop header, a safe-area-aware phone dock, account menu, system preference and persisted explicit theme, immersive classroom exit confirmation. The exit prompt applies to the activity exit button. Browser and OS navigation still need device testing.
3. First investment. Fractional, fee-free 100 QAR investment from days 1–20, settled ten closes later. The old result URLs retain their legacy results. Corrected an unscaled SVG, a loss shown in green, duplicate Tour text and a password login redirect to Practice. Staged registration saves level and institution after verification. Added a 30-second resend cooldown and a five-attempt UI limit. The auth provider must independently enforce rate limits.
4. Practice. Shared renderer for 150 cases. Facts and decision evidence precede the answers. Optional history collapses. Selection no longer replaces the entire page. Removed the old editor ID collision that imposed 78px on short prompts. Reduced duplicate progress information on phones.

## Migration and rollback

No new SQL or dependency changes. Require the existing Supabase account directory, signup institutions and learning platform migrations. Verify the account details trigger handles user metadata updates. New account metadata uses bidayaat_setup_pending until preferences save. Role assignment is administrative. Creation uses trusted app_metadata.role teacher, educator or institution_admin, or an educator or institution_admin membership. A directory failure denies new hosting. Audit teacher assignments before rollout. Existing owner access remains. Verified email is required for account access to market competition. Existing signed-in non-owner accounts may participate as students. Separate preview rooms do not access the account store.

Apply the included patch with git apply --check and git apply on a clean branch based on f026cd4. Alternatively use the Git bundle included in the ZIP with an existing clone containing the base. Run npm ci and npm run dev. To roll back, redeploy the previous release. Confirm unfinished signups can resume after redeployment.

## QA evidence

- Next.js production build using webpack compiled and generated seven static pages. Public modules were tested separately after the final prompt ID fix.
- node --test tests/*.test.mjs passed 131/131. Includes all 40 investment/day combinations, all curriculum outcomes, routing, theme preference, classroom and market logic.
- Homepage browser measurements at widths 320, 360, 375, 390, 430, 600, 760, 761, 820, 1024, 1280, 1440, 1920 and 2560 found no document overflow or wrapped navigation row.
- Run node qa/fixture-server.mjs then open http://127.0.0.1:4188/checks in a test browser. Nine checks passed using isolated fake API responses. Resend cooldown, invalid/expired code and cap, valid login, password failure and retry with redirect, market sign-in requirement, quiz invitation, password mismatch, signup with level and return to the classroom, and selection retaining open references.
- Open /cases on that fixture server and reload at each width. 150 cases × light and dark × 320, 375, 760, 761, 900, 901, 1024, 1280, 2560 passed document width and nonzero facts and submit height checks. These checks cannot assess the readability of every illustration. Fixture uses system fallback when Poppins is unavailable. Case screenshots use a simulated student. Other screenshots use the local Next build.
- The fixture is loopback only. Do not deploy it or use real credentials.

## Open release gates

- Staging owner must verify real OTP delivery, expiry, resend, registration recovery, role assignment and profile writes. Confirm the institution list is readable with the intended roles.
- Verify actual teacher and student sessions through a quiz and market competition, including reconnection, exit and browser history.
- Review every remaining overlay in both themes, 200% zoom and device safe areas on iOS Safari and Android Chrome.
- Observe a first-time user explaining the 100 QAR simulation within ten seconds.
- Reviewer decision pending. Record name, date, commit, evidence reviewed and approval before submission.
