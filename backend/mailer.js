
'use strict';

function createMailer(config) {
  // RESEND API
  const resendApiKey = process.env.RESEND_API_KEY;

  if (resendApiKey) {
    return {
      dev: false,
      kind: 'Resend API',

      async send(msg) {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'RYVON <onboarding@resend.dev>',
            to: [msg.to],
            subject: msg.subject,
            text: msg.text,
            html: msg.html
          })
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            `Resend error: ${result.message || JSON.stringify(result)}`
          );
        }

        console.log('[RESEND] Email sent successfully:', result.id);
        return result;
      }
    };
  }

  // Existing SMTP fallback
  const smtp = config.smtp || {};
  if (process.env.SMTP_HOST) smtp.host = process.env.SMTP_HOST;
  if (process.env.SMTP_USER) smtp.user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS || smtp.pass;

  if (!smtp.host || !smtp.user || !pass) {
    return {
      dev: true,
      kind: 'DEV MODE',
      async send(msg) {
        console.log(`[DEV MODE] Email to ${msg.to}`);
        console.log(msg.text);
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
        const nodemailer = require('nodemailer');
        transporter = nodemailer.createTransport({
          host: smtp.host,
          port,
          secure: smtp.secure !== undefined ? !!smtp.secure : port === 465,
          auth: { user: smtp.user, pass }
        });
      }

      await transporter.sendMail({
        from: config.mailFrom || smtp.user,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html
      });
    }
  };
}

module.exports = { createMailer };
