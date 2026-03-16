const express = require("express");
const router = express.Router();
const axios = require("axios");

// Example: POST /api/contact/submit
router.post("/submit", async (req, res) => {
  try {
    const { name, email, message, "g-recaptcha-response": token } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, message: "Captcha is required." });
    }

    // Verify with Google
    const secretKey = "6LfPzAQsAAAAAEYWbJcP6hg_thzeV4CUJKmwGhBT";
    const verifyUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${secretKey}&response=${token}`;

    const { data } = await axios.post(verifyUrl);

    if (!data.success) {
      return res.status(400).json({ success: false, message: "Captcha verification failed." });
    }

    // Success — handle form submission (email, DB, etc.)
    console.log("Captcha verified successfully:", data);
    res.json({ success: true, message: "Form submitted successfully!" });
  } catch (err) {
    console.error("Error:", err);
    res.status(500).json({ success: false, message: "Server error." });
  }
});

module.exports = router;
