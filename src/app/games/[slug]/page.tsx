import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import GamePlayer from '@/components/GamePlayer';
import { GAMES, PLATFORMS, getGameBySlug } from '@/data/gamesList';

interface GamePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return GAMES.map((game) => ({ slug: game.slug }));
}

export async function generateMetadata({ params }: GamePageProps): Promise<Metadata> {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) return { title: 'Games' };
  return {
    title: `${game.title} (${game.year})`,
    description: `Play ${game.title} (${PLATFORMS[game.platform].name}) in the browser. ${game.blurb}`,
  };
}

export default async function GamePage({ params }: GamePageProps) {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
