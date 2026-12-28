# ADR-0001: Frontend framework and platform stack

- **Status:** Accepted (Stage 01)
- **Date:** 2026-12-28

## Context

Yep needs a production-ready web platform for a 20-stage build: type
safety, server-side capability for secret-keeping, first-class Vercel
deployment, and a component model that supports a bespoke design
system (bento layouts, rounded cards, full interaction states).

## Decision

- **Next.js (App Router) with React 19 and TypeScript strict mode** —
  server components and route handlers keep all vendor credentials
  server-side; file-based routing supports the module map; Vercel
  support is first-class.
- **Tailwind CSS v4** with a CSS-custom-property token layer
  (`src/app/globals.css`) exposed via `@theme inline` — design tokens
  are the single source of truth and remain usable by any future
  styling approach.
- **Supabase** (PostgreSQL + Auth + Storage, free tier) with the
  official `@supabase/ssr` cookie-based clients. RLS is the permission
  boundary.
- **Vercel for deployment, GitHub as source of truth.** No VPS,
  Docker, Kubernetes or other infrastructure — the platform
  requirement explicitly excludes them.

## Alternatives considered

- Remix/React Router SPA — strong, but Vercel-native ergonomics and the
  server-first secret boundary favour Next.js here.
- Plain Vite SPA + separate API — splits the codebase and adds hosting
  surface the product does not need yet.

## Consequences

- The repo stays a single Next.js app; feature stages add modules
  without infrastructure work.
- Server/client boundaries are compile-time enforced (`server-only`),
  which is how secret discipline survives later stages.
