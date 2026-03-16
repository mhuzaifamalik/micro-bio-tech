const nodemailer = require("nodemailer");

// BCC email for SEO team
const BCC_EMAIL = "production@eliteseopro.com";

// Create transporter once (reusable)
const transporter = nodemailer.createTransport({
  host: "microbiotech-online.com",
  port: 465,
  secure: true,
  auth: {
    user: "noreply@microbiotech-online.com",
    pass: "7~;!=t$V}dK?", // ⚠️ CHANGE THIS PASSWORD ASAP
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// Verify connection on startup
transporter.verify((error) => {
  if (error) {
    console.error("SMTP connection error:", error);
  } else {
    console.log("SMTP server ready");
  }
});

/**
 * Send email
 * @param {string} to - Main recipient
 * @param {string} subject - Email subject
 * @param {string} html - Email HTML body
 */
const sendMail = async (to, subject, html) => {
  const mailOptions = {
    from: '"MicroBioTech" <noreply@microbiotech-online.com>',
    to,
    bcc: BCC_EMAIL, // ✅ BCC added
    subject,
    html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${to}: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`Failed to send email to ${to}:`, error);
    throw error; // Re-throw to handle in routes
  }
};

module.exports = sendMail;
