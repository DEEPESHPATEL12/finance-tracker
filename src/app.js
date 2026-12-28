import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRoutes } from './routes/auth.js';
import { categoryRoutes } from './routes/categories.js';
import { goalRoutes } from './routes/goals.js';
import { rateRoutes } from './routes/rates.js';
import { reportRoutes } from './routes/reports.js';
import { transactionRoutes } from './routes/transactions.js';
import { transferRoutes } from './routes/transfers.js';
import { walletRoutes } from './routes/wallets.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export const app = express();

// A host such as Render puts one proxy in front of the app. Trusting it gives the visitor's own address.
if (config.isProduction) app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    // 'unsafe-inline' is for style attributes only (progress bars); scripts stay locked to our own files.
    directives: { 'style-src': ["'self'", "'unsafe-inline'"], 'upgrade-insecure-requests': null },
  },
}));

const api = express.Router();
api.use(express.json({ limit: '20kb' }), cookieParser());
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
api.use('/auth', authRoutes);
api.use(requireAuth); // everything below needs a logged-in user
api.use('/wallets', walletRoutes);
api.use('/categories', categoryRoutes);
api.use('/transactions', transactionRoutes);
api.use('/transfers', transferRoutes);
api.use('/goals', goalRoutes);
api.use('/rates', rateRoutes);
api.use('/reports', reportRoutes);

api.use(notFound);
app.use('/api', api);

// The built React app. Unknown paths get index.html so React Router can handle them.
app.use(express.static(path('../dist')));
app.get('/{*path}', (req, res, next) => {
  if (req.accepts('html')) res.sendFile(path('../dist/index.html'));
  else next();
});
app.use(notFound);
app.use(errorHandler);
