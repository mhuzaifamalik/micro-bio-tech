// Video Progress Tracking Frontend Helper
class VideoProgressTracker {
    constructor() {
        this.updateInterval = 5000; // Update every 5 seconds
        this.progressUpdateTimer = null;
        this.currentVideoData = null;
    }

    /**
     * Initialize video progress tracking
     * @param {string} courseId - Course ID
     * @param {string} videoId - Video ID
     * @param {number} totalDuration - Total video duration in seconds
     * @param {HTMLVideoElement} videoElement - Video DOM element
     */
    initializeTracking(courseId, videoId, totalDuration, videoElement) {
        this.currentVideoData = {
            courseId,
            videoId,
            totalDuration,
            videoElement
        };

        // Load existing progress
        this.loadVideoProgress();

        // Set up event listeners
        this.setupEventListeners();

        // Start periodic progress updates
        this.startProgressTracking();
    }

    /**
     * Load existing video progress from server
     */
    async loadVideoProgress() {
        try {
            const response = await fetch(`/api/progress/video/${this.currentVideoData.courseId}/${this.currentVideoData.videoId}`);
            const result = await response.json();

            if (result.success && result.data.watchedDuration > 0) {
                // Set video to last watched position
                this.currentVideoData.videoElement.currentTime = result.data.watchedDuration;
                
                // Show progress indicator
                this.showProgressIndicator(result.data);
            }
        } catch (error) {
            console.error('Error loading video progress:', error);
        }
    }

    /**
     * Set up video event listeners
     */
    setupEventListeners() {
        const video = this.currentVideoData.videoElement;

        // Update progress when video time changes
        video.addEventListener('timeupdate', () => {
            this.handleTimeUpdate();
        });

        // Save progress when video is paused
        video.addEventListener('pause', () => {
            this.saveProgress();
        });

        // Save progress when video ends
        video.addEventListener('ended', () => {
            this.markVideoCompleted();
        });

        // Save progress when user leaves the page
        window.addEventListener('beforeunload', () => {
            this.saveProgress();
        });
    }

    /**
     * Handle video time update
     */
    handleTimeUpdate() {
        const video = this.currentVideoData.videoElement;
        const watchedDuration = Math.floor(video.currentTime);
        const progressPercentage = (watchedDuration / this.currentVideoData.totalDuration) * 100;

        // Update progress indicator
        this.updateProgressIndicator(progressPercentage);
    }

    /**
     * Start periodic progress tracking
     */
    startProgressTracking() {
        this.progressUpdateTimer = setInterval(() => {
            if (!this.currentVideoData.videoElement.paused) {
                this.saveProgress();
            }
        }, this.updateInterval);
    }

    /**
     * Stop progress tracking
     */
    stopProgressTracking() {
        if (this.progressUpdateTimer) {
            clearInterval(this.progressUpdateTimer);
            this.progressUpdateTimer = null;
        }
    }

    /**
     * Save current video progress
     */
    async saveProgress() {
        if (!this.currentVideoData) return;

        const video = this.currentVideoData.videoElement;
        const watchedDuration = Math.floor(video.currentTime);

        try {
            const response = await fetch('/api/progress/video', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    courseId: this.currentVideoData.courseId,
                    videoId: this.currentVideoData.videoId,
                    watchedDuration: watchedDuration,
                    totalDuration: this.currentVideoData.totalDuration
                })
            });

            const result = await response.json();
            
            if (result.success) {
                console.log('Progress saved:', result.data);
                
                // Update UI if video is completed
                if (result.data.isCompleted) {
                    this.markVideoAsCompletedInUI();
                }
            }
        } catch (error) {
            console.error('Error saving progress:', error);
        }
    }

    /**
     * Mark video as completed
     */
    async markVideoCompleted() {
        try {
            const response = await fetch('/api/progress/complete-video', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    courseId: this.currentVideoData.courseId,
                    videoId: this.currentVideoData.videoId
                })
            });
