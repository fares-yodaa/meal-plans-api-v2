const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const recipeRoutes = require('./routes/recipes');
const planRoutes = require('./routes/plans');
const themealdbRoutes = require('./routes/themealdb');

const app = express();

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

app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON in request body.' });
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
