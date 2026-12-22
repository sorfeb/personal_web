'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';

const GlobalWMPPlayer = dynamic(() => import('./GlobalWMPPlayer'), { ssr: false });

/**
 * Loads the player the first time something opens it. The skin interpreter is
 * the heaviest code on the site and sat in every page's bundle.
 */
export default function WMPPlayerHost() {
  const { isVisible } = useWMPPlayerContext();
  const [hasOpened, setHasOpened] = useState(false);
  if (isVisible && !hasOpened) setHasOpened(true);

  return hasOpened ? <GlobalWMPPlayer /> : null;
}
