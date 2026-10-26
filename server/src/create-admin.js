import { input, password } from '@inquirer/prompts';
import bcrypt from 'bcryptjs';

import { pool } from './db.js';

async function createAdmin() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT admins_email_lowercase
          CHECK (email = LOWER(email))
      )
    `);

    const name = (
      await input({
        message: 'Administrator name:',
        validate(value) {
          const length = value.trim().length;

          return (
            (length >= 2 && length <= 120) ||
            'Enter a name between 2 and 120 characters.'
          );
        },
      })
    ).trim();

    const email = (
      await input({
        message: 'Administrator email:',
        validate(value) {
          const normalized = value.trim();

          return (
            (
              normalized.length <= 254 &&
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
            ) ||
            'Enter a valid email.'
          );
        },
      })
    )
      .trim()
      .toLowerCase();

    const existing = await pool.query(
      'SELECT id FROM admins WHERE email = $1',
      [email],
    );

    if (existing.rows.length > 0) {
      console.log(
        'An administrator with this email already exists.',
      );

      return;
    }

    const adminPassword = await password({
      message: 'Administrator password:',
      mask: '*',

      validate(value) {
        if (value.length < 12) {
          return 'Use at least 12 characters.';
        }

        if (Buffer.byteLength(value, 'utf8') > 72) {
          return 'Use a password no longer than 72 UTF-8 bytes.';
        }

        return true;
      },
    });

    const confirmation = await password({
      message: 'Repeat password:',
      mask: '*',

      validate(value) {
        return (
          value === adminPassword ||
          'Passwords do not match.'
        );
      },
    });

    if (confirmation !== adminPassword) {
      return;
    }

    const passwordHash = await bcrypt.hash(
      adminPassword,
      12,
    );

    await pool.query(
      `
        INSERT INTO admins (
          name,
          email,
          password_hash
        )
        VALUES ($1, $2, $3)
      `,
      [name, email, passwordHash],
    );

    console.log('Administrator created successfully.');
  } catch (error) {
    if (error.name === 'ExitPromptError') {
      console.log('Administrator creation cancelled.');
    } else {
      console.error('Administrator creation failed:', error);
      process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
}

await createAdmin();