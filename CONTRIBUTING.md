# Contributing to Incord

Thanks for your interest in helping with Incord. The project is in its setup stage, so proposals and design feedback are especially welcome.

## Before contributing

- Check existing issues and discussions before starting substantial work.
- For larger changes, open an issue first so the intended scope and design can be discussed.
- Keep changes focused and explain the motivation in the pull request.

## Privacy and security considerations

For any change that handles user or message data, include in the proposal:

- What data is collected or generated.
- Where and for how long it is stored.
- Which users, services, or operators can access it.
- Whether it can be minimized, deleted, or processed locally instead.
- Relevant abuse cases and security assumptions.

Do not include real credentials, private messages, or personal data in commits, issues, or test fixtures. Report suspected vulnerabilities privately to the maintainers rather than publishing exploit details.

## Current project status

The application uses Next.js, Supabase, and Vercel. See the README for setup. Before opening a pull request, run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`. Database changes belong in `supabase/migrations/` and must enable row-level security on every exposed table, with tests in `tests/db/`.
