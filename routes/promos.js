'use strict';

const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth');
const promoController = require('../controllers/promoController');

router.get('/', auth, promoController.getAll);
router.get('/:id', auth, promoController.getById);
router.post('/', auth, promoController.create);
router.put('/:id', auth, promoController.update);
router.delete('/:id', auth, promoController.remove);

module.exports = router;
