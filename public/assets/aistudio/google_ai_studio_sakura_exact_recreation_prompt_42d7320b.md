# GOOGLE AI STUDIO — EXACT SAKURA SUNSET WEBSITE RECREATION + FULL JOURNAL FEATURES

## THE MOST IMPORTANT INSTRUCTION: RECREATE, DO NOT REDESIGN

You are a senior frontend engineer, UI implementation specialist, motion designer and QA engineer. Build a complete, locally runnable, fully responsive website that recreates my already-approved **Our Story — Sakura Sunset** website **as faithfully as technically possible**, and includes all of the functional private-journal features described below.

**SOURCE OF TRUTH:** I will upload an existing reference file named `our_story_sakura_features_preview.html`, the original hero illustration `Spring Sunset Stroll Beneath Cherry Blossoms(1).png`, and optionally screenshots of the desktop hero, journal and mobile layouts. **Read and inspect the entire uploaded HTML, CSS and JavaScript before writing any replacement code.** Treat the uploaded reference as the canonical design specification. Use the uploaded image asset itself; do not generate a substitute image or draw a replacement for the characters. The original HTML may already embed an optimized version of the artwork as a data URL.

**Pixel-faithfulness has higher priority than a new aesthetic.** DO NOT invent another theme. DO NOT change the composition of the hero, hero artwork, colours, fonts, background gradients, spacing, borders, decorative elements, headings, copy, buttons, navbar, image positioning, animation character, responsive breakpoints or section sequence unless a change is strictly necessary for a working feature. When necessary, make the smallest possible adjustment and explain it.

Do not apply a generic Material UI, shadcn, dark SaaS dashboard, glassmorphism, editorial beige/green, Tailwind default, or another design system. Our exact approved design is Sakura Sunset. You must not import the unrelated `Premium Calm Journal` colour scheme from any other brief. You may add UI components, but style them as if they had always been part of the reference page.

## 1. PROJECT IDENTITY AND USER EXPERIENCE

- **Public browser title and entry gate:** `Marketing Course`.
- **Private story identity after entry:** `Our Story`, with `Our Journal` as the blogging area.
- A private, best-friend-style journal for exactly two people.
- Not a romantic couples website. Avoid adding "My Love", "Sweetheart", romantic taglines, excessive hearts, or new relationship-focused copy. Keep the existing approved story design exactly as provided, including its already-present decorations and copy.
- Both participants can write posts, add photos, share memories and daily thoughts, read each other's posts, like, bookmark, comment and reply.
- The user may put the public URL in an Instagram bio. No private content should be visible to unauthenticated visitors.

## 2. PRESERVE THE EXACT HERO ART AND LAYOUT

The top story page must look like the uploaded reference:

- A wide full-height sunset illustration containing a pastel sky, cherry-blossom branches, town houses, a winding path and two cartoon best friends walking together. **Keep the same two characters, scene composition and illustration**.
- Existing hero headline: `A sunset walk, side by side.`
- Existing top navigation, brand, eyebrow, subheading and primary/secondary CTA treatments.
- Preserve the original ``The Chapters`` section with 3 chapter cards (`The day we met`, `Our first trip`, `Through it all`).
- Preserve the polaroid-like `Snapshots of us` gallery with editable personal photos.
- Preserve the milestone/stats section, quote band and footer exactly as represented in the reference.
- Keep the original background picture optimized and bundled locally so the exported app works without AI Studio or external image hosting.
- Retain the same responsive image crop and text positioning as the reference, both on desktop and on mobile.

## 3. EXACT EXISTING SAKURA PALETTE — NEVER REPLACE IT

Keep colours from the uploaded CSS as the final authority. These are reference tokens to preserve:

- Main background `#FFF6F0`
- White card `#FFFFFF`
- Dark plum text `#3B2A4F`
- Muted plum text `#6B5A7B`
- Existing accent `#C03A74`
- Main pink CTA `#C93C78`
- Blush borders `#F3B8C9`
- Lavender `#C9B6EE`
- Sunlight gold `#FFE9A0`
- Hero sky gradient stops `#4B3A94`, `#8A6FD0`, `#E3A2C4`, `#FFB89A`, `#FFDDB0`, `#FFE9C8`
- Pink sakura petals `#F9B4CD`
- Green leaves `#7DBE6B`
- Flower red `#D62839`; gold centres `#FFD34D`
- Preserve the existing dark-mode palette and its `prefers-color-scheme` behaviour if present in the source.

**Do not substitute sage green, beige dashboard colour schemes, neon, navy blue, or purple-gradient SaaS UI.** Extend the existing theme by reusing the existing CSS custom properties, border radii, shadows, line patterns and gradients. If the exact file differs slightly from a value listed here, prioritise the actual uploaded file.

