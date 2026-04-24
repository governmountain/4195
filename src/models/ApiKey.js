const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/database');

class ApiKey extends Model {}

ApiKey.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    key: {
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
    permissions: {
      type: DataTypes.JSONB,
      defaultValue: {
        read: true,
        write: true,
        sync: true,
      },
    },
    rateLimit: {
      type: DataTypes.INTEGER,
      defaultValue: 1000,
      field: 'rate_limit',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_active',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'expires_at',
    },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_used_at',
    },
    usageCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'usage_count',
    },
  },
  {
    sequelize,
    modelName: 'ApiKey',
    tableName: 'api_keys',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['key'],
        unique: true,
      },
      {
        fields: ['is_active'],
      },
    ],
  }
);

module.exports = ApiKey;
