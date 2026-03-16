// routes/courses.js
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { uploadImage } = require('../helper/upload');
const Course = require('../schema/Course');
const getVideoDurationInSeconds = require('get-video-duration').getVideoDurationInSeconds;

router.post('/new', uploadImage.single('thumbnail'), async (req, res) => {
  try {
    if (!req.file) {
      res.redirect('/admin/new-course?error=Thumbnail is required');
      return
    }

    const thumbnailUrl = `/uploads/images/${req.file.filename}`; // Adjust the path as needed

    const { title,subtitle, language, price, discount, shortDescription, description } = req.body;

    const course = new Course({ title, subtitle, language, price, discount, shortDescription, description, thumbnailUrl });

    await course.save();
    res.redirect('/admin/courses?message=Course created successfully');
  } catch (err) {
    res.redirect('/admin/new-course?error=Course creation failed');
    console.error(err);
  }
})
router.post('/edit', uploadImage.single('thumbnail'), async (req, res) => {
  try {
    const { id, subtitle, title, language, price, description } = req.body;
    const course = await Course.findById(id);

    if (!course) {
      return res.redirect('/admin/courses?error=Course not found');
    }

    course.title = title;
    course.price = price;
    course.subtitle = subtitle;
    course.language = language;
    course.description = description;

    if (req.file) {
      course.thumbnailUrl = `/uploads/images/${req.file.filename}`;
    }

    await course.save();
    res.redirect('/admin/courses?message=Course updated successfully');
  } catch (error) {
    console.error('Course update failed:', error);
    res.redirect('/admin/courses?error=Update failed');
  }
});
router.post('/delete', async (req, res) => {
  try {
    const { id } = req.body;
    const course = await Course.findByIdAndDelete(id);
    res.redirect('/admin/courses?message=Course Deleted successfully');
  } catch (error) {
    console.error('Course delete failed:', error);
    res.redirect('/admin/courses?error=delete failed');
  }
});
router.post('/new-module', uploadImage.single('thumbnail'), async (req, res) => {
  try {
    const { courseId, videoUrl, title, description } = req.body;
    var thumbnailUrl = null
    if (req.file) {
      thumbnailUrl = `/uploads/images/${req.file.filename}`;
    }
    // Calculate video duration
    const videoPath = path.join(__dirname, `..`, `views`, videoUrl);
    const duration = await getVideoDurationInSeconds(videoPath);

    // Save module logic here (e.g., save to database)
    console.log(`Video duration: ${duration} seconds`);

    const course = await Course.findById(courseId);

    if (!course) {
      res.redirect(`/admin/edit-module/${courseId}?error=Course not found`);
      return;
    }

    const module = {
      title,
      subtitle,
      description,
      videoUrl,
      thumbnailUrl,
      duration,
    }

    course.modules.push(module);

    const totalHours = course.modules.reduce((acc, module) => {
      return acc + module.duration / 3600; // Convert seconds to hours
    }, 0)
    course.totalHours = totalHours.toFixed(2); // Store total hours in the course document
    await course.save();
    res.redirect(`/admin/edit-module/${courseId}?message=Module created successfully`);
  } catch (error) {
    console.error(error);
    res.redirect(`/admin/courses?error=Module creation failed`);
  }
})

// Stream video
router.get('/:courseId/module/:moduleId/stream', async (req, res) => {
  try {
    const user = req.user;
    const { courseId, moduleId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).send('Course not found');
    const module = course.modules.find(module => module._id.toString() == moduleId.toString())
    
    console.log("Video URL from module:", module.videoUrl)
    
    const isPurchased = user.purchasedCourses.find(purchased => purchased.course._id.toString() == course._id.toString())
    if (!isPurchased) return res.status(403).send('You have not purchased this course');
    if (!module) return res.status(404).send('Module not found');
    const videoPath = path.join(__dirname, '..', 'views', module.videoUrl);
    
    if (!fs.existsSync(videoPath)) {
      return res.status(404).send(videoPath);
    }

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(videoPath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: err.message });
  }
});

// Update video progress
router.post('/:courseId/videos/:videoId/progress', async (req, res) => {
  try {
    const { position, completed } = req.body;
    const userId = req.user.id;

    let progress = await UserProgress.findOne({
      userId,
      courseId: req.params.courseId
    });

    if (!progress) {
      progress = new UserProgress({
        userId,
        courseId: req.params.courseId,
        videos: []
      });
    }

    const videoProgress = progress.videos.find(v => v.videoId.equals(req.params.videoId));

    if (videoProgress) {
      videoProgress.lastPosition = position;
      if (completed) {
        videoProgress.completed = true;
        videoProgress.completedAt = new Date();
      }
    } else {
      progress.videos.push({
        videoId: req.params.videoId,
        lastPosition: position,
        completed: !!completed,
        completedAt: completed ? new Date() : null
      });
    }

    // Calculate completion percentage
    const course = await Course.findById(req.params.courseId);
    const totalVideos = course.videos.length;
    const completedVideos = progress.videos.filter(v => v.completed).length;
    progress.completionPercentage = Math.round((completedVideos / totalVideos) * 100);
    progress.completed = progress.completionPercentage === 100;
    progress.lastAccessed = new Date();

    await progress.save();
    res.json(progress);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;