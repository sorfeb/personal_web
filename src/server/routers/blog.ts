import { unstable_cache } from 'next/cache';
import { createTRPCRouter, publicProcedure } from '../trpc';
import Parser from 'rss-parser';

const parser = new Parser();

/**
 * Medium post IDs whose canonical copy lives on this site. The bookshelf
 * links to the local page instead of Medium.
 */
const LOCAL_ARTICLES: Record<string, string> = {
  '7878e8b29625': '/blog/busy-at-work-empty-on-github',
};

const localLink = (link: string | undefined) => {
  const id = link?.split('?')[0].split('-').pop();
  return (id && LOCAL_ARTICLES[id]) ?? link;
};

const loadArticles = unstable_cache(
  async () => {
    const feed = await parser.parseURL('https://medium.com/feed/@soros21febriano');

    return feed.items.map((item) => {
      const content = item['content:encoded'] ?? '';
      const imageMatch = content.match(/<img[^>]+src="([^">]+)"/);
      const coverImage = imageMatch ? imageMatch[1] : null;

      return {
        title: item.title,
        link: localLink(item.link),
        pubDate: item.pubDate,
        contentSnippet: item.contentSnippet,
        coverImage,
      };
    });
  },
  ['medium-feed'],
  // Seconds. Visitors share one answer instead of each fetching the feed.
  { revalidate: 60 * 60 },
);

/**
 * Blog router for fetching external blog content
 */
export const blogRouter = createTRPCRouter({
  /**
   * Fetch Medium RSS feed articles
   * @returns Array of blog articles with title, link, date, snippet, and cover image
   */
  getMediumFeed: publicProcedure.query(() => loadArticles()),
});
