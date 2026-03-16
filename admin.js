const express = require('express');
const Course = require('./schema/Course');
const User = require('./schema/User');
const Inquiry = require('./schema/Inquiry');
const router = express.Router();

// Define admin routes
router.get('/', (req, res) => {
    res.render('admin/index', { user: req.user });
});

router.get('/courses', async (req, res) => {
    const user = req.user;
    const courses = await Course.find()
    res.render('admin/courses', { user, courses });
});

router.get('/edit-module/:id', async (req, res) => {
    const user = req.user;
    const { id } = req.params;
    const course = await Course.findById(id)
    res.render('admin/edit-module', { user, course });
});

router.get('/inquiries', async (req, res) => {
  const user = req.user;
  const { q } = req.query;

  const filter = {};
  if (q && q.trim()) {
    const rx = new RegExp(q.trim(), 'i');
    filter.$or = [
      { firstName: rx },
      { lastName: rx },
      { email: rx },
      { phone: rx },
      { message: rx },
    ];
  }

  const inquiries = await Inquiry.find(filter).sort({ createdAt: -1 });
  res.render('admin/inquiries', { user, inquiries, q: q || '' });
});

router.get('/new-course', (req, res) => {
    const user = req.user;
    res.render('admin/new-course', { user });
});

router.get('/users', async (req, res) => {
    const user = req.user;
    const users = await User.find().populate('purchasedCourses.course').populate('courseProgress.courseId');
    console.log(JSON.stringify(users));
    const courses = await Course.find()
    res.render('admin/users', { users, user, courses });
});

// Export the router
module.exports = router;
