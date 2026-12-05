import type { Metadata } from 'next';
import { PrettyPiggieBoutiqueApp } from '@/components/PrettyPiggieBoutiqueApp';

export const metadata: Metadata = {
  title: '3D Virtual Makeup Boutique — PrettyPiggie.com',
  description:
    'Step inside Pretty Piggie Makeup’s mobile-first 3D virtual beauty showroom, explore the Chandelier Rotunda, inspect 360° cosmetics, and shop verified in-stock shades.',
  openGraph: {
    title: 'PrettyPiggie.com — 3D Virtual Makeup Boutique',
    description:
      'Step inside Pretty Piggie Makeup’s futuristic blush-pink & rose-gold 3D makeup store.',
    type: 'website',
    url: 'https://prettypiggie.com/boutique',
    siteName: 'Pretty Piggie Makeup',
    images: [
      {
        url: '/design-reference/rotunda-chandelier.png',
        width: 1200,
        height: 630,
        alt: 'Pretty Piggie Makeup 3D Virtual Boutique Rotunda',
      },
    ],
  },
};

export default function BoutiquePage() {
  return <PrettyPiggieBoutiqueApp />;
}
