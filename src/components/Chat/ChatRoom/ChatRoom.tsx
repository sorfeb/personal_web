'use client';

import React, { memo, useState, useRef, useCallback, useMemo } from 'react';
import { trpc } from '../../../utils/trpc';
import { authClient } from '../../../lib/auth-client';
import { useAutoScroll, useIsIdle } from '@/hooks';
import { useKeepScrollPosition } from '../../../hooks/useKeepScrollPosition';
import { useAchievements } from '../../../hooks/useAchievements';
import {
  CHAT_IDLE_TIMEOUT_MS,
  CHAT_POLL_INTERVAL_MS,
  DEFAULT_ROOM_SLUG,
} from '../../../constants/chat';
import Button from '../../ui/Button';
import MessageItem from './MessageItem';
import MessageInput from './MessageInput';
import styles from './ChatRoom.module.css';

/**
 * ChatRoom Component
 *
 * Main chat interface with message display and input functionality.
 *
 * Other visitors' messages arrive by refetching the transcript on an interval,
 * so delivery is within a poll rather than instant. That is a deliberate trade
 * for a room with no concurrency — see SOR-159 for the pricing behind it.
 *
 * Features:
 * - Message transcript with auto-scroll to the newest entry
 * - Readable by guests; posting and deleting need a session
 * - Message input with character limits
 * - Loading and error states
 * - Responsive design
 */
interface ChatRoomProps {
  /** Room to open. Defaults to the seeded public room. */
  roomSlug?: string;
  /**
   * Heading for this room. Passed in rather than fetched: the page already
   * holds the room list, so looking it up again here would be a second query
   * for something the caller knows.
   */
  roomName?: string;
}

const ChatRoom = memo<ChatRoomProps>(
  ({ roomSlug = DEFAULT_ROOM_SLUG, roomName = 'Public Chat' }) => {
    const [messageText, setMessageText] = useState('');
    const transcriptRef = useRef<HTMLDivElement>(null);
    const { data: session, isPending: sessionPending } = authClient.useSession();
    const user = session?.user ?? null;
    const { unlock } = useAchievements();
    const isIdle = useIsIdle(CHAT_IDLE_TIMEOUT_MS);

    // Fetch messages, and keep refetching so other visitors' posts appear.
    //
    // `refetchIntervalInBackground` defaults to false, so a hidden tab already
    // stops polling for free. The function form adds the other half: a foreground
    // tab nobody is reading also stops, which matters because every poll keeps the
    // Neon compute awake and it cannot be told to sleep sooner on the free plan.
    const {
      data,
      isLoading: messagesLoading,
      isFetching: messagesFetching,
      refetch: refetchMessages,
      hasNextPage: hasOlder,
      isFetchingNextPage: loadingOlder,
      isFetchNextPageError: olderFailed,
      fetchNextPage: fetchOlder,
    } = trpc.messages.listByRoom.useInfiniteQuery(
      { roomSlug },
      {
        getNextPageParam: (page) => page.nextCursor,
        staleTime: 30000, // Consider data fresh for 30 seconds
        gcTime: 300000, // Keep in cache for 5 minutes
        refetchInterval: () => (isIdle() ? false : CHAT_POLL_INTERVAL_MS),
      },
    );

    // The first page is the newest one, and each page runs oldest to newest.
    const messages = useMemo(
      () => data && [...data.pages].reverse().flatMap((page) => page.messages),
      [data],
    );
    const canModerate = data?.pages[0]?.canModerate;

    // Create message mutation
    const createMessage = trpc.messages.send.useMutation({
      onSuccess: () => {
        setMessageText('');
        void refetchMessages();
        // Server granted it in messages.send; surface the toast locally
        unlock('leave-your-mark');
      },
    });

    // Auto-scroll when the newest entry changes. Keyed on its id rather than the
    // list, so deleting an older message does not throw the reader to the bottom.
    useAutoScroll(transcriptRef, [messages?.at(-1)?.id]);
    useKeepScrollPosition(transcriptRef, messages?.[0]?.id);

    const handleShowOlder = async (event: React.MouseEvent<HTMLButtonElement>) => {
      const button = event.currentTarget;
      const result = await fetchOlder();
      // With nothing older left the button goes, and must not take the focus along.
      const active = document.activeElement;
      const transcript = transcriptRef.current;
      if (result.hasNextPage || !transcript || (active !== button && active !== document.body))
        return;
      transcript.tabIndex = -1;
      transcript.focus({ preventScroll: true });
    };

    const handleSubmit = useCallback(
      async (e: React.FormEvent) => {
        e.preventDefault();

        if (!user || !messageText.trim() || createMessage.isPending) {
          return;
        }

        // The mutation's own error state drives the message shown in MessageInput,
        // so a rejection needs catching but not reporting here.
        try {
          await createMessage.mutateAsync({ roomSlug, text: messageText.trim() });
        } catch {
          // Surfaced through createMessage.error below.
        }
      },
      [user, messageText, createMessage, roomSlug],
    );

    // Loading state
    if (messagesLoading) {
      return (
        <div className={styles.container}>
          <div className={styles.loadingState}>
            <p>Loading messages...</p>
          </div>
        </div>
      );
    }

    // Error state. Once there is a transcript, a missed refresh keeps showing it.
    if (!messages) {
      return (
        <div className={styles.container}>
          <div className={styles.errorState} role="alert">
            <p>The messages could not be loaded.</p>
            <Button variant="metallic" loading={messagesFetching} onClick={() => refetchMessages()}>
              Try again
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <h2 className={styles.title}>{roomName}</h2>
          <p className={styles.subtitle}>Leave a message for other visitors</p>
        </header>

        <div
          ref={transcriptRef}
          className={styles.messagesContainer}
          role="region"
          aria-label="Messages"
          data-transcript
        >
          {hasOlder && (
            <div className={styles.older}>
              <Button variant="metallic" size="sm" loading={loadingOlder} onClick={handleShowOlder}>
                Show older messages
              </Button>
              {olderFailed && !loadingOlder && <p role="alert">Those could not be loaded.</p>}
            </div>
          )}
          {messages.length > 0 ? (
            messages.map((msg, index) => (
              <MessageItem
                key={msg.id}
                continued={messages[index - 1]?.author.id === msg.author.id}
                id={msg.id}
                roomSlug={roomSlug}
                canDelete={
                  user && msg.author.id === user.id
                    ? 'own'
                    : user && canModerate
                      ? 'moderate'
                      : undefined
                }
                text={msg.text}
                createdAt={new Date(msg.createdAt)}
                author={msg.author}
              />
            ))
          ) : (
            <div className={styles.emptyState}>
              <p>No messages yet. Be the first to say something!</p>
            </div>
          )}
        </div>

        {/* Nothing until the session is known, so a signed-in visitor never
            sees the sign-in button flash past. */}
        {sessionPending ? null : user ? (
          <MessageInput
            value={messageText}
            onChange={setMessageText}
            onSubmit={handleSubmit}
            isLoading={createMessage.isPending}
            error={createMessage.error?.message}
          />
        ) : (
          <div className={styles.authPrompt}>
            <p>Sign in to join the conversation.</p>
            <Button
              variant="chrome"
              badge="A"
              onClick={() =>
                authClient.signIn.social({ provider: 'github', callbackURL: '/chatroom' })
              }
            >
              Sign in with GitHub
            </Button>
          </div>
        )}
      </div>
    );
  },
);

ChatRoom.displayName = 'ChatRoom';

export default ChatRoom;
