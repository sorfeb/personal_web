import React, { useState } from 'react';
import styles from './BookRack.module.css';
import { useAudioManager } from '../../../hooks/useAudioManager';
import { Book } from '../Book/Book';
import { BookSkeleton } from '../Book/BookSkeleton';
import { generateBookColor } from '../../../utils/colorUtils';

/**
 * Article data structure matching Medium RSS feed format
 *
 * @interface Article
 * @since 1.0.0
 */
export interface Article {
  title: string;
  link: string;
  pubDate: string;
  contentSnippet: string;
  coverImage: string | null;
}

/**
 * Props for the BookRack component
 *
 * @interface BookRackProps
 * @since 1.0.0
 */
export interface BookRackProps {
  /** Array of articles to display as books on the shelf */
  articles: Article[];
  /** Whether to show search functionality
   * @default true
   */
  showSearch?: boolean;
  /** Loading state indicator - shows skeletons when true
   * @default false
   */
  loading?: boolean;
}

/** Enough to fill a few shelves at any width; extras are clipped by the window. */
const SKELETON_COUNT = 8;

/**
 * BookRack component for displaying Medium articles as books on a wooden bookshelf
 *
 * @description
 * A sophisticated skeumorphic component that renders Medium articles as 3D books
 * arranged on realistic wooden bookshelves. Features include:
 *
 * - **Realistic 3D Design**: Wooden shelves with grain patterns, shadows, and depth
 * - **Responsive Grid**: Automatically adjusts books per row based on screen size
 * - **Search Functionality**: Real-time filtering of articles by title and content
 * - **Loading States**: Skeleton books maintain layout during data fetching
 * - **Audio Feedback**: Sound effects for hover and click interactions
 * - **Smooth Animations**: Staggered book appearances and shelf transitions
 * - **Color Generation**: Dynamic book colors based on article title hashing
 *
 * Books sit in one CSS grid with fixed-height rows, and the grid paints a plank
 * under every row. However many fit per row, the shelves follow.
 *
 * @param props - The component props
 * @returns JSX element representing a wooden bookshelf with article books
 *
 * @since 1.0.0
 * @author Soros Febriano
 *
 * @see {@link Book} - Individual book component
 * @see {@link BookSkeleton} - Loading state component
 * @see {@link useVolume} - Audio volume context hook
 */
export const BookRack: React.FC<BookRackProps> = ({
  articles,
  showSearch = true,
  loading = false,
}) => {
  const { playSound } = useAudioManager();
  const [searchTerm, setSearchTerm] = useState('');

  const playHoverSound = () => playSound('owawa');
  const playClickSound = () => playSound('click');

  /** Filter articles based on search */
  const filteredArticles = articles.filter((article) =>
    article.title.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleBookClick = (article: Article) => {
    playClickSound();
    window.open(article.link, '_blank', 'noopener noreferrer');
  };

  if (loading) {
    return (
      <div className={styles.bookRack}>
        {showSearch && (
          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Loading articles..."
              value=""
              disabled
              className={styles.searchInput}
            />
          </div>
        )}

        <div className={styles.bookshelfContainer}>
          <div className={styles.shelves}>
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <BookSkeleton key={index} />
            ))}
          </div>
          <div className={styles.rightPanel}></div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.bookRack}>
      {/* Search */}
      {showSearch && (
        <div className={styles.searchContainer}>
          <input
            type="text"
            placeholder="Search articles..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
      )}

      {/* Wooden Bookshelf with Multiple Shelves */}
      <div className={styles.bookshelfContainer}>
        {filteredArticles.length === 0 ? (
          <div className={styles.emptyLibrary}>
            <div className={styles.emptyShelf}>
              <div className={styles.shelfWood}></div>
              <div className={styles.emptyMessage}>
                <p>No articles found</p>
                <small>Try adjusting your search terms</small>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.shelves}>
            {filteredArticles.map((article, index) => (
              <Book
                key={article.link}
                article={article}
                username="soros21febriano"
                bookColor={generateBookColor(article.title)}
                animationDelay={`${index * 0.05}s`}
                onClick={() => handleBookClick(article)}
                onMouseEnter={playHoverSound}
              />
            ))}
          </div>
        )}

        {/* Right side panel */}
        <div className={styles.rightPanel}></div>
      </div>
    </div>
  );
};

export default BookRack;
