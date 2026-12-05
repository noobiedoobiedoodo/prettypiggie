import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://prettypiggie.com'),
  title: 'PrettyPiggie.com — Batch #1 Luxury Makeup Preorder Vaults',
  description:
    'Discover Pretty Piggie Makeup’s Batch #1 Preorder Atelier. Customize full-size blush, luminizer, bronzer, eye & tool vaults with up to 20% Founders savings and Free U.S. Shipping.',
  openGraph: {
    title: 'PrettyPiggie.com — Batch #1 Luxury Makeup Preorder Vaults',
    description:
      'Beauty that falls into place. Customize your Pretty Piggie Founders Preorder Vault and unlock up to 20% savings + Free U.S. Shipping.',
    type: 'website',
    url: 'https://prettypiggie.com',
    siteName: 'Pretty Piggie Makeup',
    images: [
      {
        url: '/preorder/hero-atelier-keyart.jpg',
        width: 1200,
        height: 900,
        alt: 'Pretty Piggie Makeup Batch #1 Preorder Editorial Artwork',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PrettyPiggie.com — Batch #1 Luxury Makeup Preorder Vaults',
    description:
      'Customize your Pretty Piggie Founders Preorder Vault and save up to 20% with Free U.S. Express Shipping.',
    images: ['/preorder/hero-atelier-keyart.jpg'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: '#F4B6CB',
};

const EXTENSION_ERROR_GUARD = `
(function() {
  if (typeof window === 'undefined') return;
  function isExtensionOrMetaMaskError(msg, stack) {
    var s = String(msg || '') + ' ' + String(stack || '');
    return (
      s.indexOf('Failed to connect to MetaMask') !== -1 ||
      s.indexOf('chrome-extension://') !== -1 ||
      s.indexOf('moz-extension://') !== -1 ||
      s.indexOf('nkbihfbeogaeaoehlefnkodbefgpgknn') !== -1
    );
  }
  window.addEventListener(
    'error',
    function(event) {
      var msg = event && (event.message || (event.error && event.error.message));
      var stack = event && (event.filename || (event.error && event.error.stack));
      if (isExtensionOrMetaMaskError(msg, stack)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return true;
      }
    },
    true
  );
  window.addEventListener(
    'unhandledrejection',
    function(event) {
      var reason = event && event.reason;
      var msg = reason && (reason.message || String(reason));
      var stack = reason && reason.stack;
      if (isExtensionOrMetaMaskError(msg, stack)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return true;
      }
    },
    true
  );
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: EXTENSION_ERROR_GUARD }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
