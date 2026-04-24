const express = require('express');
const { apiKeyAuth, checkPermission } = require('../middleware/apiKeyAuth');
const SyncService = require('../services/SyncService');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/receive', apiKeyAuth, checkPermission('sync'), async (req, res) => {
  try {
    const syncPackage = req.body;
    
    if (!syncPackage || !syncPackage.records || !Array.isArray(syncPackage.records)) {
      return res.status(400).json({
        success: false,
        error: '无效的同步包格式',
        message: '同步包必须包含 records 数组',
      });
    }

    logger.info(`接收同步包: ${syncPackage.records.length} 条记录`);
    
    const result = await SyncService.receiveSyncPackage(syncPackage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: '同步完成',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '同步失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('接收同步包错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/push', apiKeyAuth, checkPermission('sync'), async (req, res) => {
  try {
    const { nodeId } = req.body;
    
    if (!nodeId) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供目标节点 ID',
      });
    }

    const { Node } = require('../models');
    const targetNode = await Node.findByPk(nodeId);
    
    if (!targetNode) {
      return res.status(404).json({
        success: false,
        error: '节点不存在',
        message: '指定的目标节点不存在',
      });
    }

    if (targetNode.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: '节点不可用',
        message: '目标节点不是活动状态',
      });
    }

    logger.info(`开始推送到节点: ${targetNode.name}`);
    
    const result = await SyncService.executeSyncToNode(targetNode);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: '推送同步完成',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '推送同步失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('推送同步错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/push-all', apiKeyAuth, checkPermission('sync'), async (req, res) => {
  try {
    logger.info('开始推送到所有活动节点');
    
    const result = await SyncService.syncToAllActiveNodes();
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? '所有节点推送完成' : '部分节点推送失败',
      data: result,
    });
  } catch (error) {
    logger.error('推送到所有节点错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/status', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { SyncLog } = require('../models');
    const { Op } = require('sequelize');
    
    const recentSyncs = await SyncLog.findAll({
      order: [['createdAt', 'DESC']],
      limit: 20,
    });
    
    const pendingCount = await SyncLog.count({
      where: {
        status: {
          [Op.in]: ['pending', 'running'],
        },
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        pendingCount,
        recentSyncs,
      },
    });
  } catch (error) {
    logger.error('获取同步状态错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

module.exports = router;
