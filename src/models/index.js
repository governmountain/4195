const Node = require('./Node');
const Product = require('./Product');
const ApiKey = require('./ApiKey');
const SyncLog = require('./SyncLog');

// Model associations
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
