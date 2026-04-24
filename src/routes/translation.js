const express = require('express');
const { apiKeyAuth, checkPermission } = require('../middleware/apiKeyAuth');
const TranslationService = require('../services/TranslationService');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/text', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { text, targetLanguage, sourceLanguage } = req.body;
    
    if (!text) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide text to translate',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide target language code',
      });
    }

    logger.info(`Translating text: ${text.substring(0, 50)}...`);
    
    const result = await TranslationService.translate(text, targetLanguage, sourceLanguage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Translation successful',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Translation failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error translating text:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.post('/product', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { product, targetLanguage } = req.body;
    
    if (!product) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide product information',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide target language code',
      });
    }

    logger.info(`Translating product: ${product.sku || 'unknown'} -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProduct(product, targetLanguage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Product translation successful',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Product translation failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error translating product:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.post('/products', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { products, targetLanguage } = req.body;
    
    if (!products || !Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide products array',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide target language code',
      });
    }

    logger.info(`Batch translating ${products.length} products -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProducts(products, targetLanguage);
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? 'Batch translation completed' : 'Some translations failed',
      data: result,
    });
  } catch (error) {
    logger.error('Error batch translating products:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.get('/languages', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const result = await TranslationService.getSupportedLanguages();
    
    return res.status(200).json({
      success: true,
      message: 'Successfully retrieved supported languages',
      data: result,
    });
  } catch (error) {
    logger.error('Error getting supported languages:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.post('/translate-and-save', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { productId, targetLanguage } = req.body;
    
    if (!productId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide product ID',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
        message: 'Please provide target language code',
      });
    }

    const { Product } = require('../models');
    const product = await Product.findByPk(productId);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found',
        message: 'Specified product does not exist',
      });
    }

    logger.info(`Translating and saving product: ${product.sku} -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProduct(product, targetLanguage);
    
    if (result.success) {
      await product.update({
        translations: result.translations,
        syncStatus: 'pending',
      });

      return res.status(200).json({
        success: true,
        message: 'Product translated and saved successfully',
        data: {
          sku: product.sku,
          translations: result.translations,
        },
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Product translation failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error translating and saving product:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

module.exports = router;
