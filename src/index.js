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
    error: '请求过多',
    message: '请求频率超限，请稍后再试',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

app.use('/api', routes);

app.use((err, req, res, next) => {
  logger.error('未捕获的错误:', err);
  
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: '无效的 JSON',
      message: '请求体格式无效',
    });
  }
  
  res.status(500).json({
    success: false,
    error: '服务器内部错误',
    message: config.server.nodeEnv === 'development' ? err.message : '请联系技术支持',
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: '资源不存在',
    message: '请求的资源不存在',
  });
});

let server;

const startServer = async () => {
  try {
    logger.info('正在启动全球多节点电商平台系统...');
    logger.info(`环境: ${config.server.nodeEnv}`);
    
    await testConnection();
    
    await syncDatabase();
    
    await connectRedis();
    
    if (config.server.httpsEnabled) {
      logger.info('启用 HTTPS 模式');
      
      const certPath = path.resolve(config.server.sslCertPath);
      const keyPath = path.resolve(config.server.sslKeyPath);
      
      if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
        logger.error('SSL 证书文件不存在');
        process.exit(1);
      }
      
      const options = {
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath),
      };
      
      server = https.createServer(options, app);
    } else {
      logger.info('启用 HTTP 模式');
      server = http.createServer(app);
    }
    
    server.listen(config.server.port, () => {
      const protocol = config.server.httpsEnabled ? 'https' : 'http';
      logger.info(`服务器启动成功，监听端口: ${config.server.port}`);
      logger.info(`访问地址: ${protocol}://localhost:${config.server.port}`);
      logger.info(`API 文档: ${protocol}://localhost:${config.server.port}/api/health`);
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
          logger.error(`${bind} 需要提升权限`);
          process.exit(1);
          break;
        case 'EADDRINUSE':
          logger.error(`${bind} 已被占用`);
          process.exit(1);
          break;
        default:
          throw error;
      }
    });
    
  } catch (error) {
    logger.error('服务器启动失败:', error);
    process.exit(1);
  }
};

const gracefulShutdown = () => {
  logger.info('正在关闭服务器...');
  
  server.close(() => {
    logger.info('服务器已关闭');
    process.exit(0);
  });
  
  setTimeout(() => {
    logger.error('强制关闭服务器');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的 Promise 拒绝:', reason);
});
process.on('uncaughtException', (error) => {
  logger.error('未捕获的异常:', error);
  gracefulShutdown();
});

startServer();

module.exports = app;
