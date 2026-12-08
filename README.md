# marketing-course
Marketing Course Website

## Our Story — Sakura Sunset Private Journal

A faithful recreation of the **Our Story — Sakura Sunset** website and private journal platform, maintaining the exact visual identity, original hero artwork, colour palette, Playfair Display/Poppins/Caveat typography, falling cherry blossom petals, section layouts, and smooth animations.

---

## Features

1. **Neutral Public Entry Gate ("Marketing Course")**:
   - Neutral login screen displayed before any private content is visible.
   - Public browser tab title: `Marketing Course`.
   - Validates the password against the existing shared Supabase Auth user.
2. **Two Selectable Display Profiles**:
   - "Who's here today?" screen with Nomita and Shizuka.
   - Remembers selected profile in app state; supports "Switch profile" anytime.
3. **Original Animated "Our Story" Experience**:
   - Top sunset stroll illustration with the two friends walking beneath cherry blossoms.
   - Layered animated SVG (sun-pulse, rays-spin, drifting clouds, swaying trees, twinkling sparkles).
   - Falling sakura petals, leaves, and red-and-gold cherry blossom particles.
   - Staggered rising headline letters: *"A sunset walk, side by side."*
   - Floating hero picture frame with rotating gradient ring and photo upload.
   - **The Chapters**: 3 cards (*The day we met*, *Our first trip*, *Through it all*) with full story modal reader.
   - **Snapshots of us**: 3 floating, tilted polaroids with hover straightening, Caveat handwritten captions, and custom photo replacement.
   - **Milestones**: Animated count-up numbers on scroll (*12 Years together*, *365 Days of laughter*, *∞ Memories to make*).
   - **Letter**: Animated gradient quote banner with rising floating hearts.
   - **Footer**: *OUR STORY — Made with love for my best friend*.
4. **Private Journal Dashboard**:
   - **Home**: Welcome message, recent stories, highlights, and quick action buttons.
   - **Journal**: Full blog feed with real-time search, filter by author (*All Posts*, *My Posts & Drafts*, *Friend's Posts*), likes, bookmarks, and full story reader.
   - **Write**: Long-form story editor with formatting toolbar (Bold, Italic, Heading, List, Blockquote), image and supported video upload with previews, caption inputs, reordering, and Save Draft / Publish.
   - **Gallery**: Responsive masonry photo grid with author filters, captions, and full-screen lightbox viewer (Escape key and click-outside close).
   - **Timeline**: Chronological memory timeline grouped by Month and Year with glowing dots and story links.
   - **Profile**: Editable display name, short bio, avatar photo upload, and authored stories.
   - **Settings**: Session status, profile switching, safe configuration overview, and "Lock & log out" returning to the neutral password gate.
   - **Thoughts & Replies**: Threaded comments under posts with nested replies, comment editing/deletion, and photo attachments.

---

## Local Windows Setup & Run Instructions

To run this application on Windows (or macOS / Linux):

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create an ignored `.env.local` from `.env.example`** with the project's Supabase URL, frontend publishable key, shared Auth email, and existing Nomita profile passcode. Do not commit passwords or secret keys.

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to the printed URL (typically `http://localhost:3000/`).

5. **Production Build:**
   ```bash
   npm run build
   npm run preview
   ```

---

## Architecture and Supabase integration

- **Frontend**: React 19 + TypeScript + Vite.
- **Styling**: Original approved Sakura Sunset design system (`src/sakura.css`), honoring all color tokens, Google Fonts, and animations.
- **Data layer**: `src/services/supabaseJournalService.ts` and `src/services/supabaseStoryService.ts` use the `marketing-course` Supabase project for posts, drafts, chapters, snapshots, reactions, comments, replies, bookmarks, and profiles. Private uploads use the existing `journal-media` Storage bucket. The earlier local services remain for existing tests and browser-data import.
- **Legacy data**: Original posts, chapters, and snapshots were seeded in Supabase. Legacy chapters and snapshots with unknown authors remain unattributed. Browser-stored chapters and snapshots are imported after sign-in without deleting the local copy.
- **Security limitation**: Nomita and Shizuka currently share one Supabase Auth user. Display profile controls do not verify which person is using the app, so drafts and author-only mutations are prototype-level restrictions until separate Auth identities and person-specific RLS are implemented. The profile passcode is read from build configuration but is still visible in a browser bundle; it is not secure person-level authentication.
- **Cloudflare Pages build settings**: build command `npm run build`; output directory `dist`. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_AUTH_EMAIL`, and `VITE_NOMITA_PROFILE_PASSCODE` in the build environment. The publishable key is a browser key; never use a service-role key in this frontend.


## Cloudflare R2 media migration (safe dual-storage mode)

The app now supports a dual media backend:
- Existing media paths without a prefix continue to use the private Supabase `journal-media` bucket.
- New R2 media paths are stored as `r2:<object-key>` and are served through private Cloudflare Pages Functions.
- R2 mode is intentionally OFF until Cloudflare is configured. Enable it with `VITE_MEDIA_BACKEND=r2` only after the Pages R2 binding and signing secret are present.

Required Cloudflare Pages configuration:
- R2 bucket binding name: `MEDIA_BUCKET`
- Secret variable: `MEDIA_SIGNING_SECRET`
- Existing build variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are also used by Pages Functions to validate the current Supabase Auth session.
- Build variable to enable new R2 uploads: `VITE_MEDIA_BACKEND=r2`

Private media endpoints:
- `POST /api/media/upload`
- `GET /api/media/sign`
- `GET /api/media/file`
- `DELETE /api/media/delete`

Do not make the R2 bucket public. Existing Supabase files should be migrated only after R2 upload/read/delete is verified in production.
