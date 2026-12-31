'use client';

import React from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import styles from './Books.module.css';

const BooksPage = () => {
  return (
    <PageLayout title="Books" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <div className={styles.loadingContainer}>
          <span className={styles.text}>Work In Progress</span>
          <div className={styles.dots}>
            <span className={styles.dot}></span>
            <span className={styles.dot}></span>
            <span className={styles.dot}></span>
          </div>
        </div>
      </PageLayout.Body>
      <PageLayout.Prompts />
    </PageLayout>
  );
};

export default BooksPage;
