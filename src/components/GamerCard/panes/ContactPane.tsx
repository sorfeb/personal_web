'use client';

import React, { memo } from 'react';
import { useAudioManager } from '../../../hooks/useAudioManager';
import { useToast, createSystemToast } from '../../ToastNotification';
import { contacts, email } from '../../../data/card';
import Icon, { type IconName } from '@/components/ui/Icon';
import styles from './panes.module.css';

const CONTACT_ICONS: Record<string, IconName> = {
  GitHub: 'github',
  LinkedIn: 'linkedin',
  Email: 'mail',
  Website: 'globe',
  Letterboxd: 'film',
};

const ContactPane = memo(() => {
  const { playSound } = useAudioManager();
  const { showToast } = useToast();

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      playSound('ting');
      showToast(createSystemToast('Email copied to clipboard', 'success'));
    } catch {
      showToast(createSystemToast('Could not copy — long-press the address instead', 'error'));
    }
  };

  return (
    <div className={styles.pane}>
      <div className={styles.paneHeader}>
        <Icon name="mail" size={24} />
        <h2 className={styles.paneTitle}>Contact</h2>
      </div>

      <ul className={styles.contactList}>
        {contacts.map((contact) => {
          const isMail = contact.href.startsWith('mailto:');
          return (
            <li
              key={contact.label}
              className={contact.secondary ? styles.contactRowSecondary : styles.contactRow}
            >
              <a
                className={styles.contactLink}
                href={contact.href}
                target={isMail ? undefined : '_blank'}
                rel={isMail ? undefined : 'noopener noreferrer'}
                onClick={() => playSound('click')}
                onMouseEnter={() => playSound('hover')}
              >
                <Icon name={CONTACT_ICONS[contact.label] ?? 'globe'} />
                <span className={styles.contactLabel}>{contact.label}</span>
                <span className={styles.contactDisplay}>{contact.display}</span>
              </a>
              {contact.label === 'Email' && (
                <button
                  type="button"
                  className={styles.copyButton}
                  onClick={handleCopyEmail}
                  onMouseEnter={() => playSound('hover')}
                  aria-label="Copy email address"
                >
                  <Icon name="copy" size={20} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
});

ContactPane.displayName = 'ContactPane';

export default ContactPane;
