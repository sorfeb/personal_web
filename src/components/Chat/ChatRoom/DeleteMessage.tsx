'use client';

import React, { useState } from 'react';
import { trpc } from '../../../utils/trpc';
import { useAudioManager } from '../../../hooks/useAudioManager';
import Button from '../../ui/Button';
import Icon from '../../ui/Icon';
import styles from './ChatRoom.module.css';

interface DeleteMessageProps {
  id: string;
  roomSlug: string;
  /** Authors retract their own message; anyone else's goes through moderation. */
  own: boolean;
  authorName: string;
  /** Id of the message text, so identical button names stay tellable apart. */
  describedBy: string;
}

/**
 * Where focus may go once this row is gone: the next delete control, then the
 * previous ones, then the transcript itself. Read before deleting, because a poll
 * can remove the row while the request is still out.
 */
const focusTargetsAfter = (row: Element): HTMLElement[] => {
  const transcript = row.closest<HTMLElement>('[data-transcript]');
  if (!transcript) return [];
  const rows = [...transcript.querySelectorAll('[data-message]')];
  const index = rows.indexOf(row);
  // Focusable from here on only. A static tabindex would take away the browser's
  // own keyboard scrolling for a transcript with nothing focusable inside.
  transcript.tabIndex = -1;

  return [...rows.slice(index + 1), ...rows.slice(0, index).reverse()]
    .map((other) => other.querySelector<HTMLElement>('[data-delete]'))
    .filter((button) => button !== null)
    .concat(transcript);
};

/**
 * Two-press delete on one button, so it works the same for a pointer, a finger,
 * the keyboard and a controller. Leaving the button disarms it.
 */
const DeleteMessage = ({ id, roomSlug, own, authorName, describedBy }: DeleteMessageProps) => {
  const [armed, setArmed] = useState(false);
  const { playSound } = useAudioManager();
  const utils = trpc.useUtils();
  const deleteOwn = trpc.messages.deleteOwn.useMutation();
  const moderate = trpc.messages.softDelete.useMutation();
  const remove = own ? deleteOwn : moderate;

  const refresh = () => {
    void utils.messages.listByRoom.invalidate({ roomSlug });
    void utils.rooms.list.invalidate();
  };

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    // The second half of a double-click is one decision, not two.
    if (remove.isPending || event.detail > 1) return;

    if (!armed) {
      // Safari does not focus a clicked button, and blur is what disarms.
      button.focus({ preventScroll: true });
      remove.reset();
      setArmed(true);
      return;
    }

    setArmed(false);
    const row = button.closest('[data-message]');
    const targets = row ? focusTargetsAfter(row) : [];

    try {
      await remove.mutateAsync({ id });
    } catch {
      // Shown below from the mutation's error state.
      refresh();
      return;
    }

    playSound('back');

    // Only if the visitor has not moved on to something else meanwhile.
    const active = document.activeElement;
    if (!active || active === document.body || row?.contains(active)) {
      const target = targets.find((candidate) => candidate.isConnected);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    }

    utils.messages.listByRoom.setInfiniteData(
      { roomSlug },
      (old) =>
        old && {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.filter((message) => message.id !== id),
          })),
        },
    );
    refresh();
  };

  const whose = own ? 'your message' : `message from ${authorName}`;
  const [label, name] = remove.isPending
    ? ['Deleting...', `Deleting ${whose}`]
    : armed
      ? ['Confirm delete', `Confirm delete ${whose}`]
      : [null, `Delete ${whose}`];

  return (
    <div className={styles.messageActions}>
      <Button
        variant={armed ? 'danger' : 'ghost'}
        size="sm"
        icon={label ? undefined : <Icon name="bin" tone="dark" />}
        iconOnly={!label}
        className={`${styles.deleteButton} ${label ? '' : styles.deleteIcon}`}
        aria-label={name}
        aria-describedby={describedBy}
        // Not `disabled`: that would drop focus to <body> mid-request.
        aria-busy={remove.isPending || undefined}
        onClick={handleClick}
        onBlur={() => setArmed(false)}
        onKeyDown={(event) => {
          // A held Enter must not arm and confirm in one go.
          if (event.repeat && event.key === 'Enter') event.preventDefault();
          // Claims the key, so the same press does not also close the page.
          if (event.key === 'Escape' && armed) {
            event.preventDefault();
            setArmed(false);
          }
        }}
        data-delete
      >
        {label}
      </Button>
      <span role="status" className={styles.srOnly}>
        {armed ? `Press again to delete ${whose}` : ''}
      </span>
      {remove.error && (
        <p role="alert" className={styles.deleteError}>
          Could not delete: {remove.error.message}
        </p>
      )}
    </div>
  );
};

export default DeleteMessage;
