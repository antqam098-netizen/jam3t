const CACHE_NAME = 'jamati-pwa-cache-v1';
const urlsToCache = [
    '.',
    'index.html',
    'style.css',
    'app.js',
    'pdf-generator.js',
    'manifest.json',
    'service-worker-registration.js',
    'icons/icon-192x192.png',
    'icons/icon-512x512.png',
    'https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Tajawal:wght@400;700&display=swap'
];

// Install event - cache resources
self.addEventListener('install', event => {
    console.log('Service Worker installing...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
            .then(() => {
                console.log('All resources cached');
                return self.skipWaiting();
            })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
    console.log('Service Worker activating...');
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log('Service Worker activated');
            return self.clients.claim();
        })
    );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Return cached version or fetch from network
                if (response) {
                    return response;
                }
                return fetch(event.request);
            })
            .catch(() => {
                // If both cache and network fail, return offline page
                if (event.request.destination === 'document') {
                    return caches.match('index.html');
                }
            })
    );
});

// Notification click event
self.addEventListener('notificationclick', event => {
    console.log('Notification clicked:', event.notification.tag);
    event.notification.close();

    event.waitUntil(
        clients.matchAll({ type: 'window' }).then(clientList => {
            // If app is already open, focus it
            for (const client of clientList) {
                if (client.url === self.registration.scope && 'focus' in client) {
                    return client.focus();
                }
            }
            // If app is not open, open it
            if (clients.openWindow) {
                return clients.openWindow('/');
            }
        })
    );
});

// Background sync for notifications
self.addEventListener('sync', event => {
    console.log('Background sync triggered:', event.tag);
    
    if (event.tag === 'schedule-notifications') {
        event.waitUntil(scheduleNotifications());
    }
});

// Message event - handle messages from main thread
self.addEventListener('message', event => {
    console.log('Service Worker received message:', event.data);
    
    if (event.data && event.data.type === 'SCHEDULE_NOTIFICATIONS') {
        scheduleNotifications(event.data.lectures, event.data.settings);
    }
    
    if (event.data && event.data.type === 'CANCEL_NOTIFICATIONS') {
        cancelAllNotifications();
    }
});

// Notification scheduling functions
async function scheduleNotifications(lectures = null, settings = null) {
    try {
        // Get data from IndexedDB or localStorage if not provided
        if (!lectures || !settings) {
            const data = await getStoredData();
            lectures = lectures || data.lectures;
            settings = settings || data.settings;
        }

        if (!lectures || !settings || !settings.notificationsEnabled) {
            console.log('Notifications disabled or no data available');
            return;
        }

        // Cancel existing notifications
        await cancelAllNotifications();

        // Schedule morning notifications
        scheduleMorningNotifications(lectures, settings);

        // Schedule lecture reminder notifications
        scheduleLectureReminders(lectures);

        console.log('Notifications scheduled successfully');
    } catch (error) {
        console.error('Error scheduling notifications:', error);
    }
}

function scheduleMorningNotifications(lectures, settings) {
    const morningTime = settings.morningNotificationTime || '06:00';
    const [hours, minutes] = morningTime.split(':').map(Number);

    // Schedule for the next 7 days
    for (let i = 0; i < 7; i++) {
        const notificationDate = new Date();
        notificationDate.setDate(notificationDate.getDate() + i);
        notificationDate.setHours(hours, minutes, 0, 0);

        // Skip if time has already passed today
        if (i === 0 && notificationDate <= new Date()) {
            continue;
        }

        const dayKey = getDayKeyFromDate(notificationDate);
        const dayLectures = lectures.filter(lecture => lecture.day === dayKey);

        if (dayLectures.length > 0) {
            const notificationId = `morning-${dayKey}-${notificationDate.getTime()}`;
            const dayName = getDayNameArabic(dayKey);
            
            scheduleNotification({
                id: notificationId,
                title: `جامعتي - ${dayName}`,
                body: `لديك ${dayLectures.length} محاضرة اليوم`,
                icon: 'icons/icon-192x192.png',
                badge: 'icons/icon-192x192.png',
                tag: 'morning-notification',
                timestamp: notificationDate.getTime(),
                data: {
                    type: 'morning',
                    day: dayKey,
                    lectureCount: dayLectures.length
                }
            });
        }
    }
}

