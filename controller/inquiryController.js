const express = require('express');
const axios = require('axios');
const router = express.Router();
const { recaptcha_secret_key } = require('../env.json');

const Inquiry = require('../schema/Inquiry');
const sendMail = require('../helper/sendMail');

// --- utils ----------------------------------------------------
const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const validatePayload = ({ firstName, lastName, email, phone, message }) => {
  const errors = [];

  if (!firstName || firstName.trim().length < 2) errors.push('First name is required.');
  if (!lastName || lastName.trim().length < 2) errors.push('Last name is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid email is required.');
  if (!phone || phone.trim().length < 5) errors.push('Phone is required.');

  const numbers = String(phone || '').replace(/[^\d]/g, '');
  if (numbers.length < 7) errors.push('Phone appears invalid.');

  if (!message || message.trim().length < 5) errors.push('Message is required and should be meaningful.');

  return errors;
};

// --- handlers -------------------------------------------------
const createInquiry = async (req, res) => {
  try {
    const { firstName, lastName, email, phone, message, 'g-recaptcha-response': token } = req.body || {};

    // ✅ Step 1: Verify Google reCAPTCHA token
    if (!token) {
      return res.status(400).json({ ok: false, error: 'Captcha verification failed: no token provided.' });
    }

 const secretKey = recaptcha_secret_key;
    const verifyUrl = 'https://www.google.com/recaptcha/api/siteverify';

    const verifyResponse = await axios.post(verifyUrl, null, {
      params: { secret: secretKey, response: token },
    });

    const captchaData = verifyResponse.data;

    if (!captchaData.success) {
      console.error('Captcha verification failed:', captchaData);
      return res.status(400).json({ ok: false, error: 'Captcha verification failed. Please try again.' });
    }

    // ✅ Step 2: Continue normal validation
    const errors = validatePayload({ firstName, lastName, email, phone, message });
    if (errors.length) return res.status(400).json({ ok: false, errors });

    // ✅ Step 3: Save inquiry to DB
    const inquiry = await Inquiry.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      message: message.trim(),
    });

    // ✅ Step 4: Send emails
    const safe = {
      firstName: escapeHtml(firstName),
      lastName: escapeHtml(lastName),
      email: escapeHtml(email),
      phone: escapeHtml(phone),
      message: escapeHtml(message).replace(/\n/g, '<br>'),
    };

    const brandName = 'Microbiotech';
    const siteUrl = 'https://microbiotech.ca';
    const adminInquiriesUrl = `${siteUrl}/admin/inquiries`;

    const userSubject = `We've received your inquiry — Microbiotech`;
    const userHtml = `...`; // your full HTML template
    const adminSubject = `New Inquiry: ${safe.firstName} ${safe.lastName}`;
    const adminHtml = `...`; // your full HTML template

    const [userEmailResult, adminEmailResult] = await Promise.allSettled([
      sendMail(email, userSubject, userHtml),
      sendMail('info@microbiotech.ca', adminSubject, adminHtml),
    ]);

    return res.status(201).json({
      ok: true,
      message: 'Inquiry submitted successfully.',
      data: {
        id: inquiry._id,
        mailStatus: {
          userEmail: userEmailResult.status,
          adminEmail: adminEmailResult.status,
        },
      },
    });
  } catch (err) {
    console.error('createInquiry error:', err);
    return res.status(500).json({ ok: false, error: 'Something went wrong while submitting your inquiry.' });
  }
};

// --- routes --------------------------------------------------
router.post('/inquiries', createInquiry);

router.get('/inquiries', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      Inquiry.find().sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Inquiry.countDocuments(),
    ]);

    return res.json({ ok: true, total, page: Number(page), limit: Number(limit), items });
  } catch (err) {
    console.error('listInquiries error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to fetch inquiries.' });
  }
});

module.exports = router;
