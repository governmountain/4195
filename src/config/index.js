require('dotenv').config();

module.exports = {
  server: {
    port: process.env.PORT || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    httpsEnabled: process.env.HTTPS_ENABLED === 'true',
    sslCertPath: process.env.SSL_CERT_PATH || './certificates/server.crt',
    sslKeyPath: process.env.SSL_KEY_PATH || './certificates/server.key',
  },
  
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    name: process.env.DB_NAME || 'ecommerce_platform',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    password: process.env.REDIS_PASSWORD || '',
  },
  
  jwt: {
    secret: process.env.JWT_SECRET || 'default_jwt_secret_key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  
  apiKey: {
    length: parseInt(process.env.API_KEY_LENGTH, 10) || 32,
  },
  
  sync: {
    batchSize: parseInt(process.env.SYNC_BATCH_SIZE, 10) || 100,
    interval: parseInt(process.env.SYNC_INTERVAL, 10) || 5000,
    maxRetries: parseInt(process.env.SYNC_MAX_RETRIES, 10) || 3,
    retryDelay: parseInt(process.env.SYNC_RETRY_DELAY, 10) || 1000,
  },
  
  translation: {
    provider: process.env.TRANSLATION_PROVIDER || 'openai',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    googleTranslateApiKey: process.env.GOOGLE_TRANSLATE_API_KEY || '',
    defaultSourceLanguage: process.env.DEFAULT_SOURCE_LANGUAGE || 'en',
    defaultTargetLanguage: process.env.DEFAULT_TARGET_LANGUAGE || 'zh',
  },
  
  scraper: {
    timeout: parseInt(process.env.SCRAPER_TIMEOUT, 10) || 30000,
    maxRetries: parseInt(process.env.SCRAPER_MAX_RETRIES, 10) || 3,
    retryDelay: parseInt(process.env.SCRAPER_RETRY_DELAY, 10) || 2000,
    concurrency: parseInt(process.env.SCRAPER_CONCURRENCY, 10) || 5,
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || './logs/app.log',
  },
  
  peerNodes: process.env.PEER_NODES ? JSON.parse(process.env.PEER_NODES) : [],
};
