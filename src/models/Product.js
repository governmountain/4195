const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');

class Product extends Model {}

Product.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    sku: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.00,
    },
    currency: {
      type: DataTypes.STRING(3),
      defaultValue: 'USD',
    },
    stock: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    brand: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    images: {
      type: DataTypes.JSONB,
      defaultValue: [],
    },
    attributes: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    sourceUrl: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'source_url',
    },
    sourcePlatform: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'source_platform',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_active',
    },
    language: {
      type: DataTypes.STRING,
      defaultValue: 'en',
    },
    translations: {
      type: DataTypes.JSONB,
      defaultValue: {},
    },
    syncStatus: {
      type: DataTypes.ENUM('synced', 'pending', 'failed'),
      defaultValue: 'pending',
      field: 'sync_status',
    },
    lastSyncedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_synced_at',
    },
    originNodeId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'origin_node_id',
    },
  },
  {
    sequelize,
    modelName: 'Product',
    tableName: 'products',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['sku'],
        unique: true,
      },
      {
        fields: ['sync_status'],
      },
      {
        fields: ['updated_at'],
      },
    ],
  }
);

module.exports = Product;
