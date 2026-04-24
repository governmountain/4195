const { ApiKey } = require('../models');
const logger = require('../utils/logger');

const apiKeyAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.query.api_key;
    
    if (!apiKey) {
      logger.warn('API Key missing');
      return res.status(401).json({
        success: false,
        error: 'API Key missing',
        message: 'Please provide x-api-key in request header or api_key in query parameters',
      });
    }
    
    const apiKeyRecord = await ApiKey.findOne({
      where: {
        key: apiKey,
        isActive: true,
      },
    });
    
    if (!apiKeyRecord) {
      logger.warn(`Invalid API Key: ${apiKey.substring(0, 10)}...`);
      return res.status(401).json({
        success: false,
        error: 'Invalid API Key',
        message: 'Provided API Key is invalid or disabled',
      });
    }
    
    if (apiKeyRecord.expiresAt && new Date() > apiKeyRecord.expiresAt) {
      logger.warn(`API Key expired: ${apiKeyRecord.name}`);
      return res.status(401).json({
        success: false,
        error: 'API Key expired',
        message: 'Provided API Key has expired, please contact administrator',
      });
    }
    
    await apiKeyRecord.update({
      lastUsedAt: new Date(),
      usageCount: apiKeyRecord.usageCount + 1,
    });
    
    req.apiKey = apiKeyRecord;
    req.permissions = apiKeyRecord.permissions;
    
    logger.info(`API Key verification successful: ${apiKeyRecord.name}`);
    next();
  } catch (error) {
    logger.error('API Key verification error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: 'An error occurred during API Key verification',
    });
  }
};

const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.permissions || !req.permissions[permission]) {
      logger.warn(`Insufficient permissions: ${permission} permission required`);
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
        message: `${permission} permission is required to perform this action`,
      });
    }
    next();
  };
};

module.exports = {
  apiKeyAuth,
  checkPermission,
};
