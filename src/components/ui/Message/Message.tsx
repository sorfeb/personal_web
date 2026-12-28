'use client';

import React from 'react';
import Button from '../Button';
import styles from './Message.module.css';

interface MessageProps {
  /** What happened, in one sentence. */
  title: string;
  /** What to do about it, and any link that helps. */
  children?: React.ReactNode;
  /** Shows a "Try again" button. Leave it out when trying again cannot help. */
  onRetry?: () => void;
  /** Decoration above the title. */
  art?: React.ReactNode;
}

/** Stands in for content that is not there, and offers the way on. */
const Message: React.FC<MessageProps> = ({ title, children, onRetry, art }) => (
  <div className={styles.message} role={onRetry ? 'alert' : undefined}>
    {art}
    <p className={styles.title}>{title}</p>
    {children}
    {onRetry && (
      <Button variant="metallic" className={styles.action} onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

export default Message;
