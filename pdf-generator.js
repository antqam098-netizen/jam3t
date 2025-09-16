// PDF Generation Utility for جامعتي PWA
class PDFGenerator {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.pageWidth = 595; // A4 width in points
        this.pageHeight = 842; // A4 height in points
        this.margin = 50;
        this.currentY = this.margin;
        this.lineHeight = 20;
        this.pages = [];
    }

    async generateSchedulePDF(lectures, settings = {}) {
        try {
            // Create canvas for PDF generation
            this.canvas = document.createElement('canvas');
            this.canvas.width = this.pageWidth;
            this.canvas.height = this.pageHeight;
            this.ctx = this.canvas.getContext('2d');

            // Set RTL direction and Arabic font
            this.ctx.direction = 'rtl';
            this.ctx.textAlign = 'right';
            this.ctx.font = '16px Arial, sans-serif';

            // Start new page
            this.startNewPage();

            // Add header
            this.addHeader();

            // Group lectures by day
            const lecturesByDay = this.groupLecturesByDay(lectures);

            // Add each day's schedule
            Object.keys(lecturesByDay).forEach(day => {
                this.addDaySchedule(day, lecturesByDay[day]);
            });

            // Add footer
            this.addFooter();

            // Convert to PDF and download
            await this.downloadPDF();

            return true;
        } catch (error) {
            console.error('Error generating PDF:', error);
            throw error;
        }
    }

    startNewPage() {
        // Clear canvas
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.pageWidth, this.pageHeight);
        this.currentY = this.margin;
    }

    addHeader() {
        // Title
        this.ctx.font = 'bold 24px Arial, sans-serif';
        this.ctx.fillStyle = '#2B2D42';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('جامعتي - الجدول الأسبوعي', this.pageWidth / 2, this.currentY + 30);
        
        // Date
        this.ctx.font = '14px Arial, sans-serif';
        this.ctx.fillStyle = '#6c757d';
        const currentDate = new Date().toLocaleDateString('ar-SA');
        this.ctx.fillText(`تاريخ الطباعة: ${currentDate}`, this.pageWidth / 2, this.currentY + 60);

        this.currentY += 100;

        // Add separator line
        this.ctx.strokeStyle = '#4A90E2';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(this.margin, this.currentY);
        this.ctx.lineTo(this.pageWidth - this.margin, this.currentY);
        this.ctx.stroke();

        this.currentY += 30;
    }

    addDaySchedule(dayKey, dayLectures) {
        if (dayLectures.length === 0) return;

        // Check if we need a new page
        if (this.currentY + (dayLectures.length * 80) > this.pageHeight - this.margin) {
            this.startNewPage();
            this.currentY = this.margin;
        }

        // Day header
        const dayName = this.getDayNameArabic(dayKey);
        this.ctx.font = 'bold 18px Arial, sans-serif';
        this.ctx.fillStyle = '#4A90E2';
        this.ctx.textAlign = 'right';
        this.ctx.fillText(dayName, this.pageWidth - this.margin, this.currentY);

        this.currentY += 30;

        // Sort lectures by time
        dayLectures.sort((a, b) => a.startTime.localeCompare(b.startTime));

        // Add each lecture
        dayLectures.forEach(lecture => {
            this.addLectureCard(lecture);
        });

        this.currentY += 20; // Space between days
    }

    addLectureCard(lecture) {
        const cardHeight = 70;
        const cardY = this.currentY;

        // Card background
        this.ctx.fillStyle = '#f8f9fa';
        this.ctx.fillRect(this.margin, cardY, this.pageWidth - 2 * this.margin, cardHeight);

        // Card border
        this.ctx.strokeStyle = lecture.type === 'عملي' ? '#FF6B6B' : '#4A90E2';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(this.margin, cardY, this.pageWidth - 2 * this.margin, cardHeight);

        // Lecture name
        this.ctx.font = 'bold 16px Arial, sans-serif';
        this.ctx.fillStyle = '#2B2D42';
        this.ctx.textAlign = 'right';
        this.ctx.fillText(lecture.name, this.pageWidth - this.margin - 10, cardY + 20);

        // Lecture type badge
        this.ctx.font = 'bold 12px Arial, sans-serif';
        this.ctx.fillStyle = lecture.type === 'عملي' ? '#FF6B6B' : '#4A90E2';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(lecture.type, this.margin + 10, cardY + 20);

        // Details
        this.ctx.font = '12px Arial, sans-serif';
        this.ctx.fillStyle = '#6c757d';
        this.ctx.textAlign = 'right';

        const time = this.formatTimeArabic(lecture.startTime);
        const location = lecture.location;
        const doctor = lecture.doctorName ? `د. ${lecture.doctorName}` : 'غير محدد';
        const group = lecture.groupNumber ? `${lecture.type === 'نظري' ? 'مجموعة' : 'فئة'} ${lecture.groupNumber}` : '';

        this.ctx.fillText(`⏰ ${time}`, this.pageWidth - this.margin - 10, cardY + 40);
        this.ctx.fillText(`📍 ${location}`, this.pageWidth - this.margin - 150, cardY + 40);
        this.ctx.fillText(`👨‍🏫 ${doctor}`, this.pageWidth - this.margin - 10, cardY + 55);
        if (group) {
            this.ctx.fillText(`👥 ${group}`, this.pageWidth - this.margin - 150, cardY + 55);
        }

        this.currentY += cardHeight + 10;
    }

    addFooter() {
        // Move to bottom of page
        this.currentY = this.pageHeight - this.margin - 40;

        // Add separator line
        this.ctx.strokeStyle = '#e9ecef';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(this.margin, this.currentY);
        this.ctx.lineTo(this.pageWidth - this.margin, this.currentY);
        this.ctx.stroke();

        // Footer text
        this.ctx.font = '12px Arial, sans-serif';
        this.ctx.fillStyle = '#6c757d';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('تم إنشاء هذا المشروع بواسطة ABDULLAH ALASAAD & ARX-Tech', this.pageWidth / 2, this.currentY + 25);
    }

    async downloadPDF() {
        // Convert canvas to blob
        return new Promise((resolve) => {
            this.canvas.toBlob((blob) => {
                // Create download link
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `جامعتي-الجدول-الأسبوعي-${new Date().toISOString().split('T')[0]}.png`;
                
                // Trigger download
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                // Clean up
                URL.revokeObjectURL(url);
                resolve();
            }, 'image/png');
        });
    }

    groupLecturesByDay(lectures) {
        const days = {
            'sunday': [],
            'monday': [],
            'tuesday': [],
            'wednesday': [],
            'thursday': [],
            'friday': [],
            'saturday': []
        };

        lectures.forEach(lecture => {
            if (days[lecture.day]) {
                days[lecture.day].push(lecture);
            }
        });

        return days;
    }

    getDayNameArabic(dayKey) {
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

    formatTimeArabic(time) {
        const [hours, minutes] = time.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'مساءً' : 'صباحاً';
        const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
        return `${displayHour}:${minutes} ${ampm}`;
    }
}

// Make PDFGenerator available globally
window.PDFGenerator = PDFGenerator;

