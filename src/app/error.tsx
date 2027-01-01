'use client';

import React from 'react';
import PageLayout from '@/components/PageLayout';
import RingOfLight from '@/components/RingOfLight/RingOfLight';
import Message from '@/components/ui/Message';

/**
 * Shown in place of a page that broke. Both ways out load the site afresh: the
 * page may have broken over something kept in memory, which `reset` would meet again.
 */
const ErrorPage = () => (
  <PageLayout
    title="Something went wrong"
    size="wide"
    variant="open"
    onClose={() => window.location.assign('/')}
  >
    <PageLayout.Header />
    <PageLayout.Body>
      <Message
        title="This page stopped working."
        art={<RingOfLight red={3} />}
        onRetry={() => window.location.reload()}
      >
        <p>Try it again, or close it to go back to the dashboard.</p>
      </Message>
    </PageLayout.Body>
    <PageLayout.Prompts />
  </PageLayout>
);

export default ErrorPage;
