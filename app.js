'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const app = express();

const db = require('./models');
const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menus');
const tableRoutes = require('./routes/tables');
const subKategoriRoutes = require('./routes/subKategoris');
const kategoriRoutes = require('./routes/kategoris');
const promoRoutes = require('./routes/promos');

app.use(express.json());

app.use((req, res, next) => {
  const start = Date.now();

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    res.locals.responseBody = body;
    return originalJson(body);
  };

  res.on('finish', () => {
    if (res.statusCode >= 400) {
      console.error('[HTTP] Request failed', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        duration_ms: Date.now() - start,
        message: res.locals.responseBody && res.locals.responseBody.message
      });
    }
  });
  next();
});
app.use(cors({
  origin: '*',
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
}));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API berjalan',
    cafe: [
     {
      nama: "Mahesa",
      pemilik : "ahesa"
     },
      {
      nama: "Raihan",
      pemilik : "Butut"
     }
    ]
  });
});

app.use('/auth', authRoutes);
app.use('/menus', menuRoutes);
app.use('/tables', tableRoutes);
app.use('/sub-kategoris', subKategoriRoutes);
app.use('/kategoris', kategoriRoutes);
app.use('/promos', promoRoutes);

app.use((err, req, res, next) => {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  if (err && err.message && (err.message === 'file harus gambar' || err.message === 'file tidak valid')) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  return next(err);
});

app.use((err, req, res, next) => {
  console.error('[HTTP] Unhandled error', {
    method: req.method,
    path: req.originalUrl,
    message: err && err.message,
    name: err && err.name
  });
  if (res.headersSent) return next(err);
  return res.status(500).json({
    success: false,
    message: 'server error'
  });
});

const port = process.env.PORT || 3000;

async function start() {
  try {
    await db.sequelize.authenticate();
    app.listen(port,'0.0.0.0', () => {
      console.log(`Server berjalan di http://0.0.0.0:${port}`);
    });
  } catch (err) {
    process.exit(1);
  }
}

start();
