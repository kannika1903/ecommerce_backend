import nodemailer from "nodemailer";

// ✅ Create reusable transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER, // must be defined in .env
    pass: process.env.EMAIL_PASS, // app password (not Gmail login)
  },
});

/**
 * Send email (simple version)
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} text - Plain text content
 */
export const sendEmail = async (to, subject, text) => {
  try {
    await transporter.sendMail({
      from: `"E-Commerce App" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
    console.log(`📧 Email sent to ${to}`);
  } catch (error) {
    console.error("❌ Email failed:", error.message);
  }
};
