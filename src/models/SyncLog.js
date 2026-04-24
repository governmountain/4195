const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');

class SyncLog extends Model {}

SyncLog.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    syncType: {
      type: DataTypes.ENUM('push', 'pull', 'bidirectional'),
      allowNull: false,
      field: 'sync_type',
    },
    targetNodeId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'target_node_id',
    },
    sourceNodeId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'source_node_id',
    },
    status: {
      type: DataTypes.ENUM('pending', 'running', 'completed', 'failed', 'cancelled'),
      defaultValue: 'pending',
    },
    batchSize: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
      field: 'batch_size',
    },
    totalRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'total_records',
    },
    syncedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'synced_records',
    },
    failedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'failed_records',
    },
    entityType: {
      type: DataTypes.STRING,
      defaultValue: 'product',
      field: 'entity_type',
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'start_time',
    },
    endTime: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'end_time',
    },
    duration: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    metadata: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
  },
  {
    sequelize,
    modelName: 'SyncLog',
    tableName: 'sync_logs',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['status'],
      },
      {
        fields: ['target_node_id'],
      },
      {
        fields: ['created_at'],
      },
    ],
  }
);

module.exports = SyncLog;