function scheduleLectureReminders(lectures) {
    const now = new Date();
    
    lectures.forEach(lecture => {
        // Schedule for the next 7 days
        for (let i = 0; i < 7; i++) {
            const lectureDate = new Date();
            lectureDate.setDate(lectureDate.getDate() + i);
            
            const dayKey = getDayKeyFromDate(lectureDate);
            if (lecture.day !== dayKey) continue;

            const [hours, minutes] = lecture.startTime.split(':').map(Number);
            lectureDate.setHours(hours, minutes, 0, 0);

            // Schedule notification 30 minutes before
            const notificationTime = new Date(lectureDate.getTime() - 30 * 60 * 1000);

            // Skip if notification time has passed
            if (notificationTime <= now) continue;

            const notificationId = `lecture-${lecture.id}-${lectureDate.getTime()}`;
            const doctorInfo = lecture.doctorName ? ` — د. ${lecture.doctorName}` : '';
            
            scheduleNotification({
                id: notificationId,
                title: `محاضرة خلال 30 دقيقة`,
                body: `${lecture.name} — ${formatTimeArabic(lecture.startTime)}${doctorInfo} — ${lecture.type} — ${lecture.location}`,
                icon: 'icons/icon-192x192.png',
                badge: 'icons/icon-192x192.png',
                tag: `lecture-${lecture.id}`,
                timestamp: notificationTime.getTime(),
                data: {
                    type: 'lecture-reminder',
                    lectureId: lecture.id,
                    lectureName: lecture.name,
                    startTime: lecture.startTime,
                    location: lecture.location
                }
            });
        }
    });
}

function scheduleNotification(notificationData) {
    const delay = notificationData.timestamp - Date.now();
    
    if (delay <= 0) {
        console.log('Notification time has passed:', notificationData.id);
        return;
    }

    setTimeout(() => {
        if (Notification.permission === 'granted') {
            self.registration.showNotification(notificationData.title, {
                body: notificationData.body,
                icon: notificationData.icon,
                badge: notificationData.badge,
                tag: notificationData.tag,
                data: notificationData.data,
                requireInteraction: true,
                actions: [
                    {
                        action: 'view',
                        title: 'عرض الجدول'
                    },
                    {
                        action: 'dismiss',
                        title: 'إغلاق'
                    }
                ]
            });
            console.log('Notification shown:', notificationData.id);
        }
    }, delay);

    console.log(`Notification scheduled: ${notificationData.id} in ${Math.round(delay / 1000)} seconds`);
}

async function cancelAllNotifications() {
    try {
        const notifications = await self.registration.getNotifications();
        notifications.forEach(notification => notification.close());
        console.log(`Cancelled ${notifications.length} notifications`);
    } catch (error) {
        console.error('Error cancelling notifications:', error);
    }
}

async function getStoredData() {
    try {
        // Try to get data from the main thread
        const clients = await self.clients.matchAll();
        if (clients.length > 0) {
            return new Promise((resolve) => {
                clients[0].postMessage({ type: 'GET_DATA' });
                
                // Set a timeout in case no response
                setTimeout(() => {
                    resolve({ lectures: [], settings: { notificationsEnabled: false } });
                }, 1000);
            });
        }
        
        // Fallback: return empty data
        return { lectures: [], settings: { notificationsEnabled: false } };
    } catch (error) {
        console.error('Error getting stored data:', error);
        return { lectures: [], settings: { notificationsEnabled: false } };
    }
}

// Utility functions
function getDayKeyFromDate(date) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[date.getDay()];
}

function getDayNameArabic(dayKey) {
    const days = {
        'sunday': 'الأحد',
        'monday': 'الاثنين',
        'tuesday': 'الثلاثاء',
        'wednesday': 'الأربعاء',
        'thursday': 'الخميس',
        'friday': 'الجمعة',
        'saturday': 'السبت'
    };
    return days[dayKey] || dayKey;
}

function formatTimeArabic(time) {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'مساءً' : 'صباحاً';
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
}

// Periodic notification rescheduling (every 24 hours)
setInterval(() => {
    console.log('Rescheduling notifications...');
    scheduleNotifications();
}, 24 * 60 * 60 * 1000); // 24 hours


