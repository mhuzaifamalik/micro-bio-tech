const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const { stripe_secret_keyINC, stripe_secret_keyLLC, JWT_SECRET } = require('../env.json');
const stripeUS = Stripe(stripe_secret_keyLLC);
const stripeCA = Stripe(stripe_secret_keyINC);
const jwt = require('jsonwebtoken');
const Course = require('../schema/Course');
const User = require('../schema/User');
const sendMail = require('../helper/sendMail');

// // Handle course purchase
// router.post('/course', async (req, res) => {
//     try {
//         const { courseId, user } = req.body;
//         const course = await Course.findById(courseId);
//         const userObj = await User.findById(user);

//         if (!course) {
//             return res.status(404).json({ error: 'Course not found' });
//         }
//         if (!userObj) {
//             return res.status(404).json({ error: 'User not found' });
//         }

//         const { country, state } = userObj;
//         let stripe, currency, tax = 0;

//         // Decide which Stripe to use
//         if (country === 'US') {
//             stripe = stripeUS;
//             currency = 'usd';

//             // US State Taxes
//             if (state === 'FL') {
//                 tax = 0.07;
//             }
//         } else if (country === 'CA') {
//             stripe = stripeCA;
//             currency = 'cad';

//             // Canadian Province Taxes
//             switch (state) {
//                 case 'AB':
//                 case 'NT':
//                 case 'NU':
//                 case 'YT':
//                     tax = 0.05;
//                     break;
//                 case 'NB':
//                 case 'NL':
//                 case 'PE':
//                     tax = 0.15;
//                     break;
//                 case 'NS':
//                     tax = 0.14;
//                     break;
//                 case 'ON':
//                     tax = 0.13;
//                     break;
//             }
//         } else {
//             return res.status(400).json({ error: 'Unsupported country' });
//         }

//         // Create a secure token
//         const token = jwt.sign({ courseId, user }, JWT_SECRET, { expiresIn: '40m' });

//         // Create Stripe Checkout Session
//         const session = await stripe.checkout.sessions.create({
//             payment_method_types: ['card'],
//             line_items: [
//                 {
//                     price_data: {
//                         currency: 'USD',
//                         product_data: {
//                             name: course.title,
//                         },
//                         unit_amount: Math.round((course.price + (course.price * tax)) * 100), // Price in cents
//                     },
//                     quantity: 1,
//                 },
//             ],
//             mode: 'payment',
//             success_url: `https://microbiotech-online.com/api/payment/success-payment/${token}`,
//             cancel_url: `https://microbiotech-online.com/profile?error=Payment Failed`,
//             expires_at: Math.floor(Date.now() / 1000) + (35 * 60), // 35 minutes
//         });

//         res.json({ id: session.id });
//     } catch (error) {
//         console.error(error.message);
//         res.redirect('/schedule-meeting?error=Something Went Wrong');
//     }
// });

// // Handle payment success
// router.get('/success-payment/:token', async (req, res) => {
//     try {
//         const { token } = req.params;
//         const { courseId, user } = jwt.verify(token, JWT_SECRET);

//         const course = await Course.findById(courseId);
//         const userObj = await User.findById(user);

//         if (!course) {
//             return res.status(404).json({ error: 'Course not found' });
//         }
//         if (!userObj) {
//             return res.status(404).json({ error: 'User not found' });
//         }

//         // Add course to user's purchasedCourses
//         if (userObj.purchasedCourses) {
//             userObj.purchasedCourses.push({
//                 course: course._id,
//                 purchaseDate: Date.now(),
//                 status: 'completed',
//             });
//         } else {
//             userObj.purchasedCourses = [{
//                 course: course._id,
//                 purchaseDate: Date.now(),
//                 status: 'completed',
//             }];
//         }

//         await userObj.save();
//         res.redirect('/profile?message=Payment Successful');
//     } catch (error) {
//         console.error(error.message);
//         res.redirect('/profile?error=Something Went Wrong');
//     }
// });


