const Node = require('./Node');
const Product = require('./Product');
const ApiKey = require('./ApiKey');
const SyncLog = require('./SyncLog');

// 模型关联
Node.hasMany(Product, {
  foreignKey: 'originNodeId',
  as: 'products',
});

Product.belongsTo(Node, {
  foreignKey: 'originNodeId',
  as: 'originNode',
});

module.exports = {
  Node,
  Product,
  ApiKey,
  SyncLog,
};
