import type { Metadata } from 'next';
import { GAMES } from '@/data/gamesList';

export const metadata: Metadata = {
  title: 'Games',
  description: `Play ${GAMES.length} free games for DOS, the NES and the Game Boy family, DOOM among them, right in the browser on a virtual CRT.`,
};

export default function GamesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
