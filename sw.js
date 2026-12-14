/**
 * @file sw.js
 * @description Service Worker para la PWA "Gestión de Taller OT".
 * Maneja el cache de assets estáticos para funcionamiento offline.
 * Estrategia:
 *   - Assets estáticos (index.html, manifest, CDNs): Cache-First con precarga.
 *   - API de Supabase: Network-First (no se cachean datos de usuario).
 *   - Resto: Cache-First con fallback a red.
 * @version 2.0
 */

/** @type {string} Nombre del cache actual. Incrementar para forzar renovación. */
const CACHE_NAME = 'taller-ot-v2';

/** @type {string[]} Assets estáticos a precachear para uso offline. */
const ASSETS = [
  'index.html',
  'manifest.json',
  'icon.png',
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];

/** @type {RegExp} Hosts de Supabase cuyas peticiones no deben cachearse (datos de usuario). */
const SUPASE_HOST_REGEX = /supabase\.co/;

/**
 * Evento 'install' - Se ejecuta cuando el SW se instala por primera vez.
 * Precachea los assets estáticos y salta la espera para activarse inmediatamente.
 * @param {ExtendableEvent} e - Evento de instalación
 */
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

/**
 * Evento 'activate' - Limpia caches antiguos y reclama clientes inmediatamente.
 * @param {ExtendableEvent} e - Evento de activación
 */
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

/**
 * Evento 'fetch' - Intercepta peticiones de red.
 * - Assets estáticos (mismo origen + CDNs listados): Cache-First.
 * - Supabase API: Network-First (no se cachean datos de usuario).
 * - Resto: Cache-First con fallback a red.
 * @param {FetchEvent} e - Evento de petición HTTP
 */
self.addEventListener('fetch', (e) => {
  const url = e.request.url;

  // Peticiones a Supabase (Auth, Postgres, Storage): Network-First, sin cache.
  if (SUPASE_HOST_REGEX.test(url)) {
    e.respondWith(
      fetch(e.request).catch(() => caches.match(e.request))
    );
    return;
  }

  // Assets estáticos y resto: Cache-First con fallback a red.
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((response) => {
        // Solo cachear respuestas GET exitosas de mismo origen o CDNs listados.
        if (e.request.method === 'GET' && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseClone));
        }
        return response;
      });
    })
  );
});
