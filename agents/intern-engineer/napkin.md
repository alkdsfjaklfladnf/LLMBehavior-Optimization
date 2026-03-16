**Decisions Made:**
- Implemented `fetchReddit` function in `src/research/sources/reddit.ts` to fetch posts from Reddit public JSON API.
- Created `tests/research/sources/reddit.test.ts` with comprehensive unit tests covering fetching, parsing, data mapping, summary truncation, URL handling, error handling, and unique ID generation.
- Integrated `fetchReddit` into `src/research/index.ts`'s `runResearch` function, including updating `RunResearchOptions` to accept `redditLimit` and `redditSubreddits`.

**Patterns Discovered:**
- Standard pattern for source fetchers involves a dedicated file in `src/research/sources`, defining interfaces for raw API responses, implementing an async function to fetch/parse/map data to `ResearchItem` objects, and mocking `fetchUrl`, `categorize`, `extractTags`, and `flagForOps` in tests.
- The `fetchUrl` utility function expects arguments in the order: `(url: string, timeoutMs: number, headers?: Record<string, string>)`.
- `Category` is a defined enum in `src/research/types.ts`; mock return values and assertions for categorization must conform to these types.

**Mistakes to Avoid:**
- **Do not assume `fetchUrl` signature:** Always check the function signature (e.g., in `src/research/http.ts`) before calling it or mocking it in tests. *Do instead: Read the function signature carefully, paying attention to argument order and types.*
- **Do not forget to update assertions after changing mock return values:** If `mockReturnValue` for a mocked function changes, corresponding assertions must also be updated. *Do instead: Review all relevant assertions when changing mock behavior to ensure consistency.*
- **Do not introduce undeclared variables:** Ensure all variables used are properly declared or imported to avoid TypeScript errors. *Do instead: Double-check variable declarations and imports, especially when refactoring or adding new logic.*

**Project Context:**
- Current task: `SWH-26: Implement Reddit source fetcher (public JSON API)`.
- Branch: `feat/SWH-26`.
