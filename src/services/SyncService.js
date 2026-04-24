const { Op } = require('sequelize');
const { Product, Node, SyncLog } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');
const axios = require('axios');

class SyncService {
  constructor() {
    this.batchSize = config.sync.batchSize;
    this.maxRetries = config.sync.maxRetries;
    this.retryDelay = config.sync.retryDelay;
  }

  async getPendingProducts(since = null) {
    const whereClause = {
      syncStatus: {
        [Op.in]: ['pending', 'failed'],
      },
    };

    if (since) {
      whereClause.updatedAt = {
        [Op.gt]: since,
      };
    }

    return await Product.findAll({
      where: whereClause,
      order: [['updatedAt', 'ASC']],
      limit: this.batchSize,
    });
  }

  async createSyncPackage(products) {
    return {
      version: '1.0',
      timestamp: new Date().toISOString(),
      count: products.length,
      records: products.map(product => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        price: parseFloat(product.price),
        currency: product.currency,
        stock: product.stock,
        category: product.category,
        brand: product.brand,
        images: product.images,
        attributes: product.attributes,
        sourceUrl: product.sourceUrl,
        sourcePlatform: product.sourcePlatform,
        isActive: product.isActive,
        language: product.language,
        translations: product.translations,
        originNodeId: product.originNodeId,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      })),
      checksum: this.generateChecksum(products),
    };
  }

  generateChecksum(products) {
    const data = products
      .map(p => `${p.id}-${p.updatedAt}`)
      .sort()
      .join('|');
    return require('crypto')
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  async sendToNode(node, syncPackage) {
    let retries = 0;
    
    while (retries < this.maxRetries) {
      try {
        const response = await axios.post(
          `${node.url}/api/sync/receive`,
          syncPackage,
          {
            headers: {
              'x-api-key': node.apiKey,
              'Content-Type': 'application/json',
            },
            timeout: 30000,
          }
        );
        
        if (response.data.success) {
          logger.info(`Successfully sent ${syncPackage.count} records to node ${node.name}`);
          return { success: true, data: response.data };
        } else {
          throw new Error(response.data.message || 'Sync failed');
        }
      } catch (error) {
        retries++;
        logger.warn(`Failed to send to node ${node.name} (attempt ${retries}/${this.maxRetries}): ${error.message}`);
        
        if (retries >= this.maxRetries) {
          logger.error(`Failed to send to node ${node.name} after all retries`);
          return { success: false, error: error.message };
        }
        
        await this.delay(this.retryDelay * retries);
      }
    }
  }

  async receiveSyncPackage(syncPackage) {
    const transaction = await Product.sequelize.transaction();
    
    try {
      const { records, checksum } = syncPackage;
      
      const actualChecksum = this.generateChecksum(records.map(r => ({
        id: r.id,
        updatedAt: r.updatedAt,
      })));
      
      if (actualChecksum !== checksum) {
        throw new Error('Checksum mismatch, data may be corrupted');
      }

      let syncedCount = 0;
      let failedCount = 0;
      const failedRecords = [];

      for (const record of records) {
        try {
          await this.upsertProduct(record, transaction);
          syncedCount++;
        } catch (error) {
          failedCount++;
          failedRecords.push({
            id: record.id,
            sku: record.sku,
            error: error.message,
          });
          logger.error(`Failed to sync product ${record.sku}: ${error.message}`);
        }
      }

      await transaction.commit();
      
      logger.info(`Sync package received: succeeded ${syncedCount}, failed ${failedCount}`);
      
      return {
        success: true,
        synced: syncedCount,
        failed: failedCount,
        failedRecords: failedRecords.length > 0 ? failedRecords : undefined,
      };
    } catch (error) {
      await transaction.rollback();
      logger.error('Failed to receive sync package:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async upsertProduct(record, transaction) {
    const existingProduct = await Product.findOne({
      where: { id: record.id },
      transaction,
    });

    if (existingProduct) {
      if (new Date(record.updatedAt) <= existingProduct.updatedAt) {
        logger.debug(`Product ${record.sku} is already the latest version, skipping`);
        return;
      }
      
      await existingProduct.update(
        {
          name: record.name,
          description: record.description,
          price: record.price,
          currency: record.currency,
          stock: record.stock,
          category: record.category,
          brand: record.brand,
          images: record.images,
          attributes: record.attributes,
          sourceUrl: record.sourceUrl,
          sourcePlatform: record.sourcePlatform,
          isActive: record.isActive,
          language: record.language,
          translations: record.translations,
          originNodeId: record.originNodeId,
          syncStatus: 'synced',
          lastSyncedAt: new Date(),
        },
        { transaction }
      );
    } else {
      await Product.create(
        {
          id: record.id,
          sku: record.sku,
          name: record.name,
          description: record.description,
          price: record.price,
          currency: record.currency,
          stock: record.stock,
          category: record.category,
          brand: record.brand,
          images: record.images,
          attributes: record.attributes,
          sourceUrl: record.sourceUrl,
          sourcePlatform: record.sourcePlatform,
          isActive: record.isActive,
          language: record.language,
          translations: record.translations,
          originNodeId: record.originNodeId,
          syncStatus: 'synced',
          lastSyncedAt: new Date(),
        },
        { transaction }
      );
    }
  }

  async updateSyncStatus(productIds, status, errorMessage = null) {
    const updateData = {
      syncStatus: status,
      lastSyncedAt: new Date(),
    };

    if (errorMessage) {
      updateData.metadata = {
        lastError: errorMessage,
        lastErrorAt: new Date(),
      };
    }

    await Product.update(updateData, {
      where: {
        id: {
          [Op.in]: productIds,
        },
      },
    });
  }

  async createSyncLog(syncType, targetNodeId, status, metadata = {}) {
    return await SyncLog.create({
      syncType,
      targetNodeId,
      status,
      metadata,
      startTime: new Date(),
    });
  }

  async updateSyncLog(syncLogId, updates) {
    return await SyncLog.update(updates, {
      where: { id: syncLogId },
    });
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async executeSyncToNode(node) {
    logger.info(`Starting sync to node: ${node.name}`);
    
    const syncLog = await this.createSyncLog(
      'push',
      node.id,
      'running',
      { nodeName: node.name, nodeUrl: node.url }
    );

    try {
      const products = await this.getPendingProducts();
      
      if (products.length === 0) {
        logger.info('No products to sync');
        await this.updateSyncLog(syncLog.id, {
          status: 'completed',
          totalRecords: 0,
          syncedRecords: 0,
          endTime: new Date(),
          duration: 0,
        });
        return { success: true, message: 'No data to sync' };
      }

      const syncPackage = await this.createSyncPackage(products);
      const productIds = products.map(p => p.id);

      await this.updateSyncLog(syncLog.id, {
        totalRecords: products.length,
        batchSize: this.batchSize,
      });

      const startTime = Date.now();
      const result = await this.sendToNode(node, syncPackage);
      const duration = Date.now() - startTime;

      if (result.success) {
        await this.updateSyncStatus(productIds, 'synced');
        await this.updateSyncLog(syncLog.id, {
          status: 'completed',
          syncedRecords: products.length,
          endTime: new Date(),
          duration: Math.floor(duration / 1000),
        });
        
        logger.info(`Sync to node ${node.name} completed, took ${duration}ms`);
        return { success: true, synced: products.length };
      } else {
        await this.updateSyncStatus(productIds, 'failed', result.error);
        await this.updateSyncLog(syncLog.id, {
          status: 'failed',
          failedRecords: products.length,
          errorMessage: result.error,
          endTime: new Date(),
          duration: Math.floor(duration / 1000),
        });
        
        return { success: false, error: result.error };
      }
    } catch (error) {
      logger.error(`Sync to node ${node.name} failed:`, error);
      await this.updateSyncLog(syncLog.id, {
        status: 'failed',
        errorMessage: error.message,
        endTime: new Date(),
      });
      return { success: false, error: error.message };
    }
  }

  async syncToAllActiveNodes() {
    const activeNodes = await Node.findAll({
      where: { status: 'active' },
    });

    if (activeNodes.length === 0) {
      logger.info('No active nodes to sync');
      return { success: true, message: 'No active nodes' };
    }

    const results = [];
    for (const node of activeNodes) {
      const result = await this.executeSyncToNode(node);
      results.push({
        nodeId: node.id,
        nodeName: node.name,
        ...result,
      });
    }

    return {
      success: results.every(r => r.success),
      results,
    };
  }
}

module.exports = new SyncService();
