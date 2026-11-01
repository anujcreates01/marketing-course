# Marketing Course

Phase 1 of a private two-person journal, built with React, Vite, TypeScript, Tailwind CSS, and Supabase. The public page contains only the title, password field, and Unlock button. Signing in uses one existing shared Supabase Auth email/password account; the two display profiles are journal identities, not separate login accounts.

## Run locally

Use Node.js 20.19+ or 22.12+ (Node 24 also works).

```sh
npm ci
cp .env.example .env
# Edit .env with the project URL, publishable/anon key, and shared Auth email.
npm run dev
```

Enter the existing shared account password in the browser. Never add that password or a Supabase service-role key to `.env.example`, source files, or Git. `.env` is ignored. `VITE_` variables are embedded in the browser build, so only the public project URL, publishable/anon key, and shared account email belong there. The email is not an authorization boundary.

`npm run build` type-checks and produces the GitHub Pages build in `dist/`. `npm run preview` serves that build locally. Vite's base path is `/marketing-course/`.

## Codex Cloud preview

From `/workspace/marketing-course`, run:

```sh
npm ci
npm run dev:preview
```

Open port **5173** using Codex Cloud's port/preview control, then open the forwarded root URL (`/`). The server binds to `0.0.0.0:5173` with a fixed port. The local URL inside the cloud machine is `http://localhost:5173/`; a browser on your own computer needs the Codex Cloud forwarded URL. The production build still uses `/marketing-course/` for GitHub Pages.

This command enables a green **MOCK PREVIEW** banner. Enter any text in the password field to explore two sample profiles and an in-memory journal. This is local demo data; it neither contacts Supabase nor persists after reload. The mock switch requires both Vite development mode and `VITE_MOCK_PREVIEW=true`, so production builds cannot use it. Use `npm run dev` with a configured local `.env` for the real Supabase login flow.

## Database setup for a project administrator

The Codex Cloud environment cannot reach this Supabase project. These migrations are prepared files only; they have **not** been applied or tested against the live database.

1. Verify that the existing shared Auth account is the intended account. Obtain its Auth user UUID from the Supabase dashboard. Do not create a new user for the display profiles.
2. In `supabase/migrations/20261101000100_journal_schema.sql`, replace the single `REPLACE_WITH_EXISTING_AUTH_UID` value in `approved_uid_text` with that UUID. The migration aborts if the placeholder remains or the user does not exist. The UUID is an identifier, not a password, but review it before committing or applying.
3. Review the two seeded display names and colors in that file. Apply the schema migration using your normal migration workflow or the Supabase SQL editor with a role allowed to create tables, functions, and RLS policies.
4. Confirm that the existing `journal-media` bucket is private. Then apply `supabase/migrations/20261101000200_journal_storage.sql`. It aborts if the bucket is absent or public. It adds a restrictive guard plus read/write policies for the approved UID; it does not create or change bucket settings.
5. Verify in a staging project or controlled session that the approved Auth user can read the two profiles and create/read a post, while another authenticated user and an anonymous request cannot read posts or objects in `journal-media`. Review existing bucket policies as part of this check. Do not publish the site until the database rules have been applied and verified.

The browser currently supports text entries, comments, and heart reactions. The schema also prepares media records for posts and comments. Media UI is a later phase. When adding it, store paths such as `posts/<post-uuid>/<filename>` or `comments/<comment-uuid>/<filename>`, fetch through authenticated Storage operations, and use short-lived signed URLs for display. Never use public Storage URLs. Deleting a post or comment cascades database media records but does not delete Storage objects; media cleanup must be handled separately before delete UI is added.

## Security model

All six journal tables have RLS. A private helper checks the Auth UID against a single approved UID stored in a non-exposed schema. Row policies and foreign keys require content and profile attribution to belong to that UID. The two display profiles are for attribution and **do not isolate the two people from one another**: anyone who knows the shared account password can choose either profile and use the same data privileges. Supabase's service role and database administrators can bypass RLS; their keys must never reach the browser.

The private Storage bucket has a restrictive policy that limits access to the approved UID even if another permissive `storage.objects` policy exists. Because the project is not accessible from this environment, the actual Auth user, bucket state, existing policies, and deployed behavior remain unverified.
