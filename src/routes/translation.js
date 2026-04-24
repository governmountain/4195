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
        error: '缺少必要参数',
        message: '请提供要翻译的文本',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供目标语言代码',
      });
    }

    logger.info(`翻译文本: ${text.substring(0, 50)}...`);
    
    const result = await TranslationService.translate(text, targetLanguage, sourceLanguage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: '翻译成功',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '翻译失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('翻译文本错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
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
        error: '缺少必要参数',
        message: '请提供产品信息',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供目标语言代码',
      });
    }

    logger.info(`翻译产品: ${product.sku || 'unknown'} -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProduct(product, targetLanguage);
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: '产品翻译成功',
        data: result,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '产品翻译失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('翻译产品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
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
        error: '缺少必要参数',
        message: '请提供产品数组',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供目标语言代码',
      });
    }

    logger.info(`批量翻译 ${products.length} 个产品 -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProducts(products, targetLanguage);
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? '批量翻译完成' : '部分翻译失败',
      data: result,
    });
  } catch (error) {
    logger.error('批量翻译产品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/languages', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const result = await TranslationService.getSupportedLanguages();
    
    return res.status(200).json({
      success: true,
      message: '获取支持的语言列表成功',
      data: result,
    });
  } catch (error) {
    logger.error('获取支持的语言列表错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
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
        error: '缺少必要参数',
        message: '请提供产品 ID',
      });
    }

    if (!targetLanguage) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供目标语言代码',
      });
    }

    const { Product } = require('../models');
    const product = await Product.findByPk(productId);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '产品不存在',
        message: '指定的产品不存在',
      });
    }

    logger.info(`翻译并保存产品: ${product.sku} -> ${targetLanguage}`);
    
    const result = await TranslationService.translateProduct(product, targetLanguage);
    
    if (result.success) {
      await product.update({
        translations: result.translations,
        syncStatus: 'pending',
      });

      return res.status(200).json({
        success: true,
        message: '产品翻译并保存成功',
        data: {
          sku: product.sku,
          translations: result.translations,
        },
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '产品翻译失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('翻译并保存产品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

module.exports = router;