## 4. EXACT EXISTING FONTS AND TYPOGRAPHY

Retain existing Google Fonts and font weights:

- `Playfair Display`: logos, hero title, section headings, numerical highlights, block quotes.
- `Poppins`: main body, UI labels, nav, buttons and forms.
- `Caveat`: handwritten polaroid captions.

Preserve original font scaling, line heights, letter spacing, weights, white hero text and screen-size adjustments. Do not replace with Inter, Manrope, system UI or new fonts.

## 5. KEEP ALL APPROVED ANIMATIONS

Use existing reference code as the main implementation. Preserve smooth GPU-friendly animations, including:

- Falling sakura petals / greenery / flowers layered without blocking any click or touch.
- Gentle sunset glow and rotating sun-ray effect where implemented.
- Soft moving clouds, swaying trees and twinkling sparkles where implemented.
- Staggered, rising hero-title letters.
- Primary CTA shine sweep and hover lift.
- Floating hero picture frame and rotating gradient ring.
- Section scroll reveals using `IntersectionObserver`.
- Floating, slightly tilted polaroids; hover straightening.
- Count-up stats on scroll.
- Slow gradient quote band, subtle rising decorations.
- Original smooth anchor scrolling and navigation underline effects.

Match the original timing, easing, opacity, transform distance and responsiveness from the uploaded HTML; these example timings are a fallback only if source values are missing: petals 11–21s, sun pulse 5s, rays 90s, clouds 26–34s, trees 6s, stars 3s, title rise 0.8s/45ms staggering, button shine 3.2s, frame float 4s, rotating ring 6s, scroll reveals 0.9s, floating polaroids 6s, stats 1.6s, quote band 14s.

Maintain `prefers-reduced-motion` support: disable decorative particles and non-essential motion for those users. Never degrade scroll responsiveness, battery life or accessibility.

## 6. PUBLIC ENTRY: PASSWORD GATE

On a fresh unauthenticated visit show **only** a neutral public lock page. No story background, private journal description, profile names, hero art, private nav or blog cards before authentication.

Visible copy on the entry screen:

- `Marketing Course`
- `Enter Password`
- `Unlock`

Keep the login design already included in `our_story_sakura_features_preview.html`, using the same plum/pink/lavender/Sakura palette. Do not rebuild it with a green palette. No public sign-up, email text field, password hints, recovered blog previews, or secret story metadata.

**Prototype behaviour:** A clearly isolated DEV-ONLY demo mode may accept any non-empty test password and allow testing mock pages. The source must clearly distinguish this from real security. A production build must not accept arbitrary passwords.

**Future real integration:** Build a clean authentication service interface for one existing Supabase Auth email/password account. The email can come from a private configuration value or server-side safe configuration, not a public UI input. Never ship a real password, database password, service-role key, or privileged token in HTML/JS/source control.

Unauthenticated users must not be able to read private text or photos from the backend merely by bypassing frontend display controls. Real protection requires Supabase Auth, table RLS and a private Storage bucket, tested before launch.

## 7. TWO SELECTABLE DISPLAY PROFILES

After a successful demo unlock, show the existing profile selection screen headed `Who's here today?`:

- Exactly two cards: `You` and `Friend` (editable placeholders).
- Circular initials/avatar, display name, hover/focus state and profile selection.
- Remember current selection only within the demo application state; support `Switch profile`.
- Show the selected author on posts, replies and activity.
- Do not create public user registration.

Security note: Both display profiles share one Supabase Auth identity if the same account/password is used. Profile selection is a UI convenience, **not an enforceable separate user identity**. Do not claim backend RLS can distinguish these two people by profile. In a later real build, separate authentication would be required for secure individual ownership controls. Do not silently invent an additional login flow.

## 8. PRIVATE JOURNAL NAVIGATION — SAME VISUAL DESIGN

Preserve and extend the existing `Our Journal` section in the uploaded page, making every navigation item functional:

1. `Home`: welcome, recent posts, featured memory, quick actions.
2. `Journal`: searchable/filterable blog feed.
3. `Write`: post editor for new posts, drafts, edits.
4. `Gallery`: photo grid, albums/grouping, lightbox.
5. `Timeline`: posts and images grouped chronologically.
6. `Profile`: editable avatar/display name/bio, authored posts and photos.
7. `Settings`: profile preferences, session/logout controls, safe configuration info.

On desktop use the same integrated styling and sidebar/top-bar composition already in the reference. On mobile, use a compact accessible nav/drawer or other solution aligned with the existing design. No dead links. Every visible action must do something meaningful.

