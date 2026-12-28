import { existsSync } from 'node:fs';

// Node reads .env itself, so no dotenv dependency is needed.
if (existsSync('.env')) process.loadEnvFile('.env');

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy .env.example to .env and set it.`);
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  ratesUrl: process.env.RATES_URL || 'https://api.frankfurter.dev/v1/latest',
  isProduction: process.env.NODE_ENV === 'production',
};
