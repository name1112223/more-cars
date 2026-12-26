import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function copyStaticAssets() {
  const distDir = path.resolve(__dirname, 'dist');
  if (!fs.existsSync(distDir)) return;

  ['css', 'js', 'images'].forEach((folder) => {
    const srcFolder = path.resolve(__dirname, folder);
    const destFolder = path.resolve(distDir, folder);
    if (fs.existsSync(srcFolder)) {
      fs.cpSync(srcFolder, destFolder, { recursive: true, force: true });
    }
  });

  const nojekyll = path.resolve(__dirname, '.nojekyll');
  if (fs.existsSync(nojekyll)) {
    fs.copyFileSync(nojekyll, path.resolve(distDir, '.nojekyll'));
  }
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'copy-static-site-assets',
        apply: 'build',
        writeBundle() {
          copyStaticAssets();
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: '全球汽車性能圖鑑',
          short_name: '汽車性能圖鑑',
          description:
            '彙整全球十五國兩百五十輛跨世代性能車款，支援離線查閱、紐柏林圈速換算、夢幻車庫挑戰與性能盲測問答。',
          lang: 'zh-Hant',
          theme_color: '#0b0e14',
          background_color: '#0b0e14',
          display: 'standalone',
          orientation: 'any',
          scope: './',
          start_url: './',
          categories: ['auto', 'reference', 'utilities'],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: [
            'index.html',
            'css/**/*.css',
            'js/**/*.js',
            'icon.svg',
            'pwa-*.png',
            'apple-touch-icon.png',
            'manifest.webmanifest',
          ],
          globIgnores: ['images/**', '**/node_modules/**'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/images\/.*\.(?:png|jpg|jpeg|webp|svg|avif)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'car-atlas-images-v1',
                expiration: {
                  maxEntries: 300,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts-css-v1',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfont-v1',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
