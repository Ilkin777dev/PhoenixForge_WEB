import { input, password } from '@inquirer/prompts';
import bcrypt from 'bcryptjs';

function sqlText(value) {
  return "'" + value.replaceAll("'", "''") + "'";
}

async function main() {
  const name = await input({
    message: 'Имя администратора:',
    validate(value) {
      const length = value.trim().length;

      return (
        (length >= 2 && length <= 120) ||
        'Введи от 2 до 120 символов.'
      );
    },
  });

  const email = await input({
    message: 'Email администратора:',
    validate(value) {
      const normalized = value.trim().toLowerCase();

      return (
        (
          normalized.length <= 254 &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
        ) ||
        'Введи корректный email.'
      );
    },
  });

  const secret = await password({
    message: 'Пароль администратора:',
    mask: '*',
    validate(value) {
      return (
        (
          value.length >= 12 &&
          Buffer.byteLength(value, 'utf8') <= 72
        ) ||
        'Минимум 12 символов, максимум 72 байта.'
      );
    },
  });

  const confirmation = await password({
    message: 'Повтори пароль:',
    mask: '*',
  });

  if (secret !== confirmation) {
    throw new Error('Пароли не совпадают. Запусти снова.');
  }

  const passwordHash = await bcrypt.hash(secret, 12);

  const statement = `
INSERT INTO admins (
  name,
  email,
  password_hash,
  is_active
)
VALUES (
  ${sqlText(name.trim())},
  ${sqlText(email.trim().toLowerCase())},
  ${sqlText(passwordHash)},
  TRUE
)
ON CONFLICT (email) DO NOTHING;
`.trim();

  console.log('\nSQL для создания администратора:\n');
  console.log(statement);
  console.log(
    '\nНе сохраняй этот SQL в Git. Выполни его в production-базе.',
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});