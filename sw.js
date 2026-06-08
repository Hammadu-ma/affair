// ============================================
// JUMJ ADMIN - Service Worker
// Beautiful offline indicator with yellow dot
// ============================================

const CACHE_NAME = 'jumj-admin-v1';
const OFFLINE_PAGE = '/offline.html';

// Assets to cache for offline access
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/admin.html',
  '/members.html',
  '/unpaid.html',
  '/reminders.html',
  '/offline.html',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - network first with cache fallback
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    event.respondWith(fetch(request));
    return;
  }
  
  // Skip Firebase and external APIs
  if (url.hostname.includes('firebase') || 
      url.hostname.includes('googleapis') ||
      url.hostname.includes('telegram.org')) {
    event.respondWith(fetch(request));
    return;
  }
  
  // Network first strategy for HTML pages
  if (request.headers.get('accept').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache the fresh response
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
          return response;
        })
        .catch(() => {
          // Return offline page from cache
          return caches.match(OFFLINE_PAGE).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return new Response('You are offline. Please check your connection.', {
              status: 503,
              headers: new Headers({ 'Content-Type': 'text/html' })
            });
          });
        })
    );
    return;
  }
  
  // Cache first for static assets
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((response) => {
        // Cache valid responses
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return response;
      });
    }).catch(() => {
      // Return offline page for navigation requests
      if (request.headers.get('accept').includes('text/html')) {
        return caches.match(OFFLINE_PAGE);
      }
      return new Response('Offline - Please check your connection', {
        status: 503
      });
    })
  );
});

// Listen for online/offline events to notify clients
self.addEventListener('online', () => {
  console.log('[SW] Online');
  self.clients.matchAll().then((clients) => {
    clients.forEach((client) => {
      client.postMessage({ type: 'ONLINE' });
    });
  });
});

self.addEventListener('offline', () => {
  console.log('[SW] Offline');
  self.clients.matchAll().then((clients) => {
    clients.forEach((client) => {
      client.postMessage({ type: 'OFFLINE' });
    });
  });
});
