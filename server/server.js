require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const path = require('path');

const connectDB = require('./utils/db');
const initializeDatabase = require('./utils/dbInit');
const ensureAdminUser = require('./utils/ensureAdminUser');
const constants = require('./config/constants');
const { apiLimiter } = require('./middleware/rateLimiter');
const sanitizeInput = require('./middleware/sanitize');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const taskRoutes = require('./routes/tasks');
const analyticsRoutes = require('./routes/analytics');
const salaryRoutes = require('./routes/salary');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leave');

const app = express();

const ensureRequiredEnv = () => {
  const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}
app.use(helmet());
app.use(cookieParser());

const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:5174'
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

const isProd = process.env.NODE_ENV === 'production';
let sessionStore;
const shouldUseRedis = process.env.NODE_ENV === 'production' && process.env.REDIS_URL;
if (shouldUseRedis) {
  try {
    const { createClient } = require('redis');
    const RedisStore = require('connect-redis').default;
    const redisClient = createClient({ url: process.env.REDIS_URL });
    redisClient.on('error', (err) => console.error('Redis Client Error', err));
    redisClient.connect().catch((err) => console.error('Redis connect error', err));
    sessionStore = new RedisStore({ client: redisClient });
  } catch (err) {
    console.warn('Redis packages not installed. Falling back to MemoryStore.');
  }
}

app.use(session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || 'promanage-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: isProd,
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

app.use(apiLimiter);

app.use(express.json({ limit: constants.JSON_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: constants.URL_ENCODED_LIMIT }));
app.use(sanitizeInput);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/salary', salaryRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave', leaveRoutes);

// Development-friendly file serving. This keeps current behavior intact, but
// protected file access should eventually move behind an authenticated route.
const developmentUploadsAccess = (req, res, next) => {
  next();
};
app.use('/uploads', developmentUploadsAccess, express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'ProManage API is running!',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

app.use(express.static(path.join(__dirname, '../client/dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

const listenWithFallbackPort = (initialPort, maxTries = 10) => {
  let currentPort = initialPort;
  let attempts = 0;

  const tryListen = () => {
    const server = app.listen(currentPort, () => {
      console.log(`ProManage Server running on port ${currentPort}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE' && attempts < maxTries - 1) {
        attempts += 1;
        currentPort += 1;
        console.warn(`Port in use. Retrying on ${currentPort}...`);
        setTimeout(tryListen, 200);
        return;
      }

      throw error;
    });
  };

  tryListen();
};

const startServer = async () => {
  try {
    ensureRequiredEnv();
    await connectDB();
    await initializeDatabase();
    await ensureAdminUser();

    listenWithFallbackPort(PORT);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app;
