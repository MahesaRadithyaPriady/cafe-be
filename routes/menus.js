'use strict';

const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth');
const uploadMenuPhoto = require('../middlewares/uploadMenuPhoto');
const menuController = require('../controllers/menuController');

router.get('/', auth, menuController.getAll);
router.get('/:id', auth, menuController.getById);
router.post('/', auth, uploadMenuPhoto.single('foto'), menuController.create);
router.put('/:id', auth, uploadMenuPhoto.single('foto'), menuController.update);
router.delete('/:id', auth, menuController.remove);

module.exports = router;
