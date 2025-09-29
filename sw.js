// Service Worker para GestorPro
const CACHE_NAME = 'gestorpro-v1.0.0';
const STATIC_CACHE = 'gestorpro-static-v1.0.0';
const DYNAMIC_CACHE = 'gestorpro-dynamic-v1.0.0';

// Archivos a cachear estáticamente
const STATIC_FILES = [
    '/',
    '/index.html',
    '/admin.html',
    '/login.html',
    '/manifest.json',
    'https://cdn.tailwindcss.com',
    'https://unpkg.com/vue@3/dist/vue.esm-browser.js',
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
    'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];

// Instalación del Service Worker
self.addEventListener('install', (event) => {
    console.log('Service Worker instalando...');
    
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('Cacheando archivos estáticos');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('Service Worker instalado correctamente');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('Error en la instalación del Service Worker:', error);
            })
    );
});

// Activación del Service Worker
self.addEventListener('activate', (event) => {
    console.log('Service Worker activando...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
                            console.log('Eliminando cache antiguo:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('Service Worker activado correctamente');
                return self.clients.claim();
            })
    );
});

// Interceptar peticiones
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Estrategia de cache para diferentes tipos de recursos
    if (request.method === 'GET') {
        // Archivos estáticos (HTML, CSS, JS)
        if (request.destination === 'document' || 
            request.destination === 'script' || 
            request.destination === 'style') {
            event.respondWith(cacheFirst(request, STATIC_CACHE));
        }
        // Imágenes
        else if (request.destination === 'image') {
            event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
        }
        // API calls (Firebase)
        else if (url.hostname.includes('firebase') || url.hostname.includes('googleapis')) {
            event.respondWith(networkFirst(request, DYNAMIC_CACHE));
        }
        // Otros recursos
        else {
            event.respondWith(networkFirst(request, DYNAMIC_CACHE));
        }
    }
});

// Estrategia Cache First
async function cacheFirst(request, cacheName) {
    try {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }
        
        const networkResponse = await fetch(request);
        if (networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    } catch (error) {
        console.error('Error en cacheFirst:', error);
        return new Response('Error de conexión', { status: 503 });
    }
}

// Estrategia Network First
async function networkFirst(request, cacheName) {
    try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }
        return networkResponse;
    } catch (error) {
        console.log('Red no disponible, usando cache:', error);
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }
        return new Response('Contenido no disponible offline', { status: 503 });
    }
}

// Manejo de mensajes del cliente
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'GET_VERSION') {
        event.ports[0].postMessage({ version: CACHE_NAME });
    }
});

// Sincronización en segundo plano
self.addEventListener('sync', (event) => {
    if (event.tag === 'background-sync') {
        event.waitUntil(doBackgroundSync());
    }
});

async function doBackgroundSync() {
    try {
        // Aquí puedes implementar sincronización de datos offline
        console.log('Sincronizando datos en segundo plano...');
        
        // Ejemplo: sincronizar pedidos offline
        const offlineOrders = await getOfflineOrders();
        for (const order of offlineOrders) {
            await syncOrder(order);
        }
    } catch (error) {
        console.error('Error en sincronización en segundo plano:', error);
    }
}

// Función para obtener pedidos offline (ejemplo)
async function getOfflineOrders() {
    // Implementar lógica para obtener pedidos guardados offline
    return [];
}

// Función para sincronizar pedido (ejemplo)
async function syncOrder(order) {
    // Implementar lógica para sincronizar pedido con el servidor
    console.log('Sincronizando pedido:', order);
}

// Manejo de notificaciones push
self.addEventListener('push', (event) => {
    if (event.data) {
        const data = event.data.json();
        const options = {
            body: data.body,
            icon: '/icons/icon-192x192.png',
            badge: '/icons/icon-72x72.png',
            vibrate: [100, 50, 100],
            data: {
                dateOfArrival: Date.now(),
                primaryKey: 1
            },
            actions: [
                {
                    action: 'explore',
                    title: 'Ver detalles',
                    icon: '/icons/icon-72x72.png'
                },
                {
                    action: 'close',
                    title: 'Cerrar',
                    icon: '/icons/icon-72x72.png'
                }
            ]
        };
        
        event.waitUntil(
            self.registration.showNotification(data.title, options)
        );
    }
});

// Manejo de clicks en notificaciones
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    
    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

// Función para limpiar cache antiguo
async function cleanOldCaches() {
    const cacheNames = await caches.keys();
    const currentCaches = [STATIC_CACHE, DYNAMIC_CACHE];
    
    for (const cacheName of cacheNames) {
        if (!currentCaches.includes(cacheName)) {
            await caches.delete(cacheName);
            console.log('Cache eliminado:', cacheName);
        }
    }
}

// Limpiar cache cada 7 días
setInterval(cleanOldCaches, 7 * 24 * 60 * 60 * 1000); 