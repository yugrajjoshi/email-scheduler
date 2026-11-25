import nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;
let testAccount: { user: string; pass: string } | null = null;

export async function getMailTransporter(): Promise<nodemailer.Transporter> {
  if (transporter) return transporter;

  if (process.env.ETHEREAL_USER && process.env.ETHEREAL_PASS) {
    // Use pre-configured Ethereal credentials from env
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: process.env.ETHEREAL_USER,
        pass: process.env.ETHEREAL_PASS,
      },
    });
    console.log(`✅ Mailer ready with env Ethereal account: ${process.env.ETHEREAL_USER}`);
  } else {
    // Auto-create a fresh Ethereal test account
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
    console.log(`✅ Mailer ready with auto Ethereal account: ${testAccount.user}`);
  }

  return transporter;
}

export function getPreviewUrl(info: nodemailer.SentMessageInfo): string {
  return nodemailer.getTestMessageUrl(info) as string;
}
