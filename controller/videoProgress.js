const express = require('express');
const router = express.Router();
const User = require('../schema/User');
const Course = require('../schema/Course');

/**
 * Update video progress for a user
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const updateVideoProgress = async (req, res) => {
    try {
        const { courseId, videoId, watchedDuration, totalDuration } = req.body;
        const userId = req.user.id; // Assuming user is authenticated

        // Validate required fields
        if (!courseId || !videoId || watchedDuration === undefined || !totalDuration) {
            return res.status(400).json({
                success: false,
                message: 'courseId, videoId, watchedDuration, and totalDuration are required'
            });
        }

        // Check if user has purchased the course
        const user = await User.findById(userId);
        const hasPurchased = user.purchasedCourses.some(
            purchase => purchase.course.toString() === courseId && purchase.status === 'completed'
        );

        if (!hasPurchased) {
            return res.status(403).json({
                success: false,
                message: 'You do not have access to this course'
            });
        }

        // Calculate if video is completed (80% threshold)
        const progressPercentage = (watchedDuration / totalDuration) * 100;
        const isCompleted = progressPercentage >= 80;

        // Find existing video progress or create new one
        const existingProgressIndex = user.videoProgress.findIndex(
            progress => progress.courseId.toString() === courseId && 
                       progress.videoId.toString() === videoId
        );

        if (existingProgressIndex !== -1) {
            // Update existing progress
            user.videoProgress[existingProgressIndex].watchedDuration = Math.max(
                user.videoProgress[existingProgressIndex].watchedDuration,
                watchedDuration
            );
            user.videoProgress[existingProgressIndex].lastWatchedAt = new Date();
            
            // If video is now completed and wasn't before
            if (isCompleted && !user.videoProgress[existingProgressIndex].isCompleted) {
                user.videoProgress[existingProgressIndex].isCompleted = true;
                user.videoProgress[existingProgressIndex].completedAt = new Date();
            }
        } else {
            // Create new progress entry
            user.videoProgress.push({
                courseId,
                videoId,
                watchedDuration,
                totalDuration,
                isCompleted,
                startedAt: new Date(),
                completedAt: isCompleted ? new Date() : null,
                lastWatchedAt: new Date()
            });
        }

        // Update course progress
        await updateCourseProgressHelper(userId, courseId);

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Video progress updated successfully',
            data: {
                watchedDuration,
                totalDuration,
                progressPercentage: Math.round(progressPercentage),
                isCompleted
            }
        });

    } catch (error) {
        console.error('Error updating video progress:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get video progress for a specific course
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getCourseProgress = async (req, res) => {
    try {
        const { courseId } = req.params;
        const userId = req.user.id;

        const user = await User.findById(userId);
        
        // Get video progress for the course
        const videoProgress = user.videoProgress.filter(
            progress => progress.courseId.toString() === courseId
        );

        // Get course progress
        const courseProgress = user.courseProgress.find(
            progress => progress.courseId.toString() === courseId
        );

        res.status(200).json({
            success: true,
            data: {
                videoProgress,
                courseProgress: courseProgress || {
                    completedVideos: 0,
                    totalVideos: 0,
                    progressPercentage: 0,
                    isCompleted: false
                }
            }
        });

    } catch (error) {
        console.error('Error getting course progress:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get progress for a specific video
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getVideoProgress = async (req, res) => {
    try {
        const { courseId, videoId } = req.params;
        const userId = req.user.id;

        const user = await User.findById(userId);
        
        const videoProgress = user.videoProgress.find(
            progress => progress.courseId.toString() === courseId && 
                       progress.videoId.toString() === videoId
        );

        res.status(200).json({
            success: true,
            data: videoProgress || {
                watchedDuration: 0,
                isCompleted: false,
                progressPercentage: 0
            }
        });

    } catch (error) {
        console.error('Error getting video progress:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get overall progress for all courses
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getAllCoursesProgress = async (req, res) => {
    try {
        const userId = req.user.id;

        const user = await User.findById(userId).populate('courseProgress.courseId', 'title thumbnailUrl');

        res.status(200).json({
            success: true,
            data: user.courseProgress
        });

    } catch (error) {
        console.error('Error getting all courses progress:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Helper function to update course progress
 * @param {String} userId - User ID
 * @param {String} courseId - Course ID
 */
const updateCourseProgressHelper = async (userId, courseId) => {
    try {
        const user = await User.findById(userId);
        const course = await Course.findById(courseId);

        if (!course) return;

        // Count completed videos for this course
        const completedVideos = user.videoProgress.filter(
            progress => progress.courseId.toString() === courseId && progress.isCompleted
        ).length;

        const totalVideos = course.modules.length;
        const progressPercentage = totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0;
        const isCompleted = progressPercentage === 100;

        // Find existing course progress or create new one
        const existingProgressIndex = user.courseProgress.findIndex(
            progress => progress.courseId.toString() === courseId
        );

        if (existingProgressIndex !== -1) {
            // Update existing progress
            user.courseProgress[existingProgressIndex].completedVideos = completedVideos;
            user.courseProgress[existingProgressIndex].totalVideos = totalVideos;
            user.courseProgress[existingProgressIndex].progressPercentage = progressPercentage;
            user.courseProgress[existingProgressIndex].lastAccessedAt = new Date();
            
            if (isCompleted && !user.courseProgress[existingProgressIndex].isCompleted) {
                user.courseProgress[existingProgressIndex].isCompleted = true;
                user.courseProgress[existingProgressIndex].completedAt = new Date();
            }
        } else {
            // Create new progress entry
            user.courseProgress.push({
                courseId,
                completedVideos,
                totalVideos,
                progressPercentage,
                lastAccessedAt: new Date(),
                isCompleted,
                completedAt: isCompleted ? new Date() : null
            });
        }

        await user.save();

    } catch (error) {
        console.error('Error updating course progress:', error);
    }
};

/**
 * Mark video as completed
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const markVideoCompleted = async (req, res) => {
    try {
        const { courseId, videoId } = req.body;
        const userId = req.user.id;

        // Get video duration from course
        const course = await Course.findById(courseId);
        const video = course.modules.id(videoId);

        if (!video) {
            return res.status(404).json({
                success: false,
                message: 'Video not found'
            });
        }

        // Create a mock request object for updateVideoProgress
        const mockReq = {
            user: { id: userId },
            body: {
                courseId,
                videoId,
                watchedDuration: video.duration,
                totalDuration: video.duration
            }
        };

        // Call updateVideoProgress with the full duration
        await updateVideoProgress(mockReq, res);

    } catch (error) {
        console.error('Error marking video as completed:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

// Routes
router.post('/video', updateVideoProgress);
router.get('/course/:courseId', getCourseProgress);
router.get('/video/:courseId/:videoId', getVideoProgress);
router.get('/all-courses', getAllCoursesProgress);
router.post('/complete-video', markVideoCompleted);

module.exports = router;
