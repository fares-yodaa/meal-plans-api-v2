const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const recipeRoutes = require('./routes/recipes');
const planRoutes = require('./routes/plans');
const themealdbRoutes = require('./routes/themealdb');
const ingredientRoutes = require('./routes/ingredients');
const supermarketRoutes = require('./routes/supermarkets');
const myStoreRoutes = require('./routes/myStore');
const kitchenRoutes = require('./routes/kitchen');
const preferenceRoutes = require('./routes/preferences');
const spendingRoutes = require('./routes/spending');
const aiRoutes = require('./routes/ai');
const adminRoutes = require('./routes/admin');
const sharedRoutes = require('./routes/shared');
const productPhotoRoutes = require('./routes/productPhotos');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((item) => item.trim()).filter(Boolean)
  : null;

app.use(cors({
  origin: allowedOrigins || true
}));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/recipes', recipeRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/themealdb', themealdbRoutes);
app.use('/api/ingredients', ingredientRoutes);
app.use('/api/supermarkets', supermarketRoutes);
app.use('/api/my-store', myStoreRoutes);
app.use('/api/kitchen', kitchenRoutes);
app.use('/api/preferences', preferenceRoutes);
app.use('/api/spending', spendingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/shared', sharedRoutes);
app.use('/api/product-photos', productPhotoRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'This address does not exist.' });
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON in request body.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'This file is too large.' });
  }
  if (error.status && error.details) {
    return res.status(error.status).json({ message: error.message, ...error.details });
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
