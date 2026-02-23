'use strict';

const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth');
const tableController = require('../controllers/tableController');

router.get('/', auth, tableController.getAll);
router.get('/stats', auth, tableController.getStats);
router.get('/:id', auth, tableController.getById);
router.post('/', auth, tableController.create);
router.post('/:id/qr', auth, tableController.generateQr);
router.put('/:id', auth, tableController.update);
router.delete('/:id', auth, tableController.remove);

module.exports = router;
