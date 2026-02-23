'use strict';

const db = require('../models');
const { kategori: Kategori } = db;

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

module.exports = {
  async getAll(req, res) {
    try {
      const rows = await Kategori.findAll({
        where: { id_cafe: req.user.id_cafe },
        order: [['id', 'ASC']]
      });

      return res.json({
        success: true,
        message: 'success',
        data: rows
      });
    } catch (err) {
      console.error('[KATEGORI][GET] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const row = await Kategori.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'kategori tidak ditemukan');

      return res.json({
        success: true,
        message: 'success',
        data: row
      });
    } catch (err) {
      console.error('[KATEGORI][GET_BY_ID] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async create(req, res) {
    try {
      const { name } = req.body;
      if (!isNonEmptyString(name)) return buildError(res, 400, 'name wajib diisi');

      const created = await Kategori.create({
        id_cafe: req.user.id_cafe,
        name: name.trim()
      });

      return res.status(201).json({
        success: true,
        message: 'kategori berhasil dibuat',
        data: created
      });
    } catch (err) {
      console.error('[KATEGORI][POST] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'kategori sudah ada');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const { name } = req.body;

      const row = await Kategori.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'kategori tidak ditemukan');

      if (name !== undefined) {
        if (!isNonEmptyString(name)) return buildError(res, 400, 'name wajib diisi');
        row.name = name.trim();
      }

      await row.save();

      return res.json({
        success: true,
        message: 'kategori berhasil diupdate',
        data: row
      });
    } catch (err) {
      console.error('[KATEGORI][PUT] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'kategori sudah ada');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;
      const row = await Kategori.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'kategori tidak ditemukan');

      await row.destroy();

      return res.json({
        success: true,
        message: 'kategori berhasil dihapus'
      });
    } catch (err) {
      console.error('[KATEGORI][DELETE] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  }
};
