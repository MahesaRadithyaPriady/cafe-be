'use strict';

const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth');
const kategoriController = require('../controllers/kategoriController');

router.get('/', auth, kategoriController.getAll);
router.get('/:id', auth, kategoriController.getById);
router.post('/', auth, kategoriController.create);
router.put('/:id', auth, kategoriController.update);
router.delete('/:id', auth, kategoriController.remove);

module.exports = router;
