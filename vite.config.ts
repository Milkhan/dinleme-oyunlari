import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    ...(process.env.VITEST ? [] : [cloudflare()]),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/*.svg'],
      manifest: {
        name: 'Dinleme Becerisi Oyunları',
        short_name: 'Dinleme Oyunları',
        description: '0–6 yaş çocuklar için Türkçe ev ortamı dinleme oyunları',
        theme_color: '#1E5E55',
        background_color: '#FAF7F2',
        display: 'standalone',
        lang: 'tr',
        orientation: 'any',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,json}', 'audio/sfx/*.mp3', 'audio/tr-v2/*.mp3'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/audio\/tr-v2\/.*\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'turkish-audio-pack-v2',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 180,
              },
            },
          },
        ],
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});
