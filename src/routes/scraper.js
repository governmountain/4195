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
        error: 'Missing required parameters',
        message: 'Please provide product URL',
      });
    }

    logger.info(`Starting to scrape product: ${url}`);
    
    const result = await ScraperService.scrapeProduct(url, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: 'Product scraping successful',
        data: result.data,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Product scraping failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error scraping product:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Missing required parameters',
        message: 'Please provide product URL array',
      });
    }

    logger.info(`Starting batch scraping ${urls.length} products`);
    
    const result = await ScraperService.scrapeProducts(urls, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    return res.status(200).json({
      success: result.success,
      message: result.success ? 'Batch scraping completed' : 'Some scraping failed',
      data: result,
    });
  } catch (error) {
    logger.error('Error batch scraping products:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Missing required parameters',
        message: 'Please provide product URL',
      });
    }

    logger.info(`Starting to scrape and save product: ${url}`);
    
    const result = await ScraperService.scrapeAndSave(url, {
      useBrowser: useBrowser === true,
      platform,
    });
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Product ${result.action === 'updated' ? 'updated' : 'saved'} successfully`,
        data: result.data,
      });
    } else {
      return res.status(500).json({
        success: false,
        error: 'Product scraping or saving failed',
        message: result.error,
      });
    }
  } catch (error) {
    logger.error('Error scraping and saving product:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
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
        error: 'Missing required parameters',
        message: 'Please provide product URL array',
      });
    }

    logger.info(`Starting batch scraping and saving ${urls.length} products`);
    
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
      message: successCount > 0 ? 'Batch scraping and saving completed' : 'All failed',
      data: {
        total: results.length,
        successCount,
        failedCount,
        results,
      },
    });
  } catch (error) {
    logger.error('Error batch scraping and saving products:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

router.get('/platforms', apiKeyAuth, checkPermission('read'), async (req, res) => {
  try {
    const platforms = [
      { code: 'amazon', name: 'Amazon', description: 'Amazon e-commerce platform' },
      { code: 'ebay', name: 'eBay', description: 'eBay auction platform' },
      { code: 'aliexpress', name: 'AliExpress', description: 'AliExpress marketplace' },
      { code: 'taobao', name: 'Taobao', description: 'Taobao marketplace' },
      { code: 'tmall', name: 'Tmall', description: 'Tmall marketplace' },
      { code: 'jd', name: 'JD.com', description: 'JD.com marketplace' },
      { code: 'walmart', name: 'Walmart', description: 'Walmart marketplace' },
      { code: 'bestbuy', name: 'Best Buy', description: 'Best Buy marketplace' },
      { code: 'generic', name: 'Generic', description: 'Generic website' },
    ];
    
    return res.status(200).json({
      success: true,
      message: 'Successfully retrieved supported platforms',
      data: {
        platforms,
        recommendedUseBrowser: ['taobao', 'tmall', 'jd'],
      },
    });
  } catch (error) {
    logger.error('Error getting platform list:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message,
    });
  }
});

module.exports = router;
