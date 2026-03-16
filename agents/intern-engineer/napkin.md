**Decisions Made:**
- Implemented `fetchYouTube` function in `src/research/sources/youtube.ts` to fetch posts from YouTube RSS feeds.
- Created `tests/research/sources/youtube.test.ts` with comprehensive unit tests covering fetching, parsing, data mapping, summary truncation, URL mapping, recency filtering, error handling, and unique ID generation.
- Used `fast-xml-parser` for XML parsing.
- Handled nested text content within XML elements (e.g., `"#text"`) by correctly updating TypeScript interfaces and accessing properties.

**Patterns Discovered:**
- `fast-xml-parser` with `alwaysCreateTextNode: true` places simple text content of XML elements under the `"#text"` key within the parsed JavaScript object. This requires explicit handling in TypeScript interfaces and when accessing properties in the code.
- Ensure mock data used in tests accurately reflects the structure produced by the XML parser to prevent issues with property access.

**Mistakes to Avoid:**
- **Do not assume XML parsing structure:** Always verify the exact structure produced by the XML parser, especially when dealing with configuration options like `alwaysCreateTextNode`. *Do instead: Inspect the parsed object structure during development or debugging to ensure interfaces and accessors are correct.*
- **Do not overlook small details in test failures:** Even a passing test for one aspect might hide issues that affect other tests (e.g., the `id` generation issue where duplicate IDs were being generated due to incorrect access to `#text`). *Do instead: Scrutinize all test failures and the exact `received` values to pinpoint the root cause, and ensure all parts of the data mapping are correctly implemented.*

**Project Context:**
- Current task: `SWH-28: Implement YouTube source fetcher (RSS feeds, trend-following channels)`.
- Branch: `feat/SWH-28`.
