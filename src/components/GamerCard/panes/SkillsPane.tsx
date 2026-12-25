'use client';

import React, { memo } from 'react';
import { credentials, education, skillGroups } from '../../../data/card';
import Icon from '@/components/ui/Icon';
import styles from './panes.module.css';

const SkillsPane = memo(() => {
  return (
    <div className={styles.pane}>
      <div className={styles.paneHeader}>
        <Icon name="wrench" size={24} />
        <h2 className={styles.paneTitle}>Skills &amp; Certs</h2>
      </div>

      <div className={styles.skillGroups}>
        {skillGroups.map((group) => (
          <div key={group.label} className={styles.skillGroup}>
            <h3 className={styles.skillGroupLabel}>{group.label}</h3>
            <ul className={styles.chips}>
              {group.items.map((item) => (
                <li key={item} className={styles.chip}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className={styles.educationLine}>
        <Icon name="graduation" size={20} />
        {education}
      </p>

      <ul className={styles.credGrid}>
        {credentials.map((credential) => (
          <li key={credential.title} className={styles.credTile}>
            <div className={styles.credIcon} aria-hidden="true">
              <Icon name="award" size={26} />
            </div>
            <span className={styles.credLabel}>
              {credential.title}
              <span className={styles.credIssuer}>{credential.issuer}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
});

SkillsPane.displayName = 'SkillsPane';

export default SkillsPane;
