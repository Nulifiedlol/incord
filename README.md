# Incord

Incord is an early-stage, privacy-focused chat project inspired by Discord. The goal is to build a community chat experience while collecting and retaining as little user data as practical.

> **Status:** Stage 1 (foundation, authentication, profiles database, and row-level security) is implemented. There is no chat, messaging, or end-to-end encryption yet, so no privacy guarantees for messages apply.

## Project goals

- Make data collection and retention transparent.
- Minimize stored data and keep retention policies explicit.
- Give users meaningful control over their data.
- Build secure defaults and document important design decisions.
- Provide familiar community chat features without treating extensive activity logging as a requirement.

These are goals, not claims about the current state of the software. Privacy and security properties will need to be documented and verified as the project develops.

## Getting started

Stack: Next.js (App Router) with Supabase Auth and Postgres. Vercel is the intended deployment target; no deployment has been set up yet.

```bash
npm install
cp .env.example .env.local   # then set the two NEXT_PUBLIC_SUPABASE_* values
npm run dev
```

`.env.local` must contain only the Supabase project URL and the publishable key. Never put the service role key or any other secret in a `NEXT_PUBLIC_` variable.

Checks:

```bash
npm run lint
npx tsc --noEmit
npm test        # database tests: runs a local PostgreSQL with an emulated auth schema
npm run build
```

Limitations of the Stage 1 setup: the database tests do not run against a real Supabase stack. The Supabase CLI config is in `supabase/config.jsonc`, but the local stack has not been started or verified end to end, so email confirmation and password-reset links are untested.

## Development

1. Open an issue or discussion to propose a feature or design change.
2. For privacy-sensitive changes, describe what data is collected, where it is stored, who can access it, and how long it is retained.
3. Keep documentation in sync with behavior; do not describe planned protections as implemented.

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## Roadmap

- [x] Choose the initial application stack and deployment model (Next.js, Supabase, Vercel).
- [ ] Write a threat model and data-handling policy before implementing accounts or messaging.
- [ ] Define a minimal first release and its privacy requirements.
- [ ] Build and test the first application components.

## License

No license has been selected yet. Until one is added, standard copyright restrictions apply; please do not assume the code is licensed for reuse.
