require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');
const connectDatabase = require('./config/db');

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured before starting the API');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api', require('./routes/domainRoutes'));
app.use((req, res) => res.status(404).json({ message: 'API route not found' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'File must be 20 MB or smaller' : error.message });
  }
  if (error.code === 11000) {
    const message = error.keyPattern?.email
      ? 'An account with this email already exists'
      : 'A record with those details already exists';
    return res.status(409).json({ message });
  }
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
  if (error.status && error.status < 500) return res.status(error.status).json({ message: error.message });
  console.error(error);
  return res.status(500).json({
    message: process.env.NODE_ENV === 'production' ? 'Server error' : error.message || 'Server error'
  });
});

const start = async () => {
  await connectDatabase();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API ready on port ${port}`));
};

start().catch((error) => {
  console.error('Unable to start API:', error.message);
  process.exitCode = 1;
});

module.exports = app;
