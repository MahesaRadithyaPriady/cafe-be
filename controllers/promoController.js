'use strict';

const db = require('../models');
const { promo: Promo, promoMenu: PromoMenu, menu: Menu, kategori: Kategori } = db;

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function toDateOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function parseIdMenus({ id_menus }) {
  if (id_menus === undefined || id_menus === null || id_menus === '') {
    throw new Error('id_menus wajib diisi');
  }
  const arr = Array.isArray(id_menus)
    ? id_menus
    : (typeof id_menus === 'string' ? JSON.parse(id_menus) : null);
  if (!Array.isArray(arr)) throw new Error('id_menus harus berupa array atau JSON array');
  if (arr.length === 0) throw new Error('id_menus tidak boleh kosong');
  return arr;
}

async function expirePastPromos({ idCafe }) {
  const now = new Date();
  await Promo.update(
    { status: 'expired' },
    {
      where: {
        id_cafe: idCafe,
        status: 'aktif',
        berlaku_sampai: { [db.Sequelize.Op.lt]: now }
      }
    }
  );
}

module.exports = {
  async getAll(req, res) {
    try {
      await expirePastPromos({ idCafe: req.user.id_cafe });

      const { id_menu } = req.query;
      const where = { id_cafe: req.user.id_cafe };

      const include = [{
        model: Menu,
        as: 'menus',
        attributes: ['id', 'nama_menu', 'harga', 'id_kategori'],
        through: { attributes: [] },
        include: [{ model: Kategori, attributes: ['id', 'name'] }]
      }];

      if (id_menu !== undefined && id_menu !== null && id_menu !== '') {
        const numericMenuId = Number(id_menu);
        if (Number.isNaN(numericMenuId) || numericMenuId <= 0) return buildError(res, 400, 'id_menu tidak valid');
        include[0].where = { id: numericMenuId };
      }

      const rows = await Promo.findAll({
        where,
        include,
        order: [['id', 'ASC']]
      });

      return res.json({
        success: true,
        message: 'success',
        data: rows
      });
    } catch (err) {
      console.error('[PROMO][GET] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getById(req, res) {
    try {
      await expirePastPromos({ idCafe: req.user.id_cafe });

      const { id } = req.params;
      const row = await Promo.findOne({
        where: { id, id_cafe: req.user.id_cafe },
        include: [{
          model: Menu,
          as: 'menus',
          attributes: ['id', 'nama_menu', 'harga', 'id_kategori'],
          through: { attributes: [] },
          include: [{ model: Kategori, attributes: ['id', 'name'] }]
        }]
      });
      if (!row) return buildError(res, 404, 'promo tidak ditemukan');

      return res.json({
        success: true,
        message: 'success',
        data: row
      });
    } catch (err) {
      console.error('[PROMO][GET_BY_ID] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async create(req, res) {
    try {
      await expirePastPromos({ idCafe: req.user.id_cafe });

      console.log('[PROMO][POST] Payload:', req.body);

      const { id_menus, kode_promo, status, berlaku_sampai, diskon_persen } = req.body;

      let parsedIdMenus;
      try {
        parsedIdMenus = parseIdMenus({ id_menus });
      } catch (e) {
        return buildError(res, 400, e.message);
      }

      const numericMenuIds = parsedIdMenus.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0);
      if (numericMenuIds.length !== parsedIdMenus.length) return buildError(res, 400, 'id_menus tidak valid');

      if (!isNonEmptyString(kode_promo)) return buildError(res, 400, 'kode_promo wajib diisi');

      const allowedStatus = new Set(['aktif', 'nonaktif', 'expired']);
      const normalizedStatus = isNonEmptyString(status) ? status.trim().toLowerCase() : 'nonaktif';
      if (!allowedStatus.has(normalizedStatus)) return buildError(res, 400, 'status tidak valid');

      const sampai = toDateOrNull(berlaku_sampai);
      if (!sampai) return buildError(res, 400, 'berlaku_sampai tidak valid');

      const numericDiskon = Number(diskon_persen);
      if (Number.isNaN(numericDiskon) || numericDiskon < 0 || numericDiskon > 100) {
        return buildError(res, 400, 'diskon_persen harus berupa angka 0-100');
      }

      const menuRows = await Menu.findAll({
        where: { id: { [db.Sequelize.Op.in]: numericMenuIds }, id_cafe: req.user.id_cafe },
        attributes: ['id']
      });
      if (!menuRows || menuRows.length !== numericMenuIds.length) return buildError(res, 404, 'menu tidak ditemukan');

      let finalStatus = normalizedStatus;
      if (finalStatus === 'aktif' && sampai < new Date()) finalStatus = 'expired';

      const created = await db.sequelize.transaction(async (transaction) => {
        const promo = await Promo.create({
          id_cafe: req.user.id_cafe,
          kode_promo: kode_promo.trim().toUpperCase(),
          status: finalStatus,
          berlaku_sampai: sampai,
          diskon_persen: Math.trunc(numericDiskon)
        }, { transaction });

        const rowsToCreate = numericMenuIds.map((menuId) => ({
          promo_id: promo.id,
          menu_id: menuId,
          createdAt: new Date(),
          updatedAt: new Date()
        }));

        await PromoMenu.bulkCreate(rowsToCreate, { transaction, ignoreDuplicates: true });

        return promo;
      });

      const createdWithMenus = await Promo.findOne({
        where: { id: created.id, id_cafe: req.user.id_cafe },
        include: [{
          model: Menu,
          as: 'menus',
          attributes: ['id', 'nama_menu', 'harga', 'id_kategori'],
          through: { attributes: [] },
          include: [{ model: Kategori, attributes: ['id', 'name'] }]
        }]
      });

      return res.status(201).json({
        success: true,
        message: 'promo berhasil dibuat',
        data: createdWithMenus || created
      });
    } catch (err) {
      console.error('[PROMO][POST] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'kode_promo sudah digunakan');
      }
      if (err && err.message && String(err.message).includes('JSON')) {
        return buildError(res, 400, err.message);
      }
      return buildError(res, 500, 'server error');
    }
  },

  async update(req, res) {
    try {
      await expirePastPromos({ idCafe: req.user.id_cafe });

      console.log('[PROMO][PUT] Payload:', req.body);

      const { id } = req.params;
      const { kode_promo, status, berlaku_sampai, diskon_persen, id_menus } = req.body;

      const row = await Promo.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'promo tidak ditemukan');

      let numericMenuIds = null;
      if (id_menus !== undefined) {
        let parsedIdMenus;
        try {
          parsedIdMenus = parseIdMenus({ id_menus });
        } catch (e) {
          return buildError(res, 400, e.message);
        }

        numericMenuIds = parsedIdMenus.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0);
        if (numericMenuIds.length !== parsedIdMenus.length) return buildError(res, 400, 'id_menus tidak valid');

        const menuRows = await Menu.findAll({
          where: { id: { [db.Sequelize.Op.in]: numericMenuIds }, id_cafe: req.user.id_cafe },
          attributes: ['id']
        });
        if (!menuRows || menuRows.length !== numericMenuIds.length) return buildError(res, 404, 'menu tidak ditemukan');
      }

      if (kode_promo !== undefined) {
        if (!isNonEmptyString(kode_promo)) return buildError(res, 400, 'kode_promo wajib diisi');
        row.kode_promo = kode_promo.trim().toUpperCase();
      }

      if (status !== undefined) {
        const allowedStatus = new Set(['aktif', 'nonaktif', 'expired']);
        const normalizedStatus = isNonEmptyString(status) ? status.trim().toLowerCase() : '';
        if (!allowedStatus.has(normalizedStatus)) return buildError(res, 400, 'status tidak valid');
        row.status = normalizedStatus;
      }

      if (berlaku_sampai !== undefined) {
        const sampai = toDateOrNull(berlaku_sampai);
        if (!sampai) return buildError(res, 400, 'berlaku_sampai tidak valid');
        row.berlaku_sampai = sampai;
      }

      if (diskon_persen !== undefined) {
        const numericDiskon = Number(diskon_persen);
        if (Number.isNaN(numericDiskon) || numericDiskon < 0 || numericDiskon > 100) {
          return buildError(res, 400, 'diskon_persen harus berupa angka 0-100');
        }
        row.diskon_persen = Math.trunc(numericDiskon);
      }

      if (row.status === 'aktif' && row.berlaku_sampai < new Date()) {
        row.status = 'expired';
      }

      await db.sequelize.transaction(async (transaction) => {
        await row.save({ transaction });

        if (numericMenuIds) {
          await PromoMenu.destroy({
            where: { promo_id: row.id },
            transaction
          });
          const rowsToCreate = numericMenuIds.map((menuId) => ({
            promo_id: row.id,
            menu_id: menuId,
            createdAt: new Date(),
            updatedAt: new Date()
          }));
          await PromoMenu.bulkCreate(rowsToCreate, { transaction, ignoreDuplicates: true });
        }
      });

      const finalRow = await Promo.findOne({
        where: { id: row.id, id_cafe: req.user.id_cafe },
        include: [{
          model: Menu,
          as: 'menus',
          attributes: ['id', 'nama_menu', 'harga', 'id_kategori'],
          through: { attributes: [] },
          include: [{ model: Kategori, attributes: ['id', 'name'] }]
        }]
      });

      return res.json({
        success: true,
        message: 'promo berhasil diupdate',
        data: finalRow || row
      });
    } catch (err) {
      console.error('[PROMO][PUT] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'kode_promo sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;
      const row = await Promo.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'promo tidak ditemukan');

      await row.destroy();

      return res.json({
        success: true,
        message: 'promo berhasil dihapus'
      });
    } catch (err) {
      console.error('[PROMO][DELETE] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  }
};
