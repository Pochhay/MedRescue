import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/medrescue',
  jwtSecret: process.env.JWT_SECRET || 'medrescue-dev-jwt-secret-min-32-chars-key!',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: '7d',
  tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET || 'medrescue-dev-hmac-sha256-signing-secret-key-32-chars!',
  holdDurationMinutes: 120,
};
