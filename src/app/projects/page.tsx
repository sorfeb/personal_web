'use client';

import React, { useState } from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import { useAudioManager } from '@/hooks/useAudioManager';
import projects from '../../data/projects.json';
import styles from './Projects.module.css';

/** The year a project started, from "10/2026 - Present". */
const startYear = (date: string) => date.match(/\d{4}/)?.[0];

/**
 * The projects as the dashboard's silver list. One is always open: beside the list,
 * or under its own row on a phone. The stylesheet decides which.
 */
const ProjectsPage = () => {
  const [open, setOpen] = useState(0);
  const { playSound } = useAudioManager();

  return (
    <PageLayout title="Projects" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <ul className={styles.list} style={{ '--rows': projects.length } as React.CSSProperties}>
          {projects.map((project, index) => (
            <li key={project.projectName} className={styles.project}>
              {/* oxlint-disable-next-line personal-web/use-ui-button -- a list row, not button-shaped */}
              <button
                type="button"
                className={styles.row}
                aria-expanded={index === open}
                aria-controls={`project-${index}`}
                onMouseEnter={() => playSound('hover')}
                onClick={() => {
                  playSound('click');
                  setOpen(index);
                }}
              >
                <span>{project.projectName}</span>
                <span className={styles.year}>{startYear(project.date)}</span>
              </button>
              <div id={`project-${index}`} className={styles.sheet} hidden={index !== open}>
                <h2 className={styles.name}>{project.projectName}</h2>
                <p className={styles.role}>
                  {project.role} · {project.date}
                </p>
                <p>{project.description}</p>
                <ul className={styles.technologies} aria-label="Technologies">
                  {project.keyTechnologies.map((technology) => (
                    <li key={technology}>{technology}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      </PageLayout.Body>
      <PageLayout.Prompts />
    </PageLayout>
  );
};

export default ProjectsPage;
