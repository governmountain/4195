require('dotenv').config();

const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const logger = require('./utils/logger');
const routes = require('./routes');
const { testConnection, syncDatabase } = require('./config/database');
const { connectRedis } = require('./config/redis');

const app = express();

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization'],
  credentials: true,
}));

app.use(compression());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const logFormat = ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"';
app.use(morgan(logFormat, {
  stream: {
    write: (message) => logger.info(message.trim()),
  },
}));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: {
    success: false,
    error: 'Too many requests',
    message: 'Request rate limit exceeded, please try again later',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

app.use('/api', routes);

app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON',
      message: 'Invalid request body format',
    });
  }
  
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: config.server.nodeEnv === 'development' ? err.message : 'Please contact technical support',
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Resource not found',
    message: 'The requested resource does not exist',
  });
});

let server;

const startServer = async () => {
  try {
    logger.info('Starting Global Multi-Node E-Commerce Platform System...');
    logger.info(`Environment: ${config.server.nodeEnv}`);
    
    await testConnection();
    
    await syncDatabase();
    
    await connectRedis();
    
    if (config.server.httpsEnabled) {
      logger.info('HTTPS mode enabled');
      
      const certPath = path.resolve(config.server.sslCertPath);
      const keyPath = path.resolve(config.server.sslKeyPath);
      
      if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
        logger.error('SSL certificate files not found');
        process.exit(1);
      }
      
      const options = {
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath),
      };
      
      server = https.createServer(options, app);
    } else {
      logger.info('HTTP mode enabled');
      server = http.createServer(app);
    }
    
    server.listen(config.server.port, () => {
      const protocol = config.server.httpsEnabled ? 'https' : 'http';
      logger.info(`Server started successfully, listening on port: ${config.server.port}`);
      logger.info(`Access URL: ${protocol}://localhost:${config.server.port}`);
      logger.info(`API Documentation: ${protocol}://localhost:${config.server.port}/api/health`);
    });
    
    server.on('error', (error) => {
      if (error.syscall !== 'listen') {
        throw error;
      }
      
      const bind = typeof config.server.port === 'string'
        ? 'Pipe ' + config.server.port
        : 'Port ' + config.server.port;
      
      switch (error.code) {
        case 'EACCES':
          logger.error(`${bind} requires elevated privileges`);
          process.exit(1);
          break;
        case 'EADDRINUSE':
          logger.error(`${bind} is already in use`);
          process.exit(1);
          break;
        default:
          throw error;
      }
    });
    
  } catch (error) {
    logger.error('Server startup failed:', error);
    process.exit(1);
  }
};

const gracefulShutdown = () => {
  logger.info('Shutting down server...');
  
  server.close(() => {
    logger.info('Server shut down successfully');
    process.exit(0);
  });
  
  setTimeout(() => {
    logger.error('Forcing server shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  gracefulShutdown();
});

startServer();

module.exports = app;
