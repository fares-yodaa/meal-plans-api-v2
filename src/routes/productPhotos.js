const express = require('express');
const pool = require('../db');
const { checkIds } = require('../validation');

const router = express.Router();

// Product photos are public, because <img> tags cannot send a token. The version in the address changes with the
// photo, so browsers may keep it for a long time.
router.get('/:productId', checkIds('productId'), async (req, res) => {
  const photo = (await pool.query('SELECT content_type, data FROM product_photos WHERE product_id = $1', [Number(req.params.productId)])).rows[0];
  if (!photo) {
    return res.status(404).json({ message: 'This product has no photo.' });
  }
  res.set({
    'Content-Type': photo.content_type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin'
  });
  res.send(photo.data);
});

module.exports = router;
