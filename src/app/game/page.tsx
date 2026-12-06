import type { Metadata } from 'next';
import { PrettyPiggiesGameApp } from '@/components/game/PrettyPiggiesGameApp';

export const metadata: Metadata = {
  title: 'Pretty Piggies: The Game — Catch Makeup & Win Real Discounts',
  description:
    'Push falling Pretty Piggie luxury cosmetics up and over into the makeup bag! Pop 24K Sparkle Orbs, unlock unique promo codes for real makeup, and create your free Pretty Piggie doll.',
  openGraph: {
    title: 'Pretty Piggies: The Game — Catch Makeup & Win Real Discounts!',
    description:
      'Repel falling luxury makeup up & over into the Pretty Piggie bag, unlock unique real-makeup promo codes (3%–8% OFF), and make your free Pretty Piggie doll!',
    type: 'website',
    url: 'https://prettypiggie.com/game',
    siteName: 'Pretty Piggie Makeup',
    images: [
      {
        url: '/game/pretty-piggies-game-og.jpg',
        width: 1200,
        height: 675,
        alt: 'Pretty Piggies: The Game — Falling Pretty Piggie Luxury Makeup Arcade Game',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pretty Piggies: The Game — Catch Makeup & Win Real Discounts!',
    description:
      'Push falling Pretty Piggie cosmetics up & over into the bag to unlock unique promo codes for real makeup.',
    images: ['/game/pretty-piggies-game-og.jpg'],
  },
};

export default function PrettyPiggiesGamePage() {
  return <PrettyPiggiesGameApp />;
}
