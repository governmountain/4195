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
      message: 'Successfully retrieved product list',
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
    logger.error('Error getting product list:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: 'Specified product does not exist',
      });
    }
    
    return res.status(200).json({
      success: true,
      message: 'Successfully retrieved product details',
      data: product,
    });
  } catch (error) {
    logger.error('Error getting product details:', error);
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
        error: 'Missing required parameters',
        message: 'Please provide SKU and product name',
      });
    }
    
    const existingProduct = await Product.findOne({ where: { sku } });
    
    if (existingProduct) {
      return res.status(400).json({
        success: false,
        error: 'SKU already exists',
        message: 'Specified SKU already exists',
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
    
    logger.info(`Product created successfully: ${sku}`);
    
    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    logger.error('Error creating product:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: 'Specified product does not exist',
      });
    }
    
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    
    updateData.syncStatus = 'pending';
    
    await product.update(updateData);
    
    logger.info(`Product updated successfully: ${product.sku}`);
    
    return res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    logger.error('Error updating product:', error);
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
    
    const product = await Product.findByPk(id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: 'Specified product does not exist',
      });
    }
    
    const sku = product.sku;
    await product.destroy();
    
    logger.info(`Product deleted successfully: ${sku}`);
    
    return res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
      data: {
        id,
        sku,
      },
    });
  } catch (error) {
    logger.error('Error deleting product:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
      message: 'Successfully retrieved pending sync products',
      data: {
        count: pendingProducts.length,
        products: pendingProducts,
      },
    });
  } catch (error) {
    logger.error('Error getting pending sync products:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Product not found',
        message: 'Specified product does not exist',
      });
    }
    
    await product.update({
      syncStatus: 'synced',
      lastSyncedAt: new Date(),
    });
    
    return res.status(200).json({
      success: true,
      message: 'Product marked as synced successfully',
      data: product,
    });
  } catch (error) {
    logger.error('Error marking product as synced:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

module.exports = router;
