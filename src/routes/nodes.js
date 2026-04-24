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
      message: 'Successfully retrieved node list',
      data: {
        nodes,
        total: nodes.length,
      },
    });
  } catch (error) {
    logger.error('Error getting node list:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Node not found',
        message: 'Specified node does not exist',
      });
    }
    
    return res.status(200).json({
      success: true,
      message: 'Successfully retrieved node details',
      data: node,
    });
  } catch (error) {
    logger.error('Error getting node details:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Missing required parameters',
        message: 'Please provide node name, URL, and API Key',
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
        error: 'Node already exists',
        message: 'Node name or URL already exists',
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
    
    logger.info(`Node created successfully: ${name}`);
    
    return res.status(201).json({
      success: true,
      message: 'Node created successfully',
      data: node,
    });
  } catch (error) {
    logger.error('Error creating node:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Node not found',
        message: 'Specified node does not exist',
      });
    }
    
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    
    await node.update(updateData);
    
    logger.info(`Node updated successfully: ${node.name}`);
    
    return res.status(200).json({
      success: true,
      message: 'Node updated successfully',
      data: node,
    });
  } catch (error) {
    logger.error('Error updating node:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Node not found',
        message: 'Specified node does not exist',
      });
    }
    
    const nodeName = node.name;
    await node.destroy();
    
    logger.info(`Node deleted successfully: ${nodeName}`);
    
    return res.status(200).json({
      success: true,
      message: 'Node deleted successfully',
      data: {
        id,
        name: nodeName,
      },
    });
  } catch (error) {
    logger.error('Error deleting node:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.post('/generate-api-key', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { length = 32 } = req.body;
    
    const apiKey = generateApiKey(length);
    
    return res.status(200).json({
      success: true,
      message: 'API Key generated successfully',
      data: {
        apiKey,
      },
    });
  } catch (error) {
    logger.error('Error generating API Key:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
      message: 'Successfully retrieved node sync logs',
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
    logger.error('Error getting node sync logs:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Node not found',
        message: 'Specified node does not exist',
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
        message: 'Node connection test successful',
        data: {
          node: { id: node.id, name: node.name, url: node.url },
          response: response.data,
        },
      });
    } catch (error) {
      return res.status(200).json({
        success: false,
        error: 'Node connection failed',
        message: error.message,
        data: {
          node: { id: node.id, name: node.name, url: node.url },
        },
      });
    }
  } catch (error) {
    logger.error('Error testing node connection:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
