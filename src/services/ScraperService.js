const config = require('../config');
const logger = require('../utils/logger');
const axios = require('axios');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer');
const { v4: uuidv4 } = require('uuid');

class ScraperService {
  constructor() {
    this.timeout = config.scraper.timeout;
    this.maxRetries = config.scraper.maxRetries;
    this.retryDelay = config.scraper.retryDelay;
    this.concurrency = config.scraper.concurrency;
  }

  async scrapeProduct(url, options = {}) {
    const { useBrowser = false, platform = null } = options;
    
    let retries = 0;
    let lastError = null;
    
    while (retries < this.maxRetries) {
      try {
        logger.info(`Starting to scrape product: ${url} (attempt ${retries + 1}/${this.maxRetries})`);
        
        let productData;
        
        if (useBrowser) {
          productData = await this.scrapeWithBrowser(url, platform);
        } else {
          productData = await this.scrapeWithCheerio(url, platform);
        }
        
        if (!productData || !productData.name) {
          throw new Error('Unable to extract product information');
        }
        
        productData.sourceUrl = url;
        productData.sourcePlatform = platform || this.detectPlatform(url);
        productData.sku = this.generateSKU(productData);
        
        logger.info(`Product scraping successful: ${productData.name}`);
        return {
          success: true,
          data: productData,
        };
      } catch (error) {
        retries++;
        lastError = error;
        logger.warn(`Scraping failed (attempt ${retries}/${this.maxRetries}): ${error.message}`);
        
        if (retries >= this.maxRetries) {
          logger.error(`Scraping finally failed: ${url}`);
          break;
        }
        
        await this.delay(this.retryDelay * retries);
      }
    }
    
    return {
      success: false,
      error: lastError ? lastError.message : 'Scraping failed',
      url,
    };
  }

