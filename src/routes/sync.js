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
        error: 'Invalid sync package format',
        message: 'Sync package must contain records array',
      });
    }

    logger.info(`Receiving sync package: ${syncPackage.records.length} records`);
    
    const result = await SyncService.receiveSyncPackage(syncPackage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Sync completed',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Sync failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error receiving sync package:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Missing required parameters',
        message: 'Please provide target node ID',
      });
    }

    const { Node } = require('../models');
    const targetNode = await Node.findByPk(nodeId);
    
    if (!targetNode) {
      return res.status(404).json({
        success: false,
        error: 'Node not found',
        message: 'Specified target node does not exist',
      });
    }

    if (targetNode.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: 'Node not available',
        message: 'Target node is not in active status',
      });
    }

    logger.info(`Starting push to node: ${targetNode.name}`);
    
    const result = await SyncService.executeSyncToNode(targetNode);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Push sync completed',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Push sync failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Push sync error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.post('/push-all', apiKeyAuth, checkPermission('sync'), async (req, res) => {
  try {
    logger.info('Starting push to all active nodes');
    
    const result = await SyncService.syncToAllActiveNodes();
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? 'Push to all nodes completed' : 'Push to some nodes failed',
      data: result,
    });
  } catch (error) {
    logger.error('Push to all nodes error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
    logger.error('Error getting sync status:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

module.exports = router;
