// models/Inquiry.js
const mongoose = require('mongoose');

const InquirySchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 100 },
    lastName:  { type: String, required: true, trim: true, maxlength: 100 },
    email:     { type: String, required: true, trim: true, lowercase: true, maxlength: 254, index: true },
    phone:     { type: String, required: true, trim: true, maxlength: 40 },
    message:   { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true }
);

// Optional: quick email format check (lightweight)
InquirySchema.path('email').validate(function (val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
}, 'Invalid email address.');

module.exports = mongoose.model('Inquiry', InquirySchema);
