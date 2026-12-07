# TopSAAS Mandatory Platform Rules

## 1. Mandatory Upvote-First Ranking Rule

**Every product leaderboard and category listing on TopSAAS MUST always rank strictly according to upvotes first.**

- **Primary sort key (`DESC`)**:
  - **All-Time & Category views**: Sort by total `upvotes` descending (`(b.upvotes ?? 0) - (a.upvotes ?? 0)`).
  - **Weekly Launch Rounds**: Sort by round `upvotes` descending (`getRoundUpvotes(b, week) - getRoundUpvotes(a, week)`), then total `upvotes` descending.
  - **Categories Directory (`/categories`)**: Sort `topProducts` in each category by `upvotes` descending.
  - **Product Details Analytics & Relevant Launches**: Sort category peers, overall rank, and exact category matches by `upvotes` descending.
- **Tie-breakers only**: Comment counts, clicks, assigned `rank`, primary category match, or launch timestamp may **only** be used to break ties when upvote counts are equal.
- **No ranking bypasses**: Paid `Verified Launch` (`verified: true`), submission tiers, or manual flags must **never** override or leapfrog products with higher upvote counts in organic or category rankings.
- **No synthetic upvotes**: Do not fabricate or inflate `upvotes` counts to move a startup up the leaderboard.
- **Separate ad & showcase placements**: Explicit paid ad/showcase placements (**Featured Spotlight** via `featured_product_ids`, **Sidebar Sponsors** via `public.sponsors`, and the **Verified Category Showcase** 7-day Top-3 pin box shown above category-filtered results) render in their dedicated slots and do **not** alter organic upvote ordering.

### Enforced Ranking Locations
- `src/App.tsx` (`load()`, `compareProductsByRank`, `compareProductsForWeek`)
- `src/data/categoriesData.ts` (`getDirectoryCategoryPreviews`)
- `src/components/ProductPage.tsx` (`analyticsData` rank calculations & `relatedProducts`)

## 2. Blog Ordering & Editorial Titles
- **Newest articles always appear at the top**: Both `/blog` (`src/components/BlogListPage.tsx`) and static prerender (`scripts/prerenderRepos.ts`) use `getSortedBlogPosts()` (`src/data/blogPosts.ts`), sorting articles newest-first by `publishedAt`.
- **Clean launch story titles**: Feature product launch stories using clear, outcome-driven headlines (e.g., `nixm: The Pay-Per-Clip AI Video Generator With Synchronized Sound`) rather than generic "Review" labels.
