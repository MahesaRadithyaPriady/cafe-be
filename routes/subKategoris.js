'use strict';

const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth');
const subKategoriController = require('../controllers/subKategoriController');

router.get('/', auth, subKategoriController.getAll);
router.get('/:id', auth, subKategoriController.getById);
router.post('/', auth, subKategoriController.create);
router.put('/:id', auth, subKategoriController.update);
router.delete('/:id', auth, subKategoriController.remove);

module.exports = router;