debugger
const result = await response.json();
debugger
            
            if (result.success) {
                this.markVideoAsCompletedInUI();
                this.showCompletionMessage();
            }
        } catch (error) {
            console.error('Error marking video as completed:', error);
        }
    }

    /**
     * Get course progress
     */
    async getCourseProgress(courseId) {
        try {
            const response = await fetch(`/api/progress/course/${courseId}`);
            const result = await response.json();

            if (result.success) {
                return result.data;
            }
        } catch (error) {
            console.error('Error getting course progress:', error);
        }
        return null;
    }

    /**
     * Get all courses progress
     */
    async getAllCoursesProgress() {
        try {
            const response = await fetch('/api/progress/all-courses');
            const result = await response.json();

            if (result.success) {
                return result.data;
            }
        } catch (error) {
            console.error('Error getting all courses progress:', error);
        }
        return [];
    }

    /**
     * Show progress indicator
     */
    showProgressIndicator(progressData) {
        // Create or update progress indicator
        let indicator = document.getElementById('video-progress-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'video-progress-indicator';
            indicator.className = 'video-progress-indicator';
            document.body.appendChild(indicator);
        }

        const percentage = Math.round((progressData.watchedDuration / progressData.totalDuration) * 100);
        indicator.innerHTML = `
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${percentage}%"></div>
            </div>
            <span class="progress-text">${percentage}% completed</span>
        `;
    }

    /**
     * Update progress indicator
     */
    updateProgressIndicator(percentage) {
        const indicator = document.getElementById('video-progress-indicator');
        if (indicator) {
            const fill = indicator.querySelector('.progress-fill');
            const text = indicator.querySelector('.progress-text');
            
            if (fill) fill.style.width = `${Math.round(percentage)}%`;
            if (text) text.textContent = `${Math.round(percentage)}% completed`;
        }
    }

    /**
     * Mark video as completed in UI
     */
    markVideoAsCompletedInUI() {
        // Add completed class to video container
        const videoContainer = this.currentVideoData.videoElement.closest('.video-container');
        if (videoContainer) {
            videoContainer.classList.add('video-completed');
        }

        // Update any video list items
        const videoListItem = document.querySelector(`[data-video-id="${this.currentVideoData.videoId}"]`);
        if (videoListItem) {
            videoListItem.classList.add('completed');
            
            // Add checkmark
            const checkmark = document.createElement('span');
            checkmark.className = 'completion-checkmark';
            checkmark.innerHTML = '✓';
            videoListItem.appendChild(checkmark);
        }
    }

    /**
     * Show completion message
     */
    showCompletionMessage() {
        // Create a toast notification
        const toast = document.createElement('div');
        toast.className = 'completion-toast';
        toast.innerHTML = `
            <div class="toast-content">
                <span class="toast-icon">🎉</span>
                <span class="toast-message">Video completed! Great job!</span>
            </div>
        `;
        
        document.body.appendChild(toast);
        
        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
                if (nextModuleUrl) {
                    window.location.href = nextModuleUrl;
                }
            }
        }, 3000);
    }

    /**
     * Cleanup when switching videos
     */
    cleanup() {
        this.stopProgressTracking();
        this.currentVideoData = null;
    }
}

// CSS Styles for progress indicators
const progressStyles = `
    .video-progress-indicator {
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 10px 15px;
        border-radius: 5px;
        z-index: 1000;
        font-size: 14px;
    }

    .progress-bar {
        width: 200px;
        height: 6px;
        background: rgba(255, 255, 255, 0.3);
        border-radius: 3px;
        margin-bottom: 5px;
        overflow: hidden;
    }

    .progress-fill {
        height: 100%;
        background: #4CAF50;
        transition: width 0.3s ease;
    }

    .progress-text {
        font-size: 12px;
        color: #ccc;
    }

    .video-completed {
        border: 2px solid #4CAF50;
        border-radius: 5px;
    }

    .completion-checkmark {
        color: #4CAF50;
        font-weight: bold;
        margin-left: 10px;
    }

    .completed {
        background-color: rgba(76, 175, 80, 0.1);
    }

    .completion-toast {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: #4CAF50;
        color: white;
        padding: 15px 25px;
        border-radius: 10px;
        z-index: 1001;
        animation: fadeInOut 3s ease-in-out;
    }

    .toast-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .toast-icon {
        font-size: 20px;
    }

    @keyframes fadeInOut {
        0%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
        10%, 90% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }
`;

// Inject styles
if (!document.getElementById('video-progress-styles')) {
    const styleSheet = document.createElement('style');
    styleSheet.id = 'video-progress-styles';
    styleSheet.textContent = progressStyles;
    document.head.appendChild(styleSheet);
}

// Export for use
window.VideoProgressTracker = VideoProgressTracker;
