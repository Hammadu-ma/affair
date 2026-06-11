const APP_VERSION = '5.6.6'; // 🔁 Change this when deploying updates
const STATIC_CACHE = `static-cache-v${APP_VERSION}`;
const RUNTIME_CACHE = `runtime-cache-v${APP_VERSION}`;

// 📊 Adaptive timeouts based on connection type
const TIMEOUTS = {
  'slow-2g': 15000,    // 15 seconds for very slow connections
  '2g': 10000,         // 10 seconds for 2G
  '3g': 7000,          // 7 seconds for 3G
  '4g': 5000,          // 5 seconds for 4G
  'unknown': 8000,     // 8 seconds default
  'offline': 0         // No timeout if we know we're offline
};

// Get appropriate timeout based on connection
function getTimeout() {
  if (!navigator) return TIMEOUTS.unknown;
  
  const connection = navigator.connection || 
                    navigator.mozConnection || 
                    navigator.webkitConnection;
  
  if (!connection) return TIMEOUTS.unknown;
  if (connection.effectiveType) return TIMEOUTS[connection.effectiveType] || TIMEOUTS.unknown;
  if (connection.saveData) return TIMEOUTS['slow-2g']; // Data saver = slower
  
  return TIMEOUTS.unknown;
}

// Core files that MUST be cached (only essential files)
const CORE_FILES = [
  '/',
  '/index.html',
  '/admin.html',
  '/payments.html',
  '/unpaid.html',
  '/profile.html',
  '/upgrade.html',
  '/payment.html',
  '/offline.html',
  '/manifest.json',
  '/icon-152x152.png',
  '/icon-192x192.png'
];

// CSS files (only essential)
const CSS_FILES = [
  '/css/user.css'
];

// JS files (only essential)
const JS_FILES = [
  '/js/dashboard.js',
  '/js/login.js',
  '/js/register.js',
  '/offline-sync.js'
];

// Combine all static assets
const STATIC_ASSETS = [...CORE_FILES, ...CSS_FILES, ...JS_FILES];

// File extensions to cache (whitelist)
const CACHE_EXTENSIONS = ['.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp'];

// Helper: Check if URL should be cached
function shouldCache(url) {
  const urlObj = new URL(url, self.location.origin);
  
  // Only cache same-origin requests
  if (urlObj.origin !== self.location.origin) return false;
  
  // Don't cache Firebase endpoints
  if (urlObj.pathname.includes('firestore') || 
      urlObj.pathname.includes('firebase') ||
      urlObj.pathname.includes('auth')) {
    return false;
  }
  
  // Don't cache API calls
  if (urlObj.pathname.includes('/api/')) return false;
  
  // Check file extension
  const ext = urlObj.pathname.split('.').pop().toLowerCase();
  if (CACHE_EXTENSIONS.includes(`.${ext}`)) return true;
  
  // Cache HTML pages without extension
  if (urlObj.pathname === '/' || urlObj.pathname.endsWith('.html')) return true;
  
  return false;
}

// ================= INSTALL =================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing version:', APP_VERSION);
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => {
      console.log('[SW] Precaching static assets...');
      return Promise.allSettled(
        STATIC_ASSETS.map(url => 
          cache.add(url).catch(err => console.warn(`[SW] Failed to cache: ${url}`, err))
        )
      );
    }).then(() => {
      // Force waiting worker to become active
      return self.skipWaiting();
    })
  );
});

// ================= ACTIVATE =================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating version:', APP_VERSION);
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys
          .filter(key => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
          .map(key => {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          })
      );
    }).then(() => {
      console.log('[SW] Claiming clients...');
      // Take control of all clients immediately
      return self.clients.claim();
    })
  );
});

// ================= UPDATE BUTTON SUPPORT =================
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('[SW] Skip waiting triggered');
    self.skipWaiting();
  }
});

// ================= FETCH WITH SMART TIMEOUT =================
function fetchWithTimeout(request, timeout, abortController = null) {
  // If no timeout needed or offline mode
  if (timeout === 0) return fetch(request);
  
  // Use AbortController for more reliable timeouts
  const controller = abortController || new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  return fetch(request, { signal: controller.signal })
    .then(response => {
      clearTimeout(timeoutId);
      return response;
    })
    .catch(error => {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`Network timeout after ${timeout}ms`);
      }
      throw error;
    });
}

