'use strict';

const db = require('../models');
const { subKategori: SubKategori, menu: Menu, kategori: Kategori } = db;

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
      const { id_menu } = req.query;
      const where = { id_cafe: req.user.id_cafe };

      if (id_menu !== undefined && id_menu !== null && id_menu !== '') {
        const numericMenuId = Number(id_menu);
        if (Number.isNaN(numericMenuId) || numericMenuId <= 0) return buildError(res, 400, 'id_menu tidak valid');
        where.id_menu = numericMenuId;
      }

      const rows = await SubKategori.findAll({
        where,
        include: [{ model: Kategori, attributes: ['id', 'name'] }],
        order: [['id', 'ASC']]
      });

      return res.json({
        success: true,
        message: 'success',
        data: rows
      });
    } catch (err) {
      console.error('[SUB_KATEGORI][GET] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;
      const row = await SubKategori.findOne({
        where: { id, id_cafe: req.user.id_cafe },
        include: [{ model: Kategori, attributes: ['id', 'name'] }]
      });
      if (!row) return buildError(res, 404, 'sub kategori tidak ditemukan');

      return res.json({
        success: true,
        message: 'success',
        data: row
      });
    } catch (err) {
      console.error('[SUB_KATEGORI][GET_BY_ID] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async create(req, res) {
    try {
      const { id_menu, nama_menu, harga, foto, deskripsi } = req.body;

      const numericMenuId = Number(id_menu);
      if (Number.isNaN(numericMenuId) || numericMenuId <= 0) return buildError(res, 400, 'id_menu tidak valid');
      if (!isNonEmptyString(nama_menu)) return buildError(res, 400, 'nama_menu wajib diisi');
      if (harga === undefined || harga === null || harga === '') return buildError(res, 400, 'harga wajib diisi');

      const numericHarga = Number(harga);
      if (Number.isNaN(numericHarga) || numericHarga < 0) return buildError(res, 400, 'harga harus berupa angka >= 0');

      const parentMenu = await Menu.findOne({
        where: { id: numericMenuId, id_cafe: req.user.id_cafe }
      });
      if (!parentMenu) return buildError(res, 404, 'menu tidak ditemukan');

      const created = await SubKategori.create({
        id_cafe: req.user.id_cafe,
        id_menu: parentMenu.id,
        id_kategori: parentMenu.id_kategori,
        nama_menu: nama_menu.trim(),
        harga: numericHarga,
        foto: isNonEmptyString(foto) ? foto.trim() : null,
        deskripsi: isNonEmptyString(deskripsi) ? deskripsi.trim() : null
      });

      return res.status(201).json({
        success: true,
        message: 'sub kategori berhasil dibuat',
        data: created
      });
    } catch (err) {
      console.error('[SUB_KATEGORI][POST] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'nama_menu sub kategori sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const { nama_menu, harga, foto, deskripsi } = req.body;

      const row = await SubKategori.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'sub kategori tidak ditemukan');

      const patch = {};
      if (nama_menu !== undefined) {
        if (!isNonEmptyString(nama_menu)) return buildError(res, 400, 'nama_menu wajib diisi');
        patch.nama_menu = nama_menu.trim();
      }
      if (harga !== undefined) {
        if (harga === null || harga === '') return buildError(res, 400, 'harga wajib diisi');
        const numericHarga = Number(harga);
        if (Number.isNaN(numericHarga) || numericHarga < 0) return buildError(res, 400, 'harga harus berupa angka >= 0');
        patch.harga = numericHarga;
      }
      if (foto !== undefined) patch.foto = isNonEmptyString(foto) ? foto.trim() : null;
      if (deskripsi !== undefined) patch.deskripsi = isNonEmptyString(deskripsi) ? deskripsi.trim() : null;

      await row.update(patch);

      return res.json({
        success: true,
        message: 'sub kategori berhasil diupdate',
        data: row
      });
    } catch (err) {
      console.error('[SUB_KATEGORI][PUT] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'nama_menu sub kategori sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;
      const row = await SubKategori.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'sub kategori tidak ditemukan');

      await row.destroy();
      return res.json({
        success: true,
        message: 'sub kategori berhasil dihapus'
      });
    } catch (err) {
      console.error('[SUB_KATEGORI][DELETE] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  }
};
