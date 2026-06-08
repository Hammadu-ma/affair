// ============================================
// JUMJ ADMIN - Service Worker v2
// Complete offline support with yellow dot indicator
// ============================================

const CACHE_NAME = 'jumj-admin-v2';
const OFFLINE_URL = '/offline.html';

// Files to cache immediately on install
const PRECACHE_URLS = [
  '/',
  '/admin.html',
  '/members.html',
  '/unpaid.html',
  '/reminders.html',
  '/offline.html',
  '/nav.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
];

// Install event - precache essential files
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => {
        console.log('[SW] Install complete');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Install failed:', error);
      })
  );
});

// Activate event - clean up old caches and claim clients
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[SW] Claiming clients');
      return self.clients.claim();
    })
  );
});

// Helper: Check if request is for HTML
function isHtmlRequest(request) {
  return request.headers.get('accept')?.includes('text/html');
}

// Helper: Check if request is for Firebase/API (don't cache)
function isApiRequest(url) {
  return url.hostname.includes('firebase') || 
         url.hostname.includes('googleapis') ||
         url.hostname.includes('telegram.org') ||
         url.pathname.includes('/api/');
}

// Fetch event - Handle offline gracefully
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  
  // Skip API requests - let them fail normally
  if (isApiRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }
  
  // For HTML pages - Network first, then cache, then offline page
  if (isHtmlRequest(request)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache the fresh response
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(async () => {
          // Try cache
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          // Return offline page
          const offlineResponse = await caches.match(OFFLINE_URL);
          if (offlineResponse) {
            return offlineResponse;
          }
          // Fallback
          return new Response('You are offline. Please check your connection.', {
            status: 503,
            headers: new Headers({ 'Content-Type': 'text/html' })
          });
        })
    );
    return;
  }
  
  // For static assets (CSS, JS, images) - Cache first, then network
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          // Return cached version
          return cachedResponse;
        }
        // Fetch from network and cache
        return fetch(request).then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        });
      })
      .catch(() => {
        // For images, return a placeholder
        if (request.url.match(/\.(jpg|jpeg|png|gif|svg)$/)) {
          return new Response('Image offline', { status: 503 });
        }
        return new Response('Resource not available offline', { status: 503 });
      })
  );
});

// Listen for online/offline events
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