// on site payment
// Create Payment Intent (for embedded form)
router.post('/create-payment-intent', async (req, res) => {
    try {
        const { courseId, userId } = req.body;
        const course = await Course.findById(courseId);
        const user = await User.findById(userId);

        if (!course) return res.status(404).json({ error: 'Course not found' });
        if (!user) return res.status(404).json({ error: 'User not found' });

        const { country, state } = user;
        let stripe, currency, tax = 0;

        // Determine Stripe account and tax
        if (country === 'US') {
            stripe = stripeUS;
            currency = 'usd';
            if (state === 'FL') tax = 0;
        } else if (country === 'CA') {
            stripe = stripeCA;
            currency = 'cad';
            // Canadian tax rates...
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

        // Calculate total amount
        const amount = Math.round((course.price + (course.price * tax)) * 100);

        // Create Payment Intent
        const paymentIntent = await stripe.paymentIntents.create({
            amount,
            currency,
            description: `Purchase: ${course.title}`,
            metadata: {
                course_id: courseId,
                user_id: userId
            }
        });

        // Create secure token for verification
        const token = jwt.sign({
            courseId,
            userId,
            paymentIntentId: paymentIntent.id,
        }, JWT_SECRET, { expiresIn: '30m' });

        res.json({
            clientSecret: paymentIntent.client_secret,
            amount: paymentIntent.amount,
            currency: paymentIntent.currency,
            token,
            stripe_secret_keyINC, 
            stripe_secret_keyLLC
        });

    } catch (error) {
        console.error('Payment intent error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Confirm and process payment
router.post('/confirm-payment', async (req, res) => {
    try {
        const { token, paymentIntentId } = req.body;
        const decoded = jwt.verify(token, JWT_SECRET);

        // Verify the payment intent matches
        if (decoded.paymentIntentId !== paymentIntentId) {
            return res.status(400).json({ error: 'Invalid payment intent' });
        }

        const user = await User.findById(decoded.userId);
        const course = await Course.findById(decoded.courseId);

        if (!user || !course) {
            return res.status(404).json({ error: 'User or course not found' });
        }

        // Add course to user's purchases
        user.purchasedCourses = user.purchasedCourses || [];
        user.purchasedCourses.push({
            course: course._id,
            purchaseDate: new Date(),
            status: 'completed',
            paymentIntentId
        });

        const confirmationEmail = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Invoice - Course Purchase</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px;">
                <tr>
                    <td align="center">
                        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                            
                            <!-- Header -->
                            <tr>
                                <td style="background-color: #6F2C73; color: white; padding: 30px; text-align: center;">
                                    <img src="https://microbiotech-online.com/images/logo.png" width="300" style="max-width: 100%;" />
                                </td>
                            </tr>
                            
                            <!-- Invoice Details -->
                            <tr>
                                <td style="padding: 30px;">
                                    <table width="100%" cellpadding="0" cellspacing="0">
                                        <tr>
                                            <td width="50%" style="vertical-align: top;">
                                                <h3 style="margin: 0 0 10px 0; color: #333; font-size: 18px;">Bill To:</h3>
                                                <p style="margin: 0; line-height: 1.6; color: #666;">
                                                    <strong>${user.firstName} ${user.lastName}</strong><br>
                                                    ${user.email}<br>
                                                    ${user.address}<br>
                                                    ${user.city ? user.city + ', ' : ''}${user.state || ''}<br>
                                                    ${user.country || ''}
                                                </p>
                                            </td>
                                            <td width="50%" style="vertical-align: top; text-align: right;">
                                                <p style="margin: 0; line-height: 1.6; color: #666;">
                                                    <strong>Invoice #:</strong> ${paymentIntentId.slice(-8).toUpperCase()}<br>
                                                    <strong>Date:</strong> ${new Date().toLocaleDateString()}<br>
                                                    <strong>Payment Method:</strong> Credit Card<br>
                                                    <strong>Status:</strong> <span style="color: #28a745; font-weight: bold;">PAID</span>
                                                </p>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                            
                            <!-- Course Details Table -->
                            <tr>
                                <td style="padding: 0 30px;">
                                    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                                        <thead>
                                            <tr style="background-color: #f8f9fa;">
                                                <th style="padding: 15px; text-align: left; border: 1px solid #dee2e6; font-weight: bold; color: #495057;">Description</th>
                                                <th style="padding: 15px; text-align: center; border: 1px solid #dee2e6; font-weight: bold; color: #495057; width: 80px;">Qty</th>
                                                <th style="padding: 15px; text-align: right; border: 1px solid #dee2e6; font-weight: bold; color: #495057; width: 100px;">Price</th>
                                                <th style="padding: 15px; text-align: right; border: 1px solid #dee2e6; font-weight: bold; color: #495057; width: 100px;">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td style="padding: 15px; border: 1px solid #dee2e6; vertical-align: top;">
                                                    <strong>${course.title}</strong><br>
                                                    <small style="color: #666;">${course.description ? course.description.substring(0, 100) + '...' : 'Online Course Access'}</small>
                                                </td>
                                                <td style="padding: 15px; border: 1px solid #dee2e6; text-align: center;">1</td>
                                                <td style="padding: 15px; border: 1px solid #dee2e6; text-align: right;">$${course.price.toFixed(2)}</td>
                                                <td style="padding: 15px; border: 1px solid #dee2e6; text-align: right;">$${course.price.toFixed(2)}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </td>
                            </tr>
                            
                            <!-- Totals -->
                            <tr>
                                <td style="padding: 0 30px 30px 30px;">
                                    <table width="100%" cellpadding="0" cellspacing="0">
                                        <tr>
                                            <td width="70%"></td>
                                            <td width="30%">
                                                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
                                                    <tr>
                                                        <td style="padding: 8px 15px; border-bottom: 1px solid #dee2e6; text-align: left; font-weight: bold;">Subtotal:</td>
                                                        <td style="padding: 8px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">$${course.price.toFixed(2)}</td>
                                                    </tr>
                                                    <tr>
                                                        <td style="padding: 8px 15px; border-bottom: 1px solid #dee2e6; text-align: left; font-weight: bold;">Tax:</td>
                                                        <td style="padding: 8px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">$0.00</td>
                                                    </tr>
                                                    <tr style="background-color: #f8f9fa;">
                                                        <td style="padding: 12px 15px; border: 2px solid #2c5aa0; text-align: left; font-weight: bold; font-size: 16px;">TOTAL:</td>
                                                        <td style="padding: 12px 15px; border: 2px solid #2c5aa0; text-align: right; font-weight: bold; font-size: 16px; color: #2c5aa0;">$${course.price.toFixed(2)}</td>
                                                    </tr>
                                                </table>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                            
                            <!-- Access Instructions -->
                            <tr>
                                <td style="padding: 30px; background-color: #f8f9fa; border-top: 1px solid #dee2e6;">
                                    <h3 style="margin: 0 0 15px 0; color: #2c5aa0;">Course Access Instructions</h3>
                                    <ul style="margin: 0; padding-left: 20px; color: #666;">
                                        <li style="margin-bottom: 8px;">Log in to your account at microbiotech-online.com</li>
                                        <li style="margin-bottom: 8px;">Navigate to your profile dashboard</li>
                                        <li style="margin-bottom: 8px;">Access your purchased course materials</li>
                                        <li style="margin-bottom: 8px;">Start learning immediately</li>
                                    </ul>
                                    
                                    <div style="text-align: center; margin: 25px 0;">
                                        <a href="https://microbiotech-online.com/profile" style="display: inline-block; padding: 12px 30px; background-color: #28a745; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">Access Your Course Now</a>
                                    </div>
                                </td>
                            </tr>
                            
                            <!-- Footer -->
                            <tr>
                                <td style="padding: 20px 30px; text-align: center; border-top: 1px solid #dee2e6; color: #666; font-size: 14px;">
                                    <p style="margin: 0 0 10px 0;">Thank you for choosing MicroBioTech Online!</p>
                                    <p style="margin: 0 0 10px 0;">Questions? Contact us at <a href="mailto:support@microbiotech-online.com" style="color: #2c5aa0;">support@microbiotech-online.com</a></p>
                                    <p style="margin: 0; font-size: 12px;">&copy; ${new Date().getFullYear()} MicroBioTech Online. All rights reserved.</p>
                                </td>
                            </tr>
                            
                        </table>
                    </td>
                </tr>
            </table>
        </body>
        </html>
        `;

        await user.save();
        sendMail(user.email, 'Payment Confirmation', confirmationEmail);
        res.json({ success: true });

    } catch (error) {
        console.error('Payment confirmation error:', error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
