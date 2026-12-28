# Yep — Product rules (engineering edition)

These rules are binding for every development stage. Each rule lists
its engineering consequence so they are enforceable in code review, not
just in spirit.

1. **Users can create plans manually without AI.**
   → Core planning flows never require an AI call; DeepSeek is an
   enhancement wrapped behind `src/lib/ai`.

2. **Browsing and manually customising templates must not consume AI
   credits.**
   → Credit metering wraps actual DeepSeek calls only. Template
   browsing routes never touch `src/lib/ai`.

3. **Only actual DeepSeek API operations consume AI credits.**
   → Metering reads the token `usage` returned by `deepSeekChat`; a
   failed or aborted call is not billed.

4. **Free users receive zero included AI credits.**
   → The credits model starts free accounts at zero; UI must present AI
   actions as unavailable (honest disabled state), not silently fail.

5. **Manual functionality remains available when AI credits run out.**
   → Every AI-gated feature has a manual path; AI unavailability is
   handled as a first-class UI state.

6. **Users approve meaningful plan changes.**
   → Plan mutations proposed by AI (or detours/plot twists) land as
   proposals requiring explicit approval; no auto-commit.

7. **Historical progress must never be silently overwritten.**
   → Progress records are append-oriented; corrections are new records
   or explicit, user-approved edits — never silent updates.

8. **Completed activities remain distinguishable from partial progress.**
   → The data model keeps completion a separate, explicit state; no
   heuristics that blur "done" and "started".

9. **Inactivity must not erase progress.**
   → No cron job, streak reset or UI state may delete or degrade
   historical records. Paused and resumed journeys keep their history.

10. **Personal information and evidence are private by default.**
    → RLS scoped to `auth.uid()` on every user table; evidence buckets
    are private with owner-scoped access; nothing is public unless a
    user explicitly shares it.

11. **Never invent achievements or claim an action was completed when it
    was not.**
    → The application writes records only from user actions or user-
    confirmed events. No synthetic demo data in production code paths;
    seeding belongs to tests only.
