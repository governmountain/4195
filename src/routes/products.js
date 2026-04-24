const express = require('express');
const { apiKeyAuth, checkPermission } = require('../middleware/apiKeyAuth');
const { Product } = require('../models');
const { Op } = require('sequelize');
const logger = require('../utils/logger');

const router = express.Router();

router.get('/', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, category, brand, search } = req.query;
    
    const whereClause = {};
    
    if (status) {
      whereClause.isActive = status === 'active';
    }
    
    if (category) {
      whereClause.category = { [Op.iLike]: `%${category}%` };
    }
    
    if (brand) {
      whereClause.brand = { [Op.iLike]: `%${brand}%` };
    }
    
    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { sku: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }
    
    const offset = (page - 1) * limit;
    
    const { count, rows } = await Product.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    
    return res.status(200).json({
      success: true,
      message: '获取商品列表成功',
      data: {
        products: rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          pages: Math.ceil(count / limit),
        },
      },
    });
  } catch (error) {
    logger.error('获取商品列表错误:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '商品不存在',
        message: '指定的商品不存在',
      });
    }
    
    return res.status(200).json({
      success: true,
      message: '获取商品详情成功',
      data: product,
    });
  } catch (error) {
    logger.error('获取商品详情错误:', error);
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
      sku,
      name,
      description,
      price,
      currency,
      stock,
      category,
      brand,
      images,
      attributes,
      sourceUrl,
      sourcePlatform,
      isActive,
      language,
      translations,
    } = req.body;
    
    if (!sku || !name) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供 SKU 和商品名称',
      });
    }
    
    const existingProduct = await Product.findOne({ where: { sku } });
    
    if (existingProduct) {
      return res.status(400).json({
        success: false,
        error: 'SKU 已存在',
        message: '指定的 SKU 已存在',
      });
    }
    
    const product = await Product.create({
      sku,
      name,
      description,
      price: price || 0,
      currency: currency || 'USD',
      stock: stock || 0,
      category,
      brand,
      images: images || [],
      attributes: attributes || {},
      sourceUrl,
      sourcePlatform,
      isActive: isActive !== undefined ? isActive : true,
      language: language || 'en',
      translations: translations || {},
      syncStatus: 'pending',
    });
    
    logger.info(`创建商品成功: ${sku}`);
    
    return res.status(201).json({
      success: true,
      message: '商品创建成功',
      data: product,
    });
  } catch (error) {
    logger.error('创建商品错误:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '商品不存在',
        message: '指定的商品不存在',
      });
    }
    
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    
    updateData.syncStatus = 'pending';
    
    await product.update(updateData);
    
    logger.info(`更新商品成功: ${product.sku}`);
    
    return res.status(200).json({
      success: true,
      message: '商品更新成功',
      data: product,
    });
  } catch (error) {
    logger.error('更新商品错误:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '商品不存在',
        message: '指定的商品不存在',
      });
    }
    
    const sku = product.sku;
    await product.destroy();
    
    logger.info(`删除商品成功: ${sku}`);
    
    return res.status(200).json({
      success: true,
      message: '商品删除成功',
      data: {
        id,
        sku,
      },
    });
  } catch (error) {
    logger.error('删除商品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/sync/pending', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const { limit = 100 } = req.query;
    
    const pendingProducts = await Product.findAll({
      where: {
        syncStatus: { [Op.in]: ['pending', 'failed'] },
      },
      order: [['updatedAt', 'ASC']],
      limit: parseInt(limit),
    });
    
    return res.status(200).json({
      success: true,
      message: '获取待同步商品列表成功',
      data: {
        count: pendingProducts.length,
        products: pendingProducts,
      },
    });
  } catch (error) {
    logger.error('获取待同步商品列表错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/:id/mark-synced', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '商品不存在',
        message: '指定的商品不存在',
      });
    }
    
    await product.update({
      syncStatus: 'synced',
      lastSyncedAt: new Date(),
    });
    
    return res.status(200).json({
      success: true,
      message: '商品标记为已同步成功',
      data: product,
    });
  } catch (error) {
    logger.error('标记商品已同步错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

module.exports = router;
