// جامعتي PWA - Main Application Logic
class JamatiApp {
    constructor() {
        this.lectures = [];
        this.currentDay = 'sunday';
        this.currentEditingId = null;
        this.settings = {
            morningNotificationTime: '06:00',
            notificationsEnabled: true
        };
        
        this.init();
    }

    async init() {
        await this.loadData();
        this.setupEventListeners();
        this.loadSettings();
        this.displayLectures();
        this.updateNotificationStatus();
    }

    // Data Management
    async loadData() {
        try {
            const savedLectures = localStorage.getItem('jamati-lectures');
            if (savedLectures) {
                this.lectures = JSON.parse(savedLectures);
            }
        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    saveData() {
        try {
            localStorage.setItem('jamati-lectures', JSON.stringify(this.lectures));
        } catch (error) {
            console.error('Error saving data:', error);
        }
    }

    loadSettings() {
        try {
            const savedSettings = localStorage.getItem('jamati-settings');
            if (savedSettings) {
                this.settings = { ...this.settings, ...JSON.parse(savedSettings) };
            }
            
            // Update UI with loaded settings
            document.getElementById('morning-notification-time').value = this.settings.morningNotificationTime;
            document.getElementById('enable-notifications').checked = this.settings.notificationsEnabled;
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    saveSettings() {
        try {
            localStorage.setItem('jamati-settings', JSON.stringify(this.settings));
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    // Event Listeners
    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Day navigation
        document.querySelectorAll('.day-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.switchDay(e.target.dataset.day);
            });
        });

        // Lecture form
        document.getElementById('lecture-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLectureSubmit();
        });

        // Cancel edit
        document.getElementById('cancel-edit-btn').addEventListener('click', () => {
            this.cancelEdit();
        });

        // Search
        document.getElementById('search-input').addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        // Settings
        document.getElementById('morning-notification-time').addEventListener('change', (e) => {
            this.settings.morningNotificationTime = e.target.value;
            this.saveSettings();
        });

        document.getElementById('enable-notifications').addEventListener('change', (e) => {
            this.settings.notificationsEnabled = e.target.checked;
            this.saveSettings();
        });

        document.getElementById('request-notification-permission').addEventListener('click', () => {
            this.requestNotificationPermission();
        });

        document.getElementById('clear-all-data').addEventListener('click', () => {
            this.clearAllData();
        });

        // Action buttons
        document.getElementById('export-pdf-btn').addEventListener('click', () => {
            this.exportToPDF();
        });

        document.getElementById('test-notifications-btn').addEventListener('click', () => {
            this.testNotifications();
        });
    }

    // Tab Management
    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');

        // Refresh lectures if switching to schedule tab
        if (tabName === 'schedule') {
            this.displayLectures();
        }
    }

