'use client';

import React, { memo, useId, useMemo } from 'react';
import Image from 'next/image';
import DeleteMessage from './DeleteMessage';
import styles from './ChatRoom.module.css';

/**
 * MessageItem Component Props
 */
interface MessageDisplayProps {
  id: string;
  roomSlug: string;
  /** Why the viewer may delete this message; absent when they may not. */
  canDelete?: 'own' | 'moderate';
  text: string;
  createdAt: Date;
  author: {
    id: string;
    name: string | null;
    image: string | null;
  };
}

/**
 * MessageItem Component
 *
 * Individual message display component with author info and timestamp.
 * Memoized to prevent unnecessary re-renders when other messages change.
 *
 * Features:
 * - Author avatar with fallback initials
 * - Formatted timestamp
 * - Responsive layout
 * - Optimized performance
 */
const MessageItem = memo<MessageDisplayProps>((props) => {
  const { id, roomSlug, canDelete, text, createdAt, author } = props;
  const textId = useId();

  // Memoized formatted time to prevent recalculation
  const formattedTime = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    }).format(createdAt);
  }, [createdAt]);

  // Memoized author initials for fallback avatar
  const authorInitials = useMemo(() => {
    if (!author.name) return '?';
    return author.name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }, [author.name]);

  return (
    <div className={styles.messageItem} data-message>
      <div className={styles.messageAvatar}>
        {author.image ? (
          <Image
            src={author.image}
            alt={author.name || 'User'}
            className={styles.avatarImage}
            width={40}
            height={40}
            // OAuth avatar hosts are not in `images.remotePatterns`, so the
            // optimizer would refuse them.
            unoptimized
          />
        ) : (
          <span>{authorInitials}</span>
        )}
      </div>
      <div className={styles.messageContent}>
        <div className={styles.messageAuthor}>{author.name || 'Anonymous'}</div>
        <div id={textId} className={styles.messageText}>
          {text}
        </div>
        <div className={styles.messageTime}>{formattedTime}</div>
        {canDelete && (
          <DeleteMessage
            id={id}
            roomSlug={roomSlug}
            own={canDelete === 'own'}
            authorName={author.name || 'Anonymous'}
            describedBy={textId}
          />
        )}
      </div>
    </div>
  );
});

MessageItem.displayName = 'MessageItem';

export default MessageItem;