  async scrapeWithCheerio(url, platform = null) {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      timeout: this.timeout,
    });

    const $ = cheerio.load(response.data);
    const detectedPlatform = platform || this.detectPlatform(url);
    
    return this.extractProductData($, url, detectedPlatform);
  }

  async scrapeWithBrowser(url, platform = null) {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      await page.setViewport({ width: 1920, height: 1080 });
      
      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: this.timeout,
      });
      
      await this.handleAntiBot(page);
      
      const content = await page.content();
      const $ = cheerio.load(content);
      const detectedPlatform = platform || this.detectPlatform(url);
      
      return this.extractProductData($, url, detectedPlatform);
    } finally {
      await browser.close();
    }
  }

  async handleAntiBot(page) {
    try {
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      
      await this.delay(1000);
      
      await page.evaluate(() => {
        window.scrollTo(0, 0);
      });
    } catch (error) {
      logger.debug('Anti-bot handling failed:', error.message);
    }
  }

  detectPlatform(url) {
    const urlLower = url.toLowerCase();
    
    if (urlLower.includes('amazon')) {
      return 'amazon';
    } else if (urlLower.includes('ebay')) {
      return 'ebay';
    } else if (urlLower.includes('aliexpress')) {
      return 'aliexpress';
    } else if (urlLower.includes('taobao') || urlLower.includes('tmall')) {
      return 'taobao';
    } else if (urlLower.includes('jd.com')) {
      return 'jd';
    } else if (urlLower.includes('walmart')) {
      return 'walmart';
    } else if (urlLower.includes('bestbuy')) {
      return 'bestbuy';
    }
    
    return 'generic';
  }

  extractProductData($, url, platform) {
    let productData = {
      name: null,
      description: null,
      price: null,
      currency: 'USD',
      stock: null,
      category: null,
      brand: null,
      images: [],
      attributes: {},
    };

    switch (platform) {
      case 'amazon':
        productData = this.extractAmazonData($, productData);
        break;
      case 'ebay':
        productData = this.extractEbayData($, productData);
        break;
      case 'taobao':
      case 'tmall':
        productData = this.extractTaobaoData($, productData);
        break;
      default:
        productData = this.extractGenericData($, productData);
    }

    return productData;
  }

  extractAmazonData($, productData) {
    productData.name = $('#productTitle').text().trim() || $('h1#title').text().trim();
    
    const priceWhole = $('.a-price-whole').first().text().trim();
    const priceFraction = $('.a-price-fraction').first().text().trim();
    if (priceWhole) {
      productData.price = parseFloat(priceWhole.replace(/[^0-9.]/g, '') + (priceFraction ? '.' + priceFraction : ''));
    }
    
    productData.description = $('#feature-bullets').text().trim() || $('#productDescription').text().trim();
    
    productData.brand = $('#bylineInfo').text().trim().replace(/^Brand: /i, '');
    
    $('#altImages img, .a-dynamic-image, #imgTagWrapperId img').each((i, el) => {
      const src = $(el).attr('src') || $(el).attr('data-old-hires');
      if (src && !src.includes('transparent.gif')) {
        productData.images.push(src);
      }
    });
    
    $('#detailBullets_feature_div li, #prodDetails tr').each((i, el) => {
      const key = $(el).find('th, .a-text-bold').text().trim();
      const value = $(el).find('td, .a-size-base').text().trim();
      if (key && value && key.length > 0 && value.length > 0) {
        productData.attributes[key] = value;
      }
    });
    
    productData.images = [...new Set(productData.images)].slice(0, 10);
    
    return productData;
  }

  extractEbayData($, productData) {
    productData.name = $('h1.x-item-title__mainTitle').text().trim() || $('#itemTitle').text().trim();
    
    const priceText = $('.x-price-primary .ux-textspans').text().trim() || $('#prcIsum').text().trim();
    if (priceText) {
      const priceMatch = priceText.match(/[\d,.]+/);
      if (priceMatch) {
        productData.price = parseFloat(priceMatch[0].replace(',', ''));
      }
      if (priceText.includes('US')) {
        productData.currency = 'USD';
      } else if (priceText.includes('CN') || priceText.includes('¥')) {
        productData.currency = 'CNY';
      }
    }
    
    productData.description = $('#desc_wrapper, #ds_div').text().trim();
    
    $('img.ux-image-carousel-item-image, #vi_main_img_fs img').each((i, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src');
      if (src) {
        productData.images.push(src);
      }
    });
    
    $('.ux-layout-section-evo__col').each((i, el) => {
      const label = $(el).find('.ux-labels-values__labels').text().trim();
      const value = $(el).find('.ux-labels-values__values').text().trim();
      if (label && value) {
        productData.attributes[label] = value;
      }
    });
    
    productData.images = [...new Set(productData.images)].slice(0, 10);
    
    return productData;
  }

  extractTaobaoData($, productData) {
    productData.name = $('.tb-main-title').text().trim() || $('#J_Title h3').text().trim();
    
    const priceText = $('.tb-rmb-num').text().trim() || $('.tm-price').text().trim();
    if (priceText) {
      productData.price = parseFloat(priceText);
      productData.currency = 'CNY';
    }
    
    productData.description = $('#J_AttrUL').text().trim() || $('.attributes-list').text().trim();
    
    $('#J_Thumbnails img, #J_ImgBooth').each((i, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src');
      if (src) {
        const fullSrc = src.replace('_50x50.jpg', '').replace('_60x60.jpg', '');
        productData.images.push(fullSrc);
      }
    });
    
    $('#J_AttrUL li, .attributes-list li').each((i, el) => {
      const text = $(el).text().trim();
      const parts = text.split(':');
      if (parts.length >= 2) {
        productData.attributes[parts[0].trim()] = parts.slice(1).join(':').trim();
      }
    });
    
    productData.images = [...new Set(productData.images)].slice(0, 10);
    productData.language = 'zh';
    
    return productData;
  }

  extractGenericData($, productData) {
    productData.name = $('h1').first().text().trim() || $('title').text().trim();
    
    const priceSelectors = [
      '.price', '.product-price', '.item-price', 
      '[class*="price"]', '[id*="price"]'
    ];
    
    for (const selector of priceSelectors) {
      const priceText = $(selector).first().text().trim();
      if (priceText) {
        const priceMatch = priceText.match(/[\d,.]+/);
        if (priceMatch && priceMatch[0].length > 0) {
          productData.price = parseFloat(priceMatch[0].replace(',', ''));
          if (priceText.includes('¥') || priceText.includes('CN')) {
            productData.currency = 'CNY';
          } else if (priceText.includes('$') || priceText.includes('USD')) {
            productData.currency = 'USD';
          }
          break;
        }
      }
    }
    
    productData.description = $('meta[name="description"]').attr('content') || 
                              $('.description').text().trim() ||
                              $('article').text().trim() ||
                              $('.content').text().trim();
    
    $('img').each((i, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src');
      if (src && (src.includes('product') || src.includes('item') || src.endsWith('.jpg') || src.endsWith('.png'))) {
        productData.images.push(src);
      }
    });
    
    productData.images = [...new Set(productData.images)].slice(0, 10);
    
    return productData;
  }

  generateSKU(productData) {
    const namePart = (productData.name || '').substring(0, 10).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const uuidPart = uuidv4().substring(0, 8).toUpperCase();
    
    return `${namePart}-${uuidPart}`;
  }

  async scrapeProducts(urls, options = {}) {
    const results = [];
    const maxConcurrent = this.concurrency;
    
    for (let i = 0; i < urls.length; i += maxConcurrent) {
      const batchUrls = urls.slice(i, i + maxConcurrent);
      const batchPromises = batchUrls.map(url => this.scrapeProduct(url, options));
      
      const batchResults = await Promise.allSettled(batchPromises);
      
      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            success: false,
            error: result.reason.message,
            url: batchUrls[index],
          });
        }
      });
      
      if (i + maxConcurrent < urls.length) {
        await this.delay(1000);
      }
    }
    
    const successCount = results.filter(r => r.success).length;
    const failedCount = results.filter(r => !r.success).length;
    
    return {
      success: successCount > 0,
      total: results.length,
      successCount,
      failedCount,
      results,
    };
  }

  async scrapeAndSave(url, options = {}) {
    const result = await this.scrapeProduct(url, options);
    
    if (!result.success) {
      return result;
    }
    
    try {
      const { Product } = require('../models');
      
      const existingProduct = await Product.findOne({
        where: { sourceUrl: url },
      });
      
      if (existingProduct) {
        await existingProduct.update({
          ...result.data,
          syncStatus: 'pending',
        });
        
        logger.info(`Updated existing product: ${existingProduct.sku}`);
        
        return {
          success: true,
          action: 'updated',
          data: {
            id: existingProduct.id,
            sku: existingProduct.sku,
            ...result.data,
          },
        };
      } else {
        const newProduct = await Product.create({
          ...result.data,
          syncStatus: 'pending',
        });
        
        logger.info(`Created new product: ${newProduct.sku}`);
        
        return {
          success: true,
          action: 'created',
          data: {
            id: newProduct.id,
            sku: newProduct.sku,
            ...result.data,
          },
        };
      }
    } catch (error) {
      logger.error('Failed to save product:', error);
      return {
        success: false,
        error: error.message,
        ...result,
      };
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = new ScraperService();
