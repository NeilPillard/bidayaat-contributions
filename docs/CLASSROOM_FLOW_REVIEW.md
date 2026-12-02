# Previous teacher and student flow review

Historical audit: guest-practice and one-click level decisions below were superseded by the account requirement and restored slider. See REQUEST_CHECKLIST.md and FINAL_PRODUCT_REVIEW.md for current behavior.

## Changes

The previous educator preview showed a fixed roster and nonfunctional classroom codes. It has been replaced by a saved classroom workflow with assignments and participation. The public learning path no longer requires onboarding or an account.

| Area | Issue | Result |
| --- | --- | --- |
| Visual theme | Green-tinted active panels and secondary surfaces changed the agreed white theme. | White cards, white navigation states, neutral borders and shadows. Brand buttons and meaningful price-direction colours remain. |
| Market currency | Prices, wallet and transactions had switched to USD. | QAR prices and wallet, with a conversion path preserving the previous USD save. Historical stock-price charts also display converted QAR. |
| Market labels | “Inspired” labels and long simulation boilerplate distracted from the task. | Company names and sectors only; the long paragraph is removed. Source/context information is in the optional About section. |
| Market news | Slow news made the activity harder to follow. | New company news each tick and a live latest headline; the recent-news list can refresh on demand while remaining readable. |
| Starting point | Selecting a card required a second confirmation. | A card opens that level’s ten cases directly. |
| Guest practice | Case studies and market were behind an account gate. | All practice levels, cases and market are open without sign-in. Guest completion survives reload. |
| Teacher entry | The institution dashboard did not represent a working classroom. | Classrooms have owners, invite codes, members, assignments, and participation records. |
| Teacher content | Teachers could not publish a suitable case to their own students. | A classroom editor supports skills, facts, decisions, explanations, numbered level, drafts, publication, JSON import, and reading attachments. |
| Student joining | Invite codes were not connected to assigned cases. | Codes work at signup, login, or later from Classrooms. Student views include only published assignments for their joined classes. |
| Feedback | Completion needed to reach the teacher, not just the student’s browser. | Classroom attempts are validated and saved by the local API. Teacher participation reports opened/attempted/completed states. |
| Privacy | Classroom and preview data needed clear boundaries. | Ownership and membership are checked server-side. Drafts and attachment contents are excluded from student listings. Preview classes remain separate from account classes. |
| Local host handling | Next’s internal localhost URL differed from the browser’s 127.0.0.1 address. | The request-origin check matches the incoming Host header; unrelated origins remain rejected. |

## Observed browser checks

- Created a preview classroom and assigned a library case.
- Created a level-two teacher case, saved it as a draft, and verified the student could not see it.
- Joined with a preview classroom code as the student identity.
- Made an incorrect decision, retried, and completed the library case.
- Confirmed the teacher saw one completion and two attempts.
- Published the teacher-created case and confirmed it appeared in the student’s assigned work.
- Opened and refreshed the custom case, then completed it successfully.
- Verified signed-in classroom access with the existing account.
- Practiced without an account, changed levels in one click, completed a case, and retained the result after refresh.
- Checked optional classroom-code fields in signup and sign-in.
- Checked the QAR market, white surfaces, removal of “inspired” labels, and live news.
- Checked the educator preview at a 390px viewport with no horizontal overflow.

The existing email verification service was not sent a new test email. JSON case parsing, attachment privacy, authorization and concurrent writes are also covered by automated tests.

## Current scope

These changes are local. Accounts use the existing Supabase authentication, while classroom data lives on the current Next.js server. Real classroom use across devices requires those devices to reach that same server. A public deployment will need persistent server storage or a shared database. Preview codes intentionally work only inside the preview session.
