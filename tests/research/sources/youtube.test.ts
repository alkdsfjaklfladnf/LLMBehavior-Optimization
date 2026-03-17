import { fetchYouTube } from "../../../src/research/sources/youtube";
import * as httpModule from "../../../src/research/http";
import * as categorizerModule from "../../../src/research/categorizer";

jest.mock("../../../src/research/http");
jest.mock("../../../src/research/categorizer");

const mockFetchUrl = httpModule.fetchUrl as jest.MockedFunction<
  typeof httpModule.fetchUrl
>;
const mockCategorize = categorizerModule.categorize as jest.MockedFunction<
  typeof categorizerModule.categorize
>;
const mockExtractTags = categorizerModule.extractTags as jest.MockedFunction<
  typeof categorizerModule.extractTags
>;
const mockFlagForOps = categorizerModule.flagForOps as jest.MockedFunction<
  typeof categorizerModule.flagForOps
>;

describe("fetchYouTube", () => {
  beforeEach(() => {
    mockFetchUrl.mockClear();
    mockCategorize.mockClear();
    mockExtractTags.mockClear();
    mockFlagForOps.mockClear();

    mockCategorize.mockReturnValue("new_model"); // Using a valid category
    mockExtractTags.mockReturnValue(["test-tag"]);
    mockFlagForOps.mockReturnValue(false);
  });

  // Sample YouTube RSS XML response
  const mockYouTubeRssXml = (publishedDate: Date) => `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/"
    xmlns="http://www.w3.org/2005/Atom">
    <link rel="hub" href="https://pubsubhubbub.appspot.com"/>
    <link rel="self" href="https://www.youtube.com/xml/feeds/videos.xml?channel_id=CHANNEL_ID_1"/>
    <title>Test Channel Name</title>
    <link rel="alternate" href="https://www.youtube.com"/>
    <id>yt:channel:CHANNEL_ID_1</id>
    <entry>
        <id>yt:video:VIDEO_ID_1</id>
        <yt:videoId>VIDEO_ID_1</yt:videoId>
        <yt:channelId>CHANNEL_ID_1</yt:channelId>
        <title>Test Video Title 1</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v=VIDEO_ID_1"/>
        <author>
            <name>Test Channel Name</name>
            <uri>https://www.youtube.com/channel/CHANNEL_ID_1</uri>
        </author>
        <published>${publishedDate.toISOString()}</published>
        <updated>${publishedDate.toISOString()}</updated>
        <media:group>
            <media:title>Test Video Title 1</media:title>
            <media:content url="https://www.youtube.com/v/VIDEO_ID_1?version=3" type="application/x-shockwave-flash" width="640" height="390"/>
            <media:thumbnail url="https://i.ytimg.com/vi/VIDEO_ID_1/hqdefault.jpg" width="480" height="360"/>
            <media:description>This is a test description for video 1. It contains some keywords like AI and machine learning. ${"Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(
              50
            )}</media:description>
            <media:community>
                <media:starRating count="100" average="4.5" min="1" max="5"/>
                <media:statistics views="1000"/>
            </media:community>
        </media:group>
    </entry>
    <entry>
        <id>yt:video:VIDEO_ID_2</id>
        <yt:videoId>VIDEO_ID_2</yt:videoId>
        <yt:channelId>CHANNEL_ID_1</yt:channelId>
        <title>Test Video Title 2</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v=VIDEO_ID_2"/>
        <author>
            <name>Test Channel Name</name>
            <uri>https://www.youtube.com/channel/CHANNEL_ID_1</uri>
        </author>
        <published>${new Date(
          publishedDate.getTime() - 10 * 60 * 60 * 1000
        ).toISOString()}</published>
        <updated>${new Date(
          publishedDate.getTime() - 10 * 60 * 60 * 1000
        ).toISOString()}</updated>
        <media:group>
            <media:title>Test Video Title 2</media:title>
            <media:content url="https://www.youtube.com/v/VIDEO_ID_2?version=3" type="application/x-shockwave-flash" width="640" height="390"/>
            <media:thumbnail url="https://i.ytimg.com/vi/VIDEO_ID_2/hqdefault.jpg" width="480" height="360"/>
            <media:description>This is a shorter test description for video 2.</media:description>
            <media:community>
                <media:starRating count="50" average="3.0" min="1" max="5"/>
                <media:statistics views="500"/>
            </media:community>
        </media:group>
    </entry>
</feed>`;

  it("should fetch videos from specified channels and return ResearchItems", async () => {
    const publishedDate = new Date(); // Current date for recent video
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate));

    const channelIds = ["CHANNEL_ID_1"];
    const result = await fetchYouTube(channelIds);

    expect(mockFetchUrl).toHaveBeenCalledTimes(1);
    expect(mockFetchUrl).toHaveBeenCalledWith(
      "https://www.youtube.com/feeds/videos.xml?channel_id=CHANNEL_ID_1",
      15000,
      { "User-Agent": "PaperclipResearchBot/1.0" }
    );

    expect(result).toHaveLength(2);

    // Check first video
    const video1 = result[0];
    expect(video1.source).toBe("youtube");
    expect(video1.title).toBe("Test Video Title 1");
    expect(video1.summary).toHaveLength(500); // Check truncation
    expect(video1.summary).toContain("This is a test description for video 1.");
    expect(video1.url).toBe("https://www.youtube.com/watch?v=VIDEO_ID_1");
    expect(video1.authors).toEqual(["Test Channel Name"]);
    expect(video1.publishedAt).toBe(publishedDate.toISOString());
    expect(video1.category).toBe("new_model");
    expect(video1.tags).toEqual(["test-tag"]);
    expect(video1.flaggedForOps).toBe(false);
  });

  it("should filter out old videos based on maxAgeHours", async () => {
    const publishedDate = new Date(Date.now() - 72 * 60 * 60 * 1000); // 72 hours ago
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate));

    const channelIds = ["CHANNEL_ID_1"];
    const result = await fetchYouTube(channelIds, 48); // Only include videos from last 48 hours

    expect(result).toHaveLength(0); // Both videos should be filtered out
  });

  it("should include recent videos within maxAgeHours", async () => {
    const publishedDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate));

    const channelIds = ["CHANNEL_ID_1"];
    const result = await fetchYouTube(channelIds, 48);

    expect(result).toHaveLength(2); // Both videos should be included
  });

  it("should handle an empty RSS feed", async () => {
    const emptyRss = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/"
    xmlns="http://www.w3.org/2005/Atom">
    <link rel="hub" href="https://pubsubhubbub.appspot.com"/>
    <link rel="self" href="https://www.youtube.com/xml/feeds/videos.xml?channel_id=EMPTY_CHANNEL"/>
    <title>Empty Channel</title>
    <link rel="alternate" href="https://www.youtube.com"/>
    <id>yt:channel:EMPTY_CHANNEL</id>
</feed>`;
    mockFetchUrl.mockResolvedValueOnce(emptyRss);

    const channelIds = ["EMPTY_CHANNEL"];
    const result = await fetchYouTube(channelIds);

    expect(result).toHaveLength(0);
  });

  it("should handle errors during fetching and continue with other channels", async () => {
    const publishedDate = new Date();
    mockFetchUrl.mockRejectedValueOnce(new Error("Network error")); // First channel fails
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate)); // Second channel succeeds

    const channelIds = ["FAILING_CHANNEL", "SUCCEEDING_CHANNEL"];
    const result = await fetchYouTube(channelIds);

    expect(mockFetchUrl).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(2); // Only videos from the succeeding channel
    expect(result[0].title).toBe("Test Video Title 1");
  });

  it("should use default maxAgeHours if not provided", async () => {
    const publishedDate = new Date();
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate));
    const result = await fetchYouTube(["CHANNEL_ID_1"]);
    expect(result).toHaveLength(2);
  });

  it("should handle HTTP 404 error gracefully without crashing", async () => {
    mockFetchUrl.mockRejectedValueOnce(
      new Error("HTTP 404 for https://www.youtube.com/feeds/videos.xml?channel_id=BAD_ID")
    );
    const result = await fetchYouTube(["BAD_ID"]);
    expect(result).toHaveLength(0);
  });

  it("should generate unique IDs for each research item", async () => {
    const publishedDate = new Date();
    mockFetchUrl.mockResolvedValueOnce(mockYouTubeRssXml(publishedDate));
    const result = await fetchYouTube(["CHANNEL_ID_1"]);
    const ids = result.map(item => item.id);
    const uniqueIds = new Set(ids);
    expect(ids.length).toBe(uniqueIds.size);
  });
});
