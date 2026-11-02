import 'dotenv/config';

import express from 'express';
import nodemailer from 'nodemailer';

import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

const router = express.Router();

const recipient = 'said.abd198924@gmail.com';

const appOrigin = new URL(
  process.env.APP_ORIGIN || 'http://localhost:5173',
).origin;

function singleLine(value) {
  return !/[\u0000-\u001F\u007F]/.test(value);
}

const schema = z.object({
  name: z.string()
    .trim()
    .min(2)
    .max(120)
    .refine(singleLine),

  email: z.string()
    .trim()
    .max(254)
    .email()
    .refine(singleLine),

  phone: z.string()
    .trim()
    .max(40)
    .refine(singleLine)
    .optional()
    .default(''),

  message: z.string()
    .trim()
    .min(10)
    .max(4000)
    .refine(
      (value) =>
        !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
          .test(value),
    ),

  website: z.string()
    .max(200)
    .optional()
    .default(''),
}).strict();

let transporter;

function mailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const secure =
    (process.env.SMTP_SECURE || 'true') === 'true';

  if (
    !host ||
    !user ||
    !pass ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !z.string().email().safeParse(user).success ||
    pass === 'YOUR_APP_PASSWORD'
  ) {
    throw Object.assign(
      new Error('SMTP is not configured.'),
      {
        code: 'SMTP_CONFIG',
      },
    );
  }

  transporter ||= nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,

    auth: {
      user,
      pass,
    },

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,

    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return {
    transporter,
    sender: user,
  };
}

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,

  standardHeaders: 'draft-8',
  legacyHeaders: false,

  message: {
    message:
      'Sorğu limiti bitdi. ' +
      '15 dəqiqə sonra yenidən yoxla.',
  },
});

router.post(
  '/',

  (req, res, next) => {
    if (req.get('origin') !== appOrigin) {
      return res.status(403).json({
        message:
          'Sorğunun mənbəyi qəbul edilmir.',
      });
    }

    if (!req.is('application/json')) {
      return res.status(415).json({
        message: 'JSON məlumatları tələb olunur.',
      });
    }

    next();
  },

  limiter,

  async (req, res) => {
    const parsed = schema.safeParse(req.body);

    if (
      !parsed.success ||
      parsed.data.website !== ''
    ) {
      return res.status(400).json({
        message:
          'Ad, email və mesajı yoxla. ' +
          'Mesaj ən azı 10 simvol olmalıdır.',
      });
    }

    const {
      name,
      email,
      phone,
      message,
    } = parsed.data;

    try {
      const {
        transporter,
        sender,
      } = mailTransport();

      const info = await transporter.sendMail({
        from: {
          name: 'PHOENIX FORGE',
          address: sender,
        },

        to: recipient,

        replyTo: {
          address: email,
        },

        subject:
          'PHOENIX FORGE — yeni dizayn müraciəti',

        text: [
          'Saytdan yeni fərdi dizayn müraciəti',
          '',
          `Ad: ${name}`,
          `Email: ${email}`,
          `Telefon: ${phone || 'Qeyd edilməyib'}`,
          '',
          'Mesaj:',
          message,
        ].join('\n'),
      });

      const accepted = (info.accepted || []).some(
        (value) => {
          const address =
            typeof value === 'string'
              ? value
              : value?.address;

          return (
            address?.toLowerCase() ===
            recipient.toLowerCase()
          );
        },
      );

      if (!accepted) {
        throw Object.assign(
          new Error('Recipient not accepted.'),
          {
            code: 'MAIL_REJECTED',
          },
        );
      }

      res.status(201).json({
        message:
          'Müraciətin göndərildi. ' +
          'Tezliklə səninlə əlaqə saxlayacağıq.',
      });
    } catch (error) {
      console.error('Contact mail error:', {
        code: error?.code,
        responseCode: error?.responseCode,
      });

      res.status(503).json({
        message:
          'Müraciət göndərilmədi. ' +
          'Bir az sonra yoxla və ya ' +
          'Instagram-da bizə yaz.',
      });
    }
  },
);

export default router;