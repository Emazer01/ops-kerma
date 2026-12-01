import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import masterRoutes from './modules/master/master.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import activitiesRoutes from './modules/activities/activities.routes';
import historyRoutes from './modules/history/history.routes';
import archivesRoutes from './modules/archives/archives.routes';
import filesRoutes from './modules/files/files.routes';
import reportsRoutes from './modules/reports/reports.routes';
import auditRoutes from './modules/audit/audit.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import settingsRoutes from './modules/settings/settings.routes';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set(
  [
    ...env.corsOrigin.split(',').map((o) => o.trim().replace(/\/+$/, '')),
    'http://localhost:3000',
    'https://ops-kerma.vercel.app',
  ].filter(Boolean)
);

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (
      allowedOrigins.has(normalized) ||
      /^https:\/\/ops-kerma(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized)
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(morgan('dev'));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa menit lagi.',
  },
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 300,
});

app.use('/api/auth/login', authLimiter);
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'OPERASIONAL KERMA API',
    status: 'OK',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/master', masterRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/activities', activitiesRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/archives', archivesRoutes);
app.use('/api/files', filesRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/settings', settingsRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    code: 'ENDPOINT_NOT_FOUND',
    message: 'Endpoint API tidak ditemukan.',
  });
});

app.use(errorHandler);

export default app;
