const { createClient } = require('redis');
const config = require('./index');

const redisClient = createClient({
  url: `redis://${config.redis.host}:${config.redis.port}`,
  password: config.redis.password || undefined,
});

redisClient.on('error', (err) => {
  console.error('Redis 连接错误:', err);
});

redisClient.on('connect', () => {
  console.log('Redis 连接成功');
});

const connectRedis = async () => {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error('Redis 连接失败:', error);
    process.exit(1);
  }
};

module.exports = {
  redisClient,
  connectRedis
};