    // Day Management
    switchDay(day) {
        this.currentDay = day;
        
        // Update day tabs
        document.querySelectorAll('.day-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`[data-day="${day}"]`).classList.add('active');

        this.displayLectures();
    }

    // Lecture Management
    handleLectureSubmit() {
        const formData = {
            name: document.getElementById('lecture-name').value.trim(),
            type: document.getElementById('lecture-type').value,
            groupNumber: document.getElementById('group-number').value.trim(),
            doctorName: document.getElementById('doctor-name').value.trim(),
            startTime: document.getElementById('start-time').value,
            location: document.getElementById('location').value.trim(),
            day: document.getElementById('day').value
        };

        // Validation
        if (!formData.name || !formData.type || !formData.startTime || !formData.location || !formData.day) {
            alert('يرجى ملء جميع الحقول المطلوبة');
            return;
        }

        if (this.currentEditingId) {
            // Update existing lecture
            const lectureIndex = this.lectures.findIndex(l => l.id === this.currentEditingId);
            if (lectureIndex !== -1) {
                this.lectures[lectureIndex] = { ...formData, id: this.currentEditingId };
            }
            this.currentEditingId = null;
            document.getElementById('cancel-edit-btn').style.display = 'none';
        } else {
            // Add new lecture
            const newLecture = {
                ...formData,
                id: Date.now().toString()
            };
            this.lectures.push(newLecture);
        }

        this.saveData();
        this.clearForm();
        this.displayLectures();
        this.switchTab('schedule');
        
        // Show success message
        this.showMessage('تم حفظ المحاضرة بنجاح!', 'success');
    }

    editLecture(id) {
        const lecture = this.lectures.find(l => l.id === id);
        if (!lecture) return;

        // Fill form with lecture data
        document.getElementById('lecture-name').value = lecture.name;
        document.getElementById('lecture-type').value = lecture.type;
        document.getElementById('group-number').value = lecture.groupNumber || '';
        document.getElementById('doctor-name').value = lecture.doctorName || '';
        document.getElementById('start-time').value = lecture.startTime;
        document.getElementById('location').value = lecture.location;
        document.getElementById('day').value = lecture.day;

        this.currentEditingId = id;
        document.getElementById('cancel-edit-btn').style.display = 'block';
        
        // Switch to add lecture tab
        this.switchTab('add-lecture');
    }

    deleteLecture(id) {
        if (confirm('هل أنت متأكد من حذف هذه المحاضرة؟')) {
            this.lectures = this.lectures.filter(l => l.id !== id);
            this.saveData();
            this.displayLectures();
            this.showMessage('تم حذف المحاضرة بنجاح!', 'success');
        }
    }

    cancelEdit() {
        this.currentEditingId = null;
        document.getElementById('cancel-edit-btn').style.display = 'none';
        this.clearForm();
    }

    clearForm() {
        document.getElementById('lecture-form').reset();
    }

    // Display Functions
    displayLectures() {
        const container = document.getElementById('lectures-container');
        const dayLectures = this.lectures.filter(lecture => lecture.day === this.currentDay);
        
        if (dayLectures.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>لا توجد محاضرات في هذا اليوم</h3>
                    <p>يمكنك إضافة محاضرة جديدة من تبويب "إضافة محاضرة"</p>
                </div>
            `;
            return;
        }

        // Sort lectures by time
        dayLectures.sort((a, b) => a.startTime.localeCompare(b.startTime));

        container.innerHTML = dayLectures.map(lecture => this.createLectureCard(lecture)).join('');
    }

    createLectureCard(lecture) {
        const doctorInfo = lecture.doctorName ? `د. ${lecture.doctorName}` : 'غير محدد';
        const groupInfo = lecture.groupNumber ? `${lecture.type === 'نظري' ? 'مجموعة' : 'فئة'} ${lecture.groupNumber}` : '';

        return `
            <div class="lecture-card" data-lecture-id="${lecture.id}">
                <div class="lecture-header">
                    <h3 class="lecture-title">${lecture.name}</h3>
                    <span class="lecture-type ${lecture.type}">${lecture.type}</span>
                </div>
                <div class="lecture-details">
                    <div class="lecture-detail">
                        <span>⏰</span>
                        <span>${this.formatTime(lecture.startTime)}</span>
                    </div>
                    <div class="lecture-detail">
                        <span>📍</span>
                        <span>${lecture.location}</span>
                    </div>
                    <div class="lecture-detail">
                        <span>👨‍🏫</span>
                        <span>${doctorInfo}</span>
                    </div>
                    ${groupInfo ? `
                    <div class="lecture-detail">
                        <span>👥</span>
                        <span>${groupInfo}</span>
                    </div>
                    ` : ''}
                </div>
                <div class="lecture-actions">
                    <button class="edit-btn" onclick="app.editLecture('${lecture.id}')">تعديل</button>
                    <button class="delete-btn" onclick="app.deleteLecture('${lecture.id}')">حذف</button>
                </div>
            </div>
        `;
    }

    formatTime(time) {
        const [hours, minutes] = time.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'مساءً' : 'صباحاً';
        const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
        return `${displayHour}:${minutes} ${ampm}`;
    }

    // Search Function
    handleSearch(query) {
        if (!query.trim()) {
            this.displayLectures();
            return;
        }

        const container = document.getElementById('lectures-container');
        const filteredLectures = this.lectures.filter(lecture => 
            lecture.name.includes(query) ||
            (lecture.doctorName && lecture.doctorName.includes(query)) ||
            lecture.location.includes(query) ||
            lecture.type.includes(query)
        );

        if (filteredLectures.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>لا توجد نتائج للبحث</h3>
                    <p>جرب كلمات مختلفة أو تأكد من الإملاء</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredLectures.map(lecture => this.createLectureCard(lecture)).join('');
    }

    // Notification Functions
    async requestNotificationPermission() {
        if (!('Notification' in window)) {
            alert('هذا المتصفح لا يدعم الإشعارات');
            return;
        }

        const permission = await Notification.requestPermission();
        this.updateNotificationStatus();
        
        if (permission === 'granted') {
            this.showMessage('تم منح إذن الإشعارات بنجاح!', 'success');
        } else {
            this.showMessage('تم رفض إذن الإشعارات', 'alert');
        }
    }

    updateNotificationStatus() {
        const statusContainer = document.querySelector('.notification-status') || this.createNotificationStatusElement();
        
        if (!('Notification' in window)) {
            statusContainer.textContent = 'الإشعارات غير مدعومة في هذا المتصفح';
            statusContainer.className = 'notification-status denied';
            return;
        }

        const permission = Notification.permission;
        switch (permission) {
            case 'granted':
                statusContainer.textContent = 'الإشعارات مفعلة ✅';
                statusContainer.className = 'notification-status granted';
                break;
            case 'denied':
                statusContainer.textContent = 'الإشعارات مرفوضة ❌';
                statusContainer.className = 'notification-status denied';
                break;
            default:
                statusContainer.textContent = 'الإشعارات في انتظار الإذن ⏳';
                statusContainer.className = 'notification-status default';
        }
    }

    createNotificationStatusElement() {
        const statusElement = document.createElement('div');
        statusElement.className = 'notification-status';
        
        const settingsContainer = document.querySelector('.settings-container');
        const requestButton = document.getElementById('request-notification-permission');
        requestButton.parentNode.appendChild(statusElement);
        
        return statusElement;
    }

    testNotifications() {
        if (Notification.permission !== 'granted') {
            alert('يرجى منح إذن الإشعارات أولاً');
            return;
        }

        new Notification('جامعتي - اختبار الإشعارات', {
            body: 'الإشعارات تعمل بشكل صحيح! 🎉',
            icon: 'icons/icon-192x192.png',
            badge: 'icons/icon-192x192.png'
        });

        this.showMessage('تم إرسال إشعار تجريبي!', 'success');
    }

    // Utility Functions
    showMessage(message, type = 'success') {
        const messageElement = document.createElement('div');
        messageElement.textContent = message;
        messageElement.className = `message ${type}`;
        messageElement.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#28a745' : '#FF6B6B'};
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            z-index: 1000;
            font-weight: 600;
            animation: slideIn 0.3s ease;
        `;

        document.body.appendChild(messageElement);

        setTimeout(() => {
            messageElement.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(messageElement);
            }, 300);
        }, 3000);
    }

