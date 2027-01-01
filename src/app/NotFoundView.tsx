'use client';

import React from 'react';
import Link from 'next/link';
import PageLayout from '@/components/PageLayout';
import RingOfLight from '@/components/RingOfLight/RingOfLight';
import Message from '@/components/ui/Message';

const NotFoundView = () => (
  <PageLayout title="Page not found" size="wide" variant="open">
    <PageLayout.Header />
    <PageLayout.Body>
      <Message title="There is no page at this address." art={<RingOfLight red={4} />}>
        <p>The link may be old, or have a typing mistake in it.</p>
        <Link href="/">Go to the dashboard</Link>
      </Message>
    </PageLayout.Body>
    <PageLayout.Prompts />
  </PageLayout>
);

export default NotFoundView;
