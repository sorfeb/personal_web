'use client';

import React from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import Message from '../../components/ui/Message';
import { BookRack } from '../../components/Books/BookRack/BookRack';
import { trpc } from '../../utils/trpc';

/**
 * Article data structure for Medium blog posts
 *
 * @interface Article
 * @since 1.0.0
 */
interface Article {
  /** The title of the Medium article */
  title: string;
  /** Direct link to the Medium article */
  link: string;
  /** Publication date in ISO string format */
  pubDate: string;
  /** Brief excerpt of the article content */
  contentSnippet: string;
  /** Cover image URL extracted from article, null if no image */
  coverImage: string | null;
}

/**
 * BlogPage component - Displays Medium articles in a 3D bookshelf interface
 *
 * @description
 * A client-side component that fetches Medium RSS feed data and presents articles
 * as interactive 3D books on a wooden bookshelf. Provides an immersive reading
 * experience with search functionality and visual feedback.
 *
 * @since 1.0.0
 * @author Soros Febriano
 *
 * @see {@link BookRack} - The main bookshelf component
 * @see {@link PageLayout} - Layout wrapper component
 * @see {@link trpc.blog.getMediumFeed} - tRPC endpoint for fetching articles
 */
const BlogPage = () => {
  /**
   * Fetch Medium articles using tRPC
   *
   * @description
   * Uses tRPC's useQuery hook to fetch Medium RSS feed data.
   * Automatically handles loading states, error states, and data caching.
   * Provides type-safe API calls with auto-completion support.
   *
   * @since 2.0.0
   */
  const { data: articles = [], isLoading, error, refetch } = trpc.blog.getMediumFeed.useQuery();

  // Error state with retry functionality
  if (error) {
    return (
      <PageLayout title="Blog" size="wide" variant="open">
        <PageLayout.Header />
        <PageLayout.Body>
          <Message title="The articles could not be loaded." onRetry={() => void refetch()}>
            <p>Check your connection, then try again.</p>
          </Message>
        </PageLayout.Body>
        <PageLayout.Prompts />
      </PageLayout>
    );
  }

  // Main render with BookRack component
  return (
    <PageLayout title="Blog" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <BookRack articles={articles as Article[]} loading={isLoading} showSearch={true} />
      </PageLayout.Body>
      <PageLayout.Prompts />
    </PageLayout>
  );
};

export default BlogPage;
