const { ApiKey } = require('../models');
const logger = require('../utils/logger');

const apiKeyAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.query.api_key;
    
    if (!apiKey) {
      logger.warn('API Key 缺失');
      return res.status(401).json({
        success: false,
        error: 'API Key 缺失',
        message: '请在请求头中提供 x-api-key 或在查询参数中提供 api_key',
      });
    }
    
    const apiKeyRecord = await ApiKey.findOne({
      where: {
        key: apiKey,
        isActive: true,
      },
    });
    
    if (!apiKeyRecord) {
      logger.warn(`无效的 API Key: ${apiKey.substring(0, 10)}...`);
      return res.status(401).json({
        success: false,
        error: '无效的 API Key',
        message: '提供的 API Key 无效或已被禁用',
      });
    }
    
    if (apiKeyRecord.expiresAt && new Date() > apiKeyRecord.expiresAt) {
      logger.warn(`API Key 已过期: ${apiKeyRecord.name}`);
      return res.status(401).json({
        success: false,
        error: 'API Key 已过期',
        message: '提供的 API Key 已过期，请联系管理员',
      });
    }
    
    await apiKeyRecord.update({
      lastUsedAt: new Date(),
      usageCount: apiKeyRecord.usageCount + 1,
    });
    
    req.apiKey = apiKeyRecord;
    req.permissions = apiKeyRecord.permissions;
    
    logger.info(`API Key 验证成功: ${apiKeyRecord.name}`);
    next();
  } catch (error) {
    logger.error('API Key 验证错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: 'API Key 验证过程中发生错误',
    });
  }
};

const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.permissions || !req.permissions[permission]) {
      logger.warn(`权限不足: 需要 ${permission} 权限`);
      return res.status(403).json({
        success: false,
        error: '权限不足',
        message: `需要 ${permission} 权限才能执行此操作`,
      });
    }
    next();
  };
};

module.exports = {
  apiKeyAuth,
  checkPermission,
};
