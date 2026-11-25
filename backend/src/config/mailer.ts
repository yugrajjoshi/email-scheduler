import nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;
let testAccount: { user: string; pass: string } | null = null;

export async function getMailTransporter(): Promise<nodemailer.Transporter> {
  if (transporter) return transporter;

  // Custom production SMTP (e.g. Gmail App Password, SendGrid, Amazon SES)
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    console.log(`Mailer configured with real SMTP host: ${process.env.SMTP_HOST}`);
    return transporter;
  }

  // Ethereal SMTP (assignment requirement for safe evaluation and live preview links)
  if (process.env.ETHEREAL_USER && process.env.ETHEREAL_PASS) {
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: process.env.ETHEREAL_USER,
        pass: process.env.ETHEREAL_PASS,
      },
    });
    console.log(`Mailer configured with account: ${process.env.ETHEREAL_USER}`);
  } else {
    testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log(`Mailer configured with test account: ${testAccount.user}`);
  }

  return transporter;
}

export function getPreviewUrl(info: nodemailer.SentMessageInfo): string | null {
  return (nodemailer.getTestMessageUrl(info) as string) || null;
}
