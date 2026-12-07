import type { Metadata, Viewport } from 'next';
import InstallBanner from './InstallBanner';

export const metadata: Metadata = {
  title: 'V5 Técnico Campo',
  description: 'Aplicativo de campo para técnicos - instalações, ordens de serviço e geolocalização',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'V5 Técnico',
    startupImage: '/icons/icon-512x512.png',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: '/icons/icon-192x192.png',
    apple: '/icons/icon-192x192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#10b981',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function TecnicoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <InstallBanner />
      <ServiceWorkerRegistrar />
    </>
  );
}

function ServiceWorkerRegistrar() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js', { scope: '/tecnico' })
                .then(function(reg) {
                  console.log('✅ SW registrado:', reg.scope);
                  // Verifica atualizações a cada 30min
                  setInterval(function() { reg.update(); }, 1800000);
                })
                .catch(function(err) {
                  console.log('SW erro:', err);
                });
            });
          }
        `,
      }}
    />
  );
}
