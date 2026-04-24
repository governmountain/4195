const express = require('express');
const { apiKeyAuth, checkPermission } = require('../middleware/apiKeyAuth');
const ScraperService = require('../services/ScraperService');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/scrape', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { url, useBrowser, platform } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供商品 URL',
      });
    }

    logger.info(`开始采集商品: ${url}`);
    
    const result = await ScraperService.scrapeProduct(url, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: '商品采集成功',
        data: result.data,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '商品采集失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('采集商品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/scrape-batch', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { urls, useBrowser, platform } = req.body;
    
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供商品 URL 数组',
      });
    }

    logger.info(`开始批量采集 ${urls.length} 个商品`);
    
    const result = await ScraperService.scrapeProducts(urls, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? '批量采集完成' : '部分采集失败',
      data: result,
    });
  } catch (error) {
    logger.error('批量采集商品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/scrape-and-save', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { url, useBrowser, platform } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供商品 URL',
      });
    }

    logger.info(`开始采集并保存商品: ${url}`);
    
    const result = await ScraperService.scrapeAndSave(url, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `商品${result.action === 'updated' ? '更新' : '保存'}成功`,
        data: result.data,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: '商品采集或保存失败',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('采集并保存商品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.post('/scrape-and-save-batch', apiKeyAuth, checkPermission('write'), async (req, res) => {
  try {
    const { urls, useBrowser, platform } = req.body;
    
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数',
        message: '请提供商品 URL 数组',
      });
    }

    logger.info(`开始批量采集并保存 ${urls.length} 个商品`);
    
    const results = [];
    for (const url of urls) {
      const result = await ScraperService.scrapeAndSave(url, {
        useBrowser: useBrowser === true,
        platform,
      });
      results.push({
        url,
        ...result,
      });
    }
    
    const successCount = results.filter(r => r.success).length;
    const failedCount = results.filter(r => !r.success).length;
    
    return res.status(200).json({
      success: successCount > 0,
      message: successCount > 0 ? '批量采集并保存完成' : '全部失败',
      data: {
        total: results.length,
        successCount,
        failedCount,
        results,
      },
    });
  } catch (error) {
    logger.error('批量采集并保存商品错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

router.get('/platforms', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const platforms = [
      { code: 'amazon', name: 'Amazon', description: '亚马逊电商平台' },
      { code: 'ebay', name: 'eBay', description: 'eBay 拍卖平台' },
      { code: 'aliexpress', name: 'AliExpress', description: '速卖通' },
      { code: 'taobao', name: 'Taobao', description: '淘宝网' },
      { code: 'tmall', name: 'Tmall', description: '天猫' },
      { code: 'jd', name: 'JD.com', description: '京东' },
      { code: 'walmart', name: 'Walmart', description: '沃尔玛' },
      { code: 'bestbuy', name: 'Best Buy', description: '百思买' },
      { code: 'generic', name: 'Generic', description: '通用网站' },
    ];
    
    return res.status(200).json({
      success: true,
      message: '获取支持的平台列表成功',
      data: {
        platforms,
        recommendedUseBrowser: ['taobao', 'tmall', 'jd'],
      },
    });
  } catch (error) {
    logger.error('获取平台列表错误:', error);
    return res.status(500).json({
      success: false,
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

module.exports = router;