## 9. FULL JOURNAL POSTS

Each journal post must support:

- Author display identity and avatar.
- Title, date/time, rich textual content and optional cover image.
- Multiple photos and optional captions.
- Published or draft status.
- Edit and delete actions with confirmation for destructive actions.
- Full post reading view.
- Likes and unlikes with accurate state and count.
- Bookmarks/unbookmarks and saved-post filtering.
- Comments count and entry to `Thoughts & Replies`.
- Sort by latest and useful author filters: `All Posts`, `My Posts`, `Friend's Posts`, `Most Recent`.
- Search post titles and content.
- Appropriate empty states with clear actions.

Keep exactly the same palette, typography and soft card treatment of the reference. Add content actions without overcrowding the existing visual balance.

## 10. BLOG WRITER / EDITOR

Use the same Sakura visual language for an in-app editor (not a separate admin dashboard). Include:

- Title input and comfortable long-form writing surface.
- Basic rich text: bold, italic, headings, unordered/ordered lists, block quotes.
- Add/select multiple photos with previews and captions.
- Rearrange and remove photos before saving.
- `Save Draft`, `Publish`, `Cancel`, and `Update Post`.
- Edit existing posts and confirm deletion.
- Form validation and non-blocking success/error toast messages.
- Keyboard support, accessible labels and clear focus states.

The prototype can keep all data in memory. Make it clear that temporary demo posts/images disappear upon refresh; do not pretend Supabase persistence exists before it does.

## 11. COMMENTS, REPLIES AND THOUGHTS

Under each full post show `Thoughts & Replies` with:

- `Share your thoughts...` entry field and `Post Comment` button.
- Threaded replies (at least one nested reply level; deeper nesting visually constrained for mobile).
- Author avatar/name, relative or full timestamp.
- Optional image attachment and preview on a comment.
- Edit/delete own comment from a display-profile perspective for demo purposes.
- A friendly empty state and sensible validation.
- Keyboard/mobile usability and toast feedback.

For new UI affordances, prefer clean thumbs-up/comment icons over introducing more large decorative hearts. Do not remove existing approved romantic-looking decoration from the pre-existing story page just to make it neutral.

## 12. PHOTO GALLERY AND STORY POLAROIDS

Preserve the original 3-polaroid `Snapshots of us` section, including typography, tilt, floating motion and hover straightening. Users should be able to choose images for those placeholders in demo mode.

Add the private `Gallery` view with:

- Grid/masonry-like responsive photo cards styled in the existing theme.
- Photo source linked to demo posts where applicable.
- Optional album grouping, author/date filters, captions and dates.
- Image click -> full-screen/lightbox viewer with close and keyboard Escape.
- Friendly empty states, image previews and removal before submission.

For production-ready data abstraction, plan to use the existing private Supabase Storage bucket `journal-media`, with authorised signed URLs or authenticated download flow. Do not make the bucket public, do not use public object URLs, and do not expose actual private photos to unauthenticated browsers.

## 13. TIMELINE, PROFILE, SETTINGS

`Timeline`:
- Group content by month/year, with date, author, title and photo thumbnail.
- Click cards to read the connected post.
- Preserve the same Sakura card and heading styles.

`Profile`:
- Current display identity, avatar and editable name/bio.
- Posts and photo collections for the selected display identity.
- Profile switching through the existing UI.

`Settings`:
- Basic display/profile settings.
- Clear sign-out action returning to the `Marketing Course` lock page.
- No secret credential information exposed to users or in the source.
- Only implement theme preferences if they retain the original approved Sakura design by default; do not unexpectedly change the colour system.

## 14. DEMO DATA AND USER FLOWS

Prepopulate tasteful, neutral friendship-story sample content: a first meeting, a small trip, everyday memories, one or two posts with pictures, sample comments and likes. Avoid overly romantic captions or invented personal facts about real people.

The following complete demo flow must work:

1. Open page -> neutral `Marketing Course` password gate.
2. Enter any NONEMPTY test text in DEV-ONLY preview -> unlock.
3. Choose `You` or `Friend` -> see the original full Sakura hero story page unchanged.
4. Scroll and inspect animated chapters/polaroids/stats/quote/footer unchanged.
5. Use `Journal` navigation -> dashboard and blog feed.
6. Create a new post with text/photo -> see it in feed and timeline.
7. Edit the post, save a draft, publish and delete a demo post.
8. Like, bookmark, comment and reply, including an optional comment photo.
9. Search/filter posts, open gallery and view a photo in lightbox.
10. Change display profile -> see different current author.
11. Sign out -> return to lock screen with private content hidden.

