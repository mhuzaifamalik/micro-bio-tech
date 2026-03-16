const express = require('express')
const fs = require('fs');
const app = express()

const bodyParser = require('body-parser')
const requestIp = require('request-ip');
const cookieParser = require('cookie-parser')
const authValidator = require('./middleware/authValidator')
const Course = require('./schema/Course')
const cron = require('node-cron');
// const Course1 = require('./models/Course'); // adjust path if needed

const { stripe_publishable_keyINC, stripe_publishable_keyLLC, stripe_publishable_key, recaptcha_site_key, recaptcha_secret_key } = require('./env.json');
const User = require('./schema/User');


require('./db')

app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())
app.use(cookieParser())
app.use(authValidator())
app.use(requestIp.mw());

app.use(express.json());
app.use(express.urlencoded({ extended: true })); // also for form submissions
app.set('view engine', 'ejs');
app.use('/', express.static(__dirname + '/views'));

const PORT = process.env.PORT || 8524

app.get('/', async (req, res) => {
  const user = req.user;
  res.render('index', { user, recaptcha_site_key });
});;
app.get('/our-clients', (req, res) => {
    const user = req.user;
    res.render('OurClients', { user });
})
app.get('/Contact-us', (req, res) => {
    const user = req.user;
    res.render('Contact-us', { user, recaptcha_site_key });
})
// const Course = require('./models/course'); // adjust path if needed

// ✅ Redirect old URL (/Courses, /courses) to the new one
app.get(/^\/[Cc]ourses$/, (req, res) => {
  return res.redirect(301, '/our-courses');
});