// Retry failed requests with exponential backoff
async function fetchWithRetry(request, maxRetries = 2) {
  let lastError;
  let timeout = getTimeout();
  
  for (let i = 0; i <= maxRetries; i++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(request, { signal: controller.signal });
      clearTimeout(timeoutId);
      
      if (response.ok) return response;
      
      // Don't retry client errors (4xx except 408, 429)
      if (response.status >= 400 && response.status < 500 && 
          response.status !== 408 && response.status !== 429) {
        return response;
      }
      
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
      
      // Exponential backoff before retry
      if (i < maxRetries) {
        const delay = Math.pow(2, i) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        timeout = timeout * 1.5; // Increase timeout for retries
      }
    }
  }
  
  throw lastError;
}

// ================= FETCH EVENT =================
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;
  
  // Skip Firebase/Firestore requests
  const url = event.request.url;
  if (url.includes('firestore.googleapis.com') || 
      url.includes('firebase') ||
      url.includes('auth')) {
    return;
  }
  
  // Skip analytics
  if (url.includes('analytics') || url.includes('telegram')) {
    return;
  }
  
  event.respondWith((async () => {
    const cachedResponse = await caches.match(event.request);
    const isHTML = event.request.destination === 'document' || 
                   event.request.url.endsWith('.html') ||
                   event.request.url === self.location.origin + '/';
    
    // For HTML documents: Network-first with longer timeout and cache fallback
    if (isHTML) {
      try {
        console.log('[SW] Fetching HTML:', event.request.url);
        // Use longer timeout for HTML pages (critical content)
        const htmlTimeout = Math.max(getTimeout(), 10000);
        const response = await fetchWithTimeout(event.request, htmlTimeout);
        
        if (response.ok) {
          const responseClone = response.clone();
          if (shouldCache(event.request.url)) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(event.request, responseClone);
          }
          return response;
        }
        
        // If response not ok, try cache
        if (cachedResponse) return cachedResponse;
        return response;
        
      } catch (err) {
        console.log('[SW] Network failed, using cached HTML:', event.request.url);
        if (cachedResponse) return cachedResponse;
        return caches.match('/offline.html');
      }
    }
    
    // For static assets (CSS, JS, Images): Stale-while-revalidate
    if (shouldCache(event.request.url)) {
      // Return cache immediately, update in background
      if (cachedResponse) {
        console.log('[SW] Static from cache:', event.request.url.split('/').pop());
        
        // Update cache in background (don't await)
        fetchWithRetry(event.request, 1)
          .then(response => {
            if (response && response.ok) {
              caches.open(RUNTIME_CACHE).then(cache => {
                cache.put(event.request, response);
                console.log('[SW] Background update completed:', event.request.url.split('/').pop());
              });
            }
          })
          .catch(err => console.log('[SW] Background update failed (non-critical):', err.message));
        
        return cachedResponse;
      }
      
      // No cache available, try network with retry
      try {
        console.log('[SW] Fetching static (not cached):', event.request.url.split('/').pop());
        const response = await fetchWithRetry(event.request, 2);
        
        if (response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(event.request, response.clone());
        }
        return response;
      } catch (err) {
        console.log('[SW] Network failed for static:', event.request.url);
        return new Response('Resource not available offline', { status: 503 });
      }
    }
    
    // For API and other requests: Network-first with fallback
    try {
      // Use adaptive timeout
      const timeout = getTimeout();
      const response = await fetchWithTimeout(event.request, timeout);
      
      // Cache successful responses that should be cached
      if (response.ok && shouldCache(event.request.url)) {
        const cache = await caches.open(RUNTIME_CACHE);
        cache.put(event.request, response.clone());
      }
      return response;
      
    } catch (err) {
      console.log('[SW] Network failed, falling back to cache:', event.request.url);
      if (cachedResponse) return cachedResponse;
      
      // Special handling for images
      if (event.request.destination === 'image') {
        return new Response('Image not available offline', { status: 503 });
      }
      
      return new Response('You are offline', { status: 503, statusText: 'Service Unavailable' });
    }
  })());
});

// ================= BACKGROUND SYNC =================
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-pending-writes') {
    console.log('[SW] Background sync triggered');
    event.waitUntil(syncPendingWrites());
  }
});

async function syncPendingWrites() {
  console.log('[SW] Syncing pending writes...');
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({ type: 'SYNC_TRIGGERED' });
  });
}

// Listen to online/offline events
self.addEventListener('online', () => {
  console.log('[SW] Device is online');
  // Try to sync pending operations
  self.registration.sync.register('sync-pending-writes').catch(() => {
    console.log('[SW] Background sync not supported');
  });
});

self.addEventListener('offline', () => {
  console.log('[SW] Device is offline');
});