All demo controls should work, but state may be ephemeral in-memory. Label temporary mock persistence accurately. Do not store secrets in localStorage.

## 15. TECHNOLOGY, EXPORT AND LOCAL WINDOWS SETUP

Prefer the following portable frontend stack **while preserving exact visual output**:

- React + TypeScript + Vite.
- Standard CSS or CSS Modules are preferred for preserving the existing HTML/CSS exactly; Tailwind may be used only if it will not change or reset the approved styling.
- Vanilla DOM/CSS animations from the original can be retained or carefully adapted to React without changing their appearance.
- Lucide icons or inline SVG only where needed; preserve the reference's existing icons where possible.
- Clean modular architecture: `src/components`, `src/pages`, `src/hooks`, `src/styles`, `src/services`, `src/data`, `src/types`, `public/assets`.
- Keep the hero asset in `public/assets` or a bundled equivalent; do not rely on temporary file-upload URLs.
- No unnecessary external network dependency at runtime apart from fonts and the eventual optional backend.

Deliver the **entire actual source project** and make it exportable as a ZIP. Include:

- `package.json` and valid npm scripts (`dev`, `build`, `preview`).
- Correct `vite.config.ts`, TypeScript config and lockfile where available.
- `.gitignore`, `.env.example`, and a clear `README.md`.
- All artwork/assets required by the exact theme.
- Mock data isolated from future Supabase data access.
- React components and project styles with no missing files.
- Future GitHub Pages `base: '/marketing-course/'` in production while keeping localhost development at `/`.

Windows run instructions must work as follows:

```bash
npm install
npm run dev
```

Then visit the URL printed by Vite (normally `http://localhost:5173/`).

Also run `npm run build` and fix errors. Ensure the exported project does not require Google AI Studio, its hosted runtime, Firebase or a paid service to run locally.

## 16. FUTURE SUPABASE INTEGRATION — PREPARE, DO NOT APPLY NOW

My actual backend already exists on Supabase under project `marketing-course`. There is a private Storage bucket named `journal-media`. I will configure database tables, RLS and live authentication with Codex later.

- Use a clearly documented service/data-access abstraction so mock data can later be replaced with real Supabase CRUD.
- Keep real credentials out of source control and source outputs.
- Prepare `.env.example` containing only placeholder values.
- Never include a real password or Supabase secret/service-role key.
- Never claim a client-only password form makes the website secure.
- Do not run SQL or change live backend resources.
- Do not deploy, publish or push to GitHub without explicit approval.

## 17. RESPONSIVENESS, ACCESSIBILITY AND PERFORMANCE

- Test desktop (1440px and 1280px), tablet (768px) and mobile (375px and 320px).
- No horizontal scroll, hidden controls, illegible text or broken image crops.
- Keep hero artwork visually balanced with text in all viewports.
- Touch-friendly buttons, mobile nav, keyboard focus, labelled fields.
- `prefers-reduced-motion` honoured.
- Petal overlays must use `pointer-events:none`.
- Avoid multiple expensive continuously animated full-screen filters.
- Appropriate alt text for content photos; decorative petals can be hidden from assistive tech.
- Avoid shipping enormous base64 artwork inside JS if a bundled optimized image asset is better, provided the rendered visual remains identical.

## 18. SCREENSHOT MATCHING AND ACCEPTANCE CHECKS

Before you consider the job done:

1. Open and study the uploaded reference HTML and artwork.
2. Identify all its current sections, original CSS tokens/fonts, interactions and animations.
3. Build the full application, not just a static hero or login card.
4. Compare your desktop hero, private journal dashboard and mobile preview visually with the reference screenshots.
5. Fix visual deviations **without changing the approved design**.
6. Test the mock login, profile switching, nav, posts, drafts, editing, photos, likes, bookmarks, comments/replies, gallery, timeline, settings and logout.
7. Run build/type-check and fix any compile/runtime errors.
8. Provide a preview plus a downloadable/exportable, complete source project.

At the end, report:
- What was reused unchanged from the uploaded website.
- Which new features were added.
- Which features are functional in mock mode.
- What still requires Supabase.
- Commands for local Windows use and export steps.

**STOP AFTER THE FRONTEND DEMO IS READY.** Do not connect or modify the live Supabase backend, change my GitHub repository, publish the website or replace my established design without asking first.

## FINAL NON-NEGOTIABLE RULE

**Keep my reference website's image, colours, fonts, Sakura animation, hero layout and overall visual style EXACTLY the same. Add functionality only. If instructions conflict, the uploaded reference's visual implementation wins over generic design suggestions.**