// ✅ New clean URL
app.get('/our-courses', async (req, res) => {
  try {
    const user = req.user;
    const courses = await Course.find();
    const stripe_publishable_key = user?.country == 'US' ? stripe_publishable_keyLLC : stripe_publishable_keyINC;

    let tax = 0;
    if (user) {
      const { country, state } = user;
      if (country === 'US') {
        if (state === 'FL') tax = 0;
      } else if (country === 'CA') {
        switch (state) {
          case 'QC': tax = 0.14975; break;
          case 'AB':
          case 'NT':
          case 'NU':
          case 'YT': tax = 0.05; break;
          case 'NB':
          case 'NL':
          case 'PE': tax = 0.15; break;
          case 'NS': tax = 0.14; break;
          case 'ON': tax = 0.13; break;
        }
      }
    }

    res.render('Courses', {
      tax,
      user,
      courses,
      stripe_publishable_key
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

app.get('/mircobiological-chemical-test', (req, res) => {
    const user = req.user
    res.render('Mircobiological-chemical-test', { user }); // or pass req.user if login is implemented
});

app.get('/online-onsite-training', (req, res) => {
    const user = req.user
    res.render('Online-Onsite-Training', { user }); // or pass req.user if login is implemented
});
app.get('/cleaning-sanitizing', (req, res) => {
    const user = req.user
    res.render('CleaningSanitizing', { user }); // or pass req.user if login is implemented
});
app.get('/haccp', (req, res) => {
    const user = req.user
    res.render('Haccep', { user }); // or pass req.user if login is implemented
});

app.get('/pest-control', (req, res) => {
    const user = req.user
    res.render('PestControl', { user }); // or pass req.user if login is implemented
});

app.get('/about-us', (req, res) => {
    const user = req.user;
    res.render('About-us', { user });
})

app.get('/login', async (req, res) => {
    const user = req.user
    if (user) {
        return res.redirect('/profile')
    }
    res.render('login', { user })
})
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  next();
});



app.get('/thankyou', (req, res) => {
  res.render('thankyou');  // renders views/thankyou.ejs
});
app.get('/terms&condition', (req, res) => {
  res.render('terms&conditions');  
});

app.get('/privacypolicy', (req, res) => {
  res.render('privacypolicy');  
});

app.get('/register', async (req, res) => {
    const user = req.user
    if (user) {
        return res.redirect('/profile')
    }
    res.render('register', { user })
})

app.get('/forgot-password', async (req, res) => {
    const user = req.user
    if (user) {
        return res.redirect('/profile')
    }
    const { error, message } = req.query
    res.render('forgot-password', { user, error, message })
})

app.get('/verify-otp', async (req, res) => {
    const user = req.user
    if (user) {
        return res.redirect('/profile')
    }
    const { email, error, message } = req.query
    res.render('verify-otp', { user, email, error, message })
})

app.get('/reset-password', async (req, res) => {
    const user = req.user
    if (user) {
        return res.redirect('/profile')
    }
    const { token, error, message } = req.query
    if (!token) {
        return res.redirect('/forgot-password?error=Invalid reset link')
    }
    res.render('reset-password', { user, token, error, message })
})

app.get('/profile', async (req, res) => {
    const user = req.user
    if (!user) {
        return res.redirect('/login')
    }
    const courses = await Course.find()
    const stripe_publishable_key = user.country == 'US' ? stripe_publishable_keyLLC : stripe_publishable_keyINC
    const { country, state } = user
    if (country === 'US') {
        // US State Taxes
        if (state === 'FL') {
            tax = 0;
        }
    } else if (country === 'CA') {
        // Canadian Province Taxes
        switch (state) {
            case 'QC':
                tax = 0.14975; // 14.975% for Quebec
                break;
            case 'AB':
            case 'NT':
            case 'NU':
            case 'YT':
                tax = 0.05;
                break;
            case 'NB':
            case 'NL':
            case 'PE':
                tax = 0.15;
                break;
            case 'NS':
                tax = 0.14;
                break;
            case 'ON':
                tax = 0.13;
                break;
        }
    } else {
        return res.status(400).json({ error: 'Unsupported country' });
    }
    console.log('stripe_publishable_key', stripe_publishable_key)
    res.render('profile', { user, courses, stripe_publishable_key, tax })
})

app.get('/profile/course/:courseId/module/:moduleId', async (req, res) => {
    const user = req.user
    const { courseId, moduleId } = req.params
    if (!user) {
        return res.redirect('/login')
    }

    try {
        const course = await Course.findById(courseId)

        if (!course) {
            return res.redirect('/profile?error=Course not found')
        }

        const module = course.modules.find(module => module._id.toString() == moduleId.toString())
        if (!module) {
            return res.redirect('/profile?error=Module not found')
        }
        
        fs.writeFileSync('module-log.json', JSON.stringify(module, null, 2))

        const isPurchased = user.purchasedCourses.find(purchased => purchased.course._id.toString() == course._id.toString())
        const prevModuleIndex = course.modules.findIndex(module => module._id.toString() === moduleId.toString()) - 1;
        const prevModuleId = course.modules[prevModuleIndex] ? course.modules[prevModuleIndex]._id.toString() : null; // Use -1 if no previous module exists

        if (isPurchased) {
            // Get user's progress for this course (if any)
            const userWithProgress = await User.findById(user.id)
            var videoAllowed = !prevModuleId ? true : userWithProgress._doc?.videoProgress.find(progress => {

                return progress?.videoId?.toString() === prevModuleId
            })?.isCompleted;

            const courseProgress = userWithProgress.courseProgress.find(
                progress => progress.courseId.toString() === courseId
            ) || null;

            const videoProgress = userWithProgress.videoProgress.filter(
                progress => progress.courseId.toString() === courseId
            ) || [];
            const videoCompleted = videoProgress.filter(progress => progress.isCompleted && progress.courseId.toString() === courseId).length;
            return res.render('course-detail', {
                user,
                module,
                course,
                courseId,
                moduleId,
                courseProgress,
                videoProgress,
                videoAllowed,
                prevModuleId,
                videoCompleted
            })
        }
        return res.redirect('/profile?error=Course not Purchased')
    } catch (error) {
        console.error('Error loading course detail:', error)
        return res.redirect('/profile?error=An error occurred')
    }
})

app.use('/admin', (req, res, next) => {
    const user = req.user
    if (!user) {
        return res.redirect('/login')
    }
    if (user.role !== 'admin') {
        return res.redirect('/profile')
    }
    next()
}, require('./admin'))
app.use('/api', require('./controller/apiHandler'))

const copyModules = async (courseId, cloneCourseId) => {
    const course = await Course.findById(courseId)
    if (!course) {
        return console.log('Course not found')
    }
    const modules = course.modules.map(module => {
        return {
            title: module.title,
            description: module.description,
            videoUrl: module.videoUrl,
            thumbnailUrl: module.thumbnailUrl,
            duration: module.duration,
        }
    })
    const cloneCourse = await Course.findById(cloneCourseId)
    if (!cloneCourse) {
        return console.log('Clone Course not found')
    }
    cloneCourse.modules = modules
    const totalHours = cloneCourse.modules.reduce((acc, module) => {
        return acc + module.duration / 3600; // Convert seconds to hours
    }, 0)
    cloneCourse.totalHours = totalHours.toFixed(2); // Store total hours in the course document
    await cloneCourse.save()
    console.log('Modules copied successfully')

}


// cron.schedule('0 0 * * *', () => {
//   console.log('Running daily task at midnight');
//   // your logic here (e.g., send emails, clean DB, update reports)
// });
cron.schedule('0 0 * * *', async () => {
    console.log(`Running task every 15 seconds at ${new Date().toLocaleTimeString()}`);

    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    try {
        const users = await User.find({
            'purchasedCourses.purchaseDate': { $lte: ninetyDaysAgo },
            'purchasedCourses.status': { $ne: 'expired' }
        });

        let updatedCount = 0;

        for (const user of users) {
            let isModified = false;

            user.purchasedCourses.forEach(course => {
                if (course.purchaseDate <= ninetyDaysAgo && course.status !== 'expired') {
                    course.status = 'expired';
                    isModified = true;
                }
            });

            if (isModified) {
                await user.save();
                updatedCount++;
            }
        }

        console.log(`Updated ${updatedCount} user(s) with expired courses.`);
    } catch (err) {
        console.error('Error updating course statuses:', err.message);
    }
});

// copyModules('68098bdd94b932bc506c3dd9','680aa7220a67c2693cbf70e9')
app.listen(PORT, () => {
    console.log(`App is live on: http://localhost:${PORT}/`)
})