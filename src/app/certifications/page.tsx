'use client';

import React from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import { useAudioManager } from '@/hooks/useAudioManager';
import certifications from '../../data/certifications.json';
import styles from './Certifications.module.css';

/** "January 2025" as "Jan 2025", so a pair of dates fits on one line of a phone. */
const short = (date: string) => date.replace(/^(\w{3})\w*/, '$1');

/** The dashboard's silver list. A row opens the certificate on its issuer's site. */
const CertificationsPage = () => {
  const { playSound } = useAudioManager();

  return (
    <PageLayout title="Certifications" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <ul className={styles.list}>
          {certifications.map((certificate) => (
            <li key={certificate.credential_id}>
              <a
                href={certificate.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.row}
                onMouseEnter={() => playSound('hover')}
                onClick={() => playSound('click')}
              >
                <span className={styles.name}>{certificate.name}</span>
                <span>{certificate.issuer}</span>
                <span className={styles.date}>
                  {short(certificate.issued_date)}
                  {certificate.expiry_date && ` to ${short(certificate.expiry_date)}`}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </PageLayout.Body>
      <PageLayout.Prompts />
    </PageLayout>
  );
};

export default CertificationsPage;
