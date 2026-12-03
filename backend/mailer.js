'use strict';
// Email bhejne ka kaam. config.json mein "smtp" diya ho to asli email jaata hai (nodemailer se),
// nahi to DEV MODE: email ka text server ke terminal mein print hota hai (testing ke liye).
function createMailer(config) {
  const smtp = config.smtp || {};
  if (process.env.SMTP_HOST) smtp.host = process.env.SMTP_HOST;
if (process.env.SMTP_USER) smtp.user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS || smtp.pass;

  if (!smtp.host || !smtp.user || !pass) {
    return {
      dev: true,
      kind: 'DEV MODE (SMTP set nahi hai, OTP terminal mein dikhega)',
      async send(msg) {
        console.log(`\n[DEV MODE] Email to ${msg.to}\n  Subject: ${msg.subject}\n  ${String(msg.text).replace(/\n/g, '\n  ')}\n`);
      }
    };
  }

  let transporter = null;
  const port = Number(smtp.port) || 465;
  return {
    dev: false,
    kind: `SMTP (${smtp.host})`,
    async send(msg) {
      if (!transporter) {
        let nodemailer;
        try { nodemailer = require('nodemailer'); }
        catch (e) { throw new Error('nodemailer install nahi hai. backend folder mein terminal kholke ye chalao:  npm install'); }
        transporter = nodemailer.createTransport({
          host: smtp.host, port,
          secure: smtp.secure !== undefined ? !!smtp.secure : port === 465,
          auth: { user: smtp.user, pass }
        });
      }
      await transporter.sendMail({ from: config.mailFrom || smtp.user, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    }
  };
}
module.exports = { createMailer };