const express = require('express');
const router = express.Router();

router.use('/auth', require('./authentication'));
router.use('/course', require('./course'));
router.use('/upload', require('./upload'));
router.use('/payment', require('./payment'));
router.use('/mail', require('./email'));
router.use('/progress', require('./videoProgress'));
router.use('/contact', require('./inquiryController'));

module.exports = router;