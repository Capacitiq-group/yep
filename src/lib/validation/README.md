# Validation

Home for shared input validation schemas and helpers.

The first forms (onboarding, goal understanding) will introduce a schema
library — Zod is the default candidate because it produces both runtime
validation and static types from one schema. Nothing is installed yet:
no validation, no dependency, no unused abstraction.

Rules that apply when this fills in:

- Validate at the trust boundary: server actions, route handlers and
  webhook payloads — client-side validation is UX only, never security.
- Sanitise text that will be rendered or emailed; evidence uploads are
  validated by MIME type and size at the storage boundary.
- Reuse schemas between client and server so error messages match.
