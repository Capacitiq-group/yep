# ADR-0003: Thin typed fetch clients instead of vendor SDKs

- **Status:** Accepted (Stage 01)
- **Date:** 2026-12-28

## Context

Stage 01 must prepare integration boundaries for DeepSeek, Resend and
Paystack without adding unnecessary dependencies. Each vendor ships an
official SDK, but the app only needs one or two endpoints per vendor at
this stage, and the architecture requirement stresses portability and a
lean dependency tree.

## Decision

Write small, typed, server-only fetch clients per vendor
(`src/lib/ai/deepseek.ts`, `src/lib/email/resend.ts`,
`src/lib/payments/paystack.ts`) with:

- lazy environment validation (descriptive `EnvVarMissingError`),
- mapped errors (`IntegrationError` with vendor message + HTTP status),
- explicit domain types (e.g. Paystack amounts in subunits only),
- `isXConfigured()` helpers for honest UI availability states.

Supabase is the exception: the official `@supabase/ssr` clients are
used, because auth cookie handling and session refresh are non-trivial
to reimplement.

## Consequences

- Three fewer runtime dependencies; no transitive supply-chain surface.
- Webhook verification is implemented locally with `node:crypto`
  (HMAC-SHA512, constant-time comparison).
- Revisit per vendor if a later stage needs SDK-only features (e.g.
  multipart storage uploads, Resend attachments) — swapping the inside
  of a boundary does not change its callers.
