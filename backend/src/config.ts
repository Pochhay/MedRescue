import dotenv from 'dotenv';
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'medrescue-dev-jwt-secret-min-32-chars-key!';
const tokenSigningSecret =
  process.env.TOKEN_SIGNING_SECRET || 'medrescue-dev-hmac-sha256-signing-secret-key-32-chars!';

if (nodeEnv === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('FATAL: JWT_SECRET must be set (>= 32 chars) in production.');
  }
  if (!process.env.TOKEN_SIGNING_SECRET || process.env.TOKEN_SIGNING_SECRET.length < 32) {
    throw new Error('FATAL: TOKEN_SIGNING_SECRET must be set (>= 32 chars) in production.');
  }
}

const defaultCorsOrigins = [
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
    : []),
];

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : defaultCorsOrigins;

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv,
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/medrescue',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: '7d',
  tokenSigningSecret,
  holdDurationMinutes: 120,
  corsOrigins,
};
