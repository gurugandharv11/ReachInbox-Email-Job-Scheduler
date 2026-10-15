import nodemailer from 'nodemailer';
import { env } from '../config/env';
import prisma from '../db/prisma';

let defaultTransporter: nodemailer.Transporter | null = null;
let defaultAccount: nodemailer.TestAccount | null = null;

export async function getTransporter(senderEmail?: string): Promise<{ transporter: nodemailer.Transporter; senderAddress: string }> {
  // If specific sender is configured in DB, try to find custom credentials
  if (senderEmail) {
    const sender = await prisma.sender.findUnique({ where: { email: senderEmail } });
    if (sender && sender.host && sender.user && sender.pass) {
      const customTransporter = nodemailer.createTransport({
        host: sender.host,
        port: sender.port || 587,
        secure: sender.port === 465,
        auth: {
          user: sender.user,
          pass: sender.pass,
        },
      });
      return { transporter: customTransporter, senderAddress: `"${sender.name}" <${sender.email}>` };
    }
  }

  // Use configured Ethereal credentials or auto-generate
  if (!defaultTransporter) {
    if (env.etherealUser && env.etherealPass) {
      defaultTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: env.etherealUser,
          pass: env.etherealPass,
        },
      });
      console.log(`[SMTP] Using configured Ethereal user: ${env.etherealUser}`);
    } else {
      console.log('[SMTP] No Ethereal credentials in .env. Generating new test account...');
      defaultAccount = await nodemailer.createTestAccount();
      defaultTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: defaultAccount.user,
          pass: defaultAccount.pass,
        },
      });
      console.log(`[SMTP] Generated Ethereal test account: ${defaultAccount.user}`);
      console.log(`[SMTP] Web login: https://ethereal.email/messages`);

      // Seed as default sender in DB
      try {
        await prisma.sender.upsert({
          where: { email: defaultAccount.user },
          update: { isDefault: true },
          create: {
            email: defaultAccount.user,
            name: 'ReachInbox Default Sender',
            host: 'smtp.ethereal.email',
            port: 587,
            user: defaultAccount.user,
            pass: defaultAccount.pass,
            isDefault: true,
          },
        });
      } catch (err) {
        // Table might not be ready yet
      }
    }
  }

  const senderUser = env.etherealUser || defaultAccount?.user || 'outreach@reachinbox.ai';
  return {
    transporter: defaultTransporter,
    senderAddress: senderEmail ? senderEmail : `"ReachInbox Outreach" <${senderUser}>`,
  };
}

export interface SendMailParams {
  from?: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface SendMailResult {
  messageId: string;
  previewUrl: string | false;
}

export async function sendMail(params: SendMailParams): Promise<SendMailResult> {
  const { transporter, senderAddress } = await getTransporter(params.from);

  const info = await transporter.sendMail({
    from: params.from || senderAddress,
    to: params.to,
    subject: params.subject,
    text: params.text || params.html?.replace(/<[^>]+>/g, ''),
    html: params.html || params.text,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`[SMTP] Email sent to ${params.to}. Preview: ${previewUrl}`);
  }

  return {
    messageId: info.messageId,
    previewUrl,
  };
}
