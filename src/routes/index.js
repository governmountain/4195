const express = require('express');
const syncRoutes = require('./sync');
const translationRoutes = require('./translation');
const scraperRoutes = require('./scraper');
const productRoutes = require('./products');
const nodeRoutes = require('./nodes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Service is running normally',
    data: {
      timestamp: new Date().toISOString(),
      status: 'ok',
      version: '1.0.0',
    },
  });
});

router.use('/sync', syncRoutes);
router.use('/translation', translationRoutes);
router.use('/scraper', scraperRoutes);
router.use('/products', productRoutes);
router.use('/nodes', nodeRoutes);

module.exports = router;
