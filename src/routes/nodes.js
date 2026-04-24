const express = require('express');
const { apiKeyAuth, checkPermission } = require('../middleware/apiKeyAuth');
const { Node, SyncLog } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

router.get('/', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { status, region } = req.query;
    
    const whereClause = {};
    
    if (status) {
      whereClause.status = status;
    }
    
    if (region) {
      whereClause.region = { [Op.iLike]: `%${region}%` };
    }
    
    const nodes = await Node.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
    });
    
    return res.status(200).json({
      success: true,
      message: '获取节点列表成功',
      data: {
        nodes,
        total: nodes.length,
      },
    });
  } catch (error) {
    logger.error('获取节点列表错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/:id', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { id } = req.params;
    
    const node = await Node.findByPk(id);
    
    if (!node) {
      return res.status(404).json({
        success: false,
        error: '节点不存在',
        message: '指定的节点不存在',
      });
    }
    
    return res.status(200).json({
      success: true,
      message: '获取节点详情成功',
      data: node,
    });
  } catch (error) {
    logger.error('获取节点详情错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const {
      name,
      url,
      apiKey,
      status,
      region,
      language,
      metadata,
    } = req.body;
    
    if (!name || !url || !apiKey) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供节点名称、URL 和 API Key',
      });
    }
    
    const existingNode = await Node.findOne({
      where: {
        [Op.or]: [{ name }, { url }],
      },
    });
    
    if (existingNode) {
      return res.status(400).json({
        success: false,
        error: '节点已存在',
        message: '节点名称或 URL 已存在',
      });
    }
    
    const node = await Node.create({
      name,
      url,
      apiKey,
      status: status || 'active',
      region,
      language: language || 'en',
      metadata: metadata || {},
    });
    
    logger.info(`创建节点成功: ${name}`);
    
    return res.status(201).json({
      success: true,
      message: '节点创建成功',
      data: node,
    });
  } catch (error) {
    logger.error('创建节点错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.put('/:id', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    const node = await Node.findByPk(id);
    
    if (!node) {
      return res.status(404).json({
        success: false,
        error: '节点不存在',
        message: '指定的节点不存在',
      });
    }
    
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    
    await node.update(updateData);
    
    logger.info(`更新节点成功: ${node.name}`);
    
    return res.status(200).json({
      success: true,
      message: '节点更新成功',
      data: node,
    });
  } catch (error) {
    logger.error('更新节点错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.delete('/:id', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { id } = req.params;
    
    const node = await Node.findByPk(id);
    
    if (!node) {
      return res.status(404).json({
        success: false,
        error: '节点不存在',
        message: '指定的节点不存在',
      });
    }
    
    const nodeName = node.name;
    await node.destroy();
    
    logger.info(`删除节点成功: ${nodeName}`);
    
    return res.status(200).json({
      success: true,
      message: '节点删除成功',
      data: {
        id,
        name: nodeName,
      },
    });
  } catch (error) {
    logger.error('删除节点错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/generate-api-key', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { length = 32 } = req.body;
    
    const apiKey = this.generateApiKey(length);
    
    return res.status(200).json({
      success: true,
      message: 'API Key 生成成功',
      data: {
        apiKey,
      },
    });
  } catch (error) {
    logger.error('生成 API Key 错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/:id/sync-logs', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20, status } = req.query;
    
    const whereClause = {
      targetNodeId: id,
    };
    
    if (status) {
      whereClause.status = status;
    }
    
    const offset = (page - 1) * limit;
    
    const { count, rows } = await SyncLog.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    
    const node = await Node.findByPk(id);
    
    return res.status(200).json({
      success: true,
      message: '获取节点同步日志成功',
      data: {
        node: node ? { id: node.id, name: node.name } : null,
        logs: rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          pages: Math.ceil(count / limit),
        },
      },
    });
  } catch (error) {
    logger.error('获取节点同步日志错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/:id/test-connection', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { id } = req.params;
    
    const node = await Node.findByPk(id);
    
    if (!node) {
      return res.status(404).json({
        success: false,
        error: '节点不存在',
        message: '指定的节点不存在',
      });
    }
    
    const axios = require('axios');
    
    try {
      const response = await axios.get(`${node.url}/api/health`, {
        headers: {
          'x-api-key': node.apiKey,
        },
        timeout: 10000,
      });
      
      return res.status(200).json({
        success: true,
        message: '节点连接测试成功',
        data: {
          node: { id: node.id, name: node.name, url: node.url },
          response: response.data,
        },
      });
    } catch (error) {
      return res.status(200).json({
        success: false,
        error: '节点连接失败',
        message: error.message,
        data: {
          node: { id: node.id, name: node.name, url: node.url },
        },
      });
    }
  } catch (error) {
    logger.error('测试节点连接错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

function generateApiKey(length = 32) {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let apiKey = '';
  for (let i = 0; i < length; i++) {
    apiKey += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return apiKey;
}

module.exports = router;
