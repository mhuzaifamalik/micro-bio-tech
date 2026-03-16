const express = require('express');
const { uploadVideo } = require('../helper/upload');
const router = express.Router();

router.post('/video', uploadVideo.single('video'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
    }
    const videoUrl = `/uploads/videos/${req.file.filename}`;
    res.status(200).json({ message: 'File uploaded successfully', videoUrl });
});

module.exports = router