    clearAllData() {
        if (confirm('هل أنت متأكد من حذف جميع البيانات؟ لا يمكن التراجع عن هذا الإجراء.')) {
            localStorage.removeItem('jamati-lectures');
            localStorage.removeItem('jamati-settings');
            this.lectures = [];
            this.settings = {
                morningNotificationTime: '06:00',
                notificationsEnabled: true
            };
            this.loadSettings();
            this.displayLectures();
            this.showMessage('تم حذف جميع البيانات بنجاح!', 'success');
        }
    }

    async exportToPDF() {
        try {
            if (this.lectures.length === 0) {
                this.showMessage('لا توجد محاضرات لتصديرها!', 'alert');
                return;
            }

            this.showMessage('جاري إنشاء ملف PDF...', 'success');
            
            const pdfGenerator = new PDFGenerator();
            await pdfGenerator.generateSchedulePDF(this.lectures, this.settings);
            
            this.showMessage('تم تصدير الجدول بنجاح!', 'success');
        } catch (error) {
            console.error('Error exporting PDF:', error);
            this.showMessage('حدث خطأ أثناء تصدير PDF', 'alert');
        }
    }

    // Get day name in Arabic
    getDayName(dayKey) {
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

    // Notification Integration Methods
    scheduleNotifications() {
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                type: 'SCHEDULE_NOTIFICATIONS',
                lectures: this.lectures,
                settings: this.settings
            });
            console.log('Notification scheduling requested');
        }
    }

    cancelNotifications() {
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
                type: 'CANCEL_NOTIFICATIONS'
            });
            console.log('Notification cancellation requested');
        }
    }

    // Override saveData to trigger notification rescheduling
    saveData() {
        try {
            localStorage.setItem('jamati-lectures', JSON.stringify(this.lectures));
            this.scheduleNotifications(); // Reschedule notifications when data changes
        } catch (error) {
            console.error('Error saving data:', error);
        }
    }

    // Override saveSettings to trigger notification rescheduling
    saveSettings() {
        try {
            localStorage.setItem('jamati-settings', JSON.stringify(this.settings));
            this.scheduleNotifications(); // Reschedule notifications when settings change
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }
}

// Listen for messages from service worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
        if (event.data && event.data.type === 'GET_DATA') {
            // Send data back to service worker
            if (window.app) {
                navigator.serviceWorker.controller.postMessage({
                    type: 'DATA_RESPONSE',
                    lectures: window.app.lectures,
                    settings: window.app.settings
                });
            }
        }
    });
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new JamatiApp();
});

// Make sure the app is available globally
window.app = window.app || {};

