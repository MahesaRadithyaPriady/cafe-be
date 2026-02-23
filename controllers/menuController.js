'use strict';

const fs = require('fs');
const path = require('path');

const db = require('../models');
const { menu: Menu, kategori: Kategori, subKategori: SubKategori, promo: Promo } = db;

const APP_URL = process.env.APP_URL || 'http://192.168.1.13:3000';

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isDataImageUri(value) {
  if (!isNonEmptyString(value)) return false;
  return value.trim().startsWith('data:image/');
}

function saveDataImageUriToUploadsMenus(dataUri) {
  const v = dataUri.trim();
  const match = v.match(/^data:(image\/(png|jpe?g|webp));base64,(.+)$/i);
  if (!match) throw new Error('format foto base64 tidak valid');

  const mime = match[1].toLowerCase();
  const base64 = match[3];

  const buffer = Buffer.from(base64, 'base64');
  if (!buffer || buffer.length === 0) throw new Error('foto base64 kosong');
  if (buffer.length > 2 * 1024 * 1024) throw new Error('foto terlalu besar (maks 2MB)');

  let ext = '.jpg';
  if (mime === 'image/png') ext = '.png';
  if (mime === 'image/webp') ext = '.webp';

  const uploadDir = path.join(__dirname, '..', 'uploads', 'menus');
  fs.mkdirSync(uploadDir, { recursive: true });

  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
  const filePath = path.join(uploadDir, filename);
  fs.writeFileSync(filePath, buffer);

  return `${APP_URL}/uploads/menus/${filename}`;
}

function toPublicUrl(value) {
  if (!isNonEmptyString(value)) return null;
  const v = value.trim();
  if (v.startsWith('http://') || v.startsWith('https://')) return v;
  if (v.startsWith('/')) return `${APP_URL}${v}`;
  return `${APP_URL}/${v}`;
}

function isAllowedFotoUrl(value) {
  if (!isNonEmptyString(value)) return true;
  const v = value.trim();
  if (isDataImageUri(v)) return true;
  if (v.startsWith('/uploads/')) return true;
  if (v.startsWith('http://') || v.startsWith('https://')) return true;
  return false;
}

function normalizeKodeMenu(value) {
  if (!isNonEmptyString(value)) return null;
  const v = value.trim().toUpperCase();
  if (v.length < 1) return null;
  if (v.length > 50) throw new Error('kode_menu terlalu panjang (maks 50)');
  if (!/^[A-Z0-9_-]+$/.test(v)) throw new Error('kode_menu hanya boleh huruf/angka/_/-');
  return v;
}

async function ensureKodeMenuUniqueOrThrow({ idCafe, kodeMenu, excludeId, transaction }) {
  if (!kodeMenu) return;
  const where = { id_cafe: idCafe, kode_menu: kodeMenu };
  if (excludeId !== undefined && excludeId !== null) where.id = { [db.Sequelize.Op.ne]: excludeId };

  const exists = await Menu.findOne({ where, transaction });
  if (exists) throw new Error('kode_menu sudah digunakan');
}

async function generateUniqueKodeMenu({ idCafe, transaction }) {
  for (let i = 0; i < 10; i++) {
    const kode = `MNU-${String(Date.now()).slice(-8)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const exists = await Menu.findOne({ where: { id_cafe: idCafe, kode_menu: kode }, transaction });
    if (!exists) return kode;
  }
  throw new Error('gagal membuat kode_menu unik');
}

function mapDbError(err) {
  const msg = err && err.message ? String(err.message) : '';
  if (msg.includes('value too long for type character varying')) {
    return { status: 400, message: 'data terlalu panjang (contoh: foto harus URL/path, bukan data mentah)' };
  }
  if (err && err.name === 'SequelizeUniqueConstraintError') {
    return { status: 400, message: 'kode_menu sudah digunakan' };
  }
  return null;
}

module.exports = {
  async getAll(req, res) {
    try {
      const now = new Date();
      const rows = await Menu.findAll({
        where: { id_cafe: req.user.id_cafe },
        include: [{ model: Kategori, attributes: ['id', 'name'] }],
        order: [['id', 'ASC']]
      });

      // Filterisasi Ketika Parent Id Ada Jangan Kembalikan
      const filteredRows = rows.filter((row) => row.parent_id === null);

      const menuIds = filteredRows.map((row) => row.id);
      const promoRows = menuIds.length
        ? await Promo.findAll({
          where: {
            id_cafe: req.user.id_cafe,
            status: 'aktif',
            berlaku_sampai: { [db.Sequelize.Op.gte]: now }
          },
          include: [{
            model: Menu,
            as: 'menus',
            attributes: ['id'],
            through: { attributes: [] },
            where: { id: { [db.Sequelize.Op.in]: menuIds } }
          }],
          order: [['id', 'DESC']]
        })
        : [];

      const promoByMenuId = new Map();
      for (const p of promoRows) {
        const menus = p && p.menus ? p.menus : [];
        for (const m of menus) {
          if (!m || !m.id) continue;
          if (!promoByMenuId.has(m.id)) promoByMenuId.set(m.id, p);
        }
      }

      const enrichedRows = filteredRows.map((row) => {
        const promo = promoByMenuId.get(row.id) || null;
        const hargaAwal = Number(row.harga);
        const diskon = promo ? Number(promo.diskon_persen) : 0;
        const hargaDiskon = promo
          ? Math.max(0, Math.round((hargaAwal - (hargaAwal * diskon / 100)) * 100) / 100)
          : hargaAwal;
        return {
          ...row.dataValues,
          promo,
          harga_awal: hargaAwal,
          harga_diskon: hargaDiskon
        };
      });

      return res.json({
        success: true,
        message: 'success',
        data: enrichedRows
      });
    } catch (err) {
      console.error('[MENU][GET] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;

      const now = new Date();

      const row = await Menu.findOne({
        where: { id, id_cafe: req.user.id_cafe },
        include: [{ model: Kategori, attributes: ['id', 'name'] }]
      });
      if (!row) return buildError(res, 404, 'menu tidak ditemukan');

      const promo = await Promo.findOne({
        where: {
          id_cafe: req.user.id_cafe,
          status: 'aktif',
          berlaku_sampai: { [db.Sequelize.Op.gte]: now }
        },
        include: [{
          model: Menu,
          as: 'menus',
          attributes: ['id'],
          through: { attributes: [] },
          where: { id: row.id }
        }],
        order: [['id', 'DESC']]
      });

      const subMenus = await SubKategori.findAll({
        where: { id_menu: row.id, id_cafe: req.user.id_cafe },
        include: [{ model: Kategori, attributes: ['id', 'name'] }],
        order: [['id', 'ASC']]
      });

      const hargaAwal = Number(row.harga);
      const diskon = promo ? Number(promo.diskon_persen) : 0;
      const hargaDiskon = promo
        ? Math.max(0, Math.round((hargaAwal - (hargaAwal * diskon / 100)) * 100) / 100)
        : hargaAwal;

      const finalData = {
        ...row.dataValues,
        promo: promo || null,
        harga_awal: hargaAwal,
        harga_diskon: hargaDiskon,
        sub_kategori: subMenus
      };

      return res.json({
        success: true,
        message: 'success',
        data: finalData
      });
    } catch (err) {
      console.error('[MENU][GET_BY_ID] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async create(req, res) {
    try {
      const { parent_id, kode_menu, nama_menu, foto, id_kategori, harga, deskripsi, sub_kategori } = req.body;

      if (!isNonEmptyString(nama_menu)) return buildError(res, 400, 'nama_menu wajib diisi');
      if (id_kategori === undefined || id_kategori === null || id_kategori === '') return buildError(res, 400, 'id_kategori wajib diisi');
      if (harga === undefined || harga === null || harga === '') return buildError(res, 400, 'harga wajib diisi');

      const numericHarga = Number(harga);
      if (Number.isNaN(numericHarga) || numericHarga < 0) return buildError(res, 400, 'harga harus berupa angka >= 0');

      if (!isAllowedFotoUrl(foto)) return buildError(res, 400, 'foto harus berupa URL http(s), base64 image, atau path /uploads/...');

      const numericKategoriId = Number(id_kategori);
      if (Number.isNaN(numericKategoriId) || numericKategoriId <= 0) return buildError(res, 400, 'id_kategori tidak valid');

      let normalizedKodeMenu = null;
      try {
        normalizedKodeMenu = normalizeKodeMenu(kode_menu);
      } catch (e) {
        return buildError(res, 400, e.message);
      }

      let parsedSubKategori = null;
      if (sub_kategori !== undefined && sub_kategori !== null && sub_kategori !== '') {
        if (Array.isArray(sub_kategori)) {
          parsedSubKategori = sub_kategori;
        } else if (typeof sub_kategori === 'string') {
          try {
            parsedSubKategori = JSON.parse(sub_kategori);
          } catch (e) {
            return buildError(res, 400, 'sub_kategori harus berupa array atau JSON array');
          }
        } else {
          return buildError(res, 400, 'sub_kategori harus berupa array atau JSON array');
        }

        if (!Array.isArray(parsedSubKategori)) return buildError(res, 400, 'sub_kategori harus berupa array');
        if (parsedSubKategori.length === 0) parsedSubKategori = null;
      }

      let fotoPath = null;
      if (req.file) {
        fotoPath = `${APP_URL}/uploads/menus/${req.file.filename}`;
      } else if (isDataImageUri(foto)) {
        fotoPath = saveDataImageUriToUploadsMenus(foto);
      } else if (isNonEmptyString(foto)) {
        if (foto.trim().length > 255) return buildError(res, 400, 'foto terlalu panjang');
        fotoPath = toPublicUrl(foto);
      }

      const result = await db.sequelize.transaction(async (transaction) => {
        const kategoriRow = await Kategori.findOne({
          where: { id: numericKategoriId, id_cafe: req.user.id_cafe },
          transaction
        });
        if (!kategoriRow) throw new Error('kategori tidak ditemukan');

        if (normalizedKodeMenu) {
          await ensureKodeMenuUniqueOrThrow({
            idCafe: req.user.id_cafe,
            kodeMenu: normalizedKodeMenu,
            transaction
          });
        } else {
          normalizedKodeMenu = await generateUniqueKodeMenu({ idCafe: req.user.id_cafe, transaction });
        }

        const created = await Menu.create({
          id_cafe: req.user.id_cafe,
          id_kategori: numericKategoriId,
          kode_menu: normalizedKodeMenu,
          parent_id: parent_id || null,
          nama_menu: nama_menu.trim(),
          foto: fotoPath,
          harga: numericHarga,
          deskripsi: isNonEmptyString(deskripsi) ? deskripsi.trim() : null
        }, { transaction });

        let createdSubMenus = [];
        if (parsedSubKategori) {
          const rowsToCreate = [];
          for (const item of parsedSubKategori) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
              throw new Error('sub_kategori harus berisi object dengan nama_menu dan harga');
            }

            const childNama = item.nama_menu;
            if (!isNonEmptyString(childNama)) throw new Error('nama_menu sub_kategori wajib diisi');

            if (item.harga === undefined || item.harga === null || item.harga === '') {
              throw new Error('harga sub_kategori wajib diisi');
            }

            const childHargaRaw = item.harga;
            const childHarga = Number(childHargaRaw);
            if (Number.isNaN(childHarga) || childHarga < 0) throw new Error('harga harus berupa angka >= 0');

            const childKategoriId = numericKategoriId;

            let childFotoPath = null;
            if (item.foto !== undefined) {
              if (!isAllowedFotoUrl(item.foto)) throw new Error('foto harus berupa URL http(s), base64 image, atau path /uploads/...');
              if (isDataImageUri(item.foto)) {
                childFotoPath = saveDataImageUriToUploadsMenus(item.foto);
              } else if (isNonEmptyString(item.foto)) {
                if (item.foto.trim().length > 255) throw new Error('foto terlalu panjang');
                childFotoPath = toPublicUrl(item.foto);
              }
            }

            const childDeskripsi = isNonEmptyString(item.deskripsi) ? item.deskripsi.trim() : null;

            rowsToCreate.push({
              id_cafe: req.user.id_cafe,
              id_menu: created.id,
              id_kategori: childKategoriId,
              nama_menu: childNama.trim(),
              foto: childFotoPath,
              harga: childHarga,
              deskripsi: childDeskripsi
            });
          }

          createdSubMenus = await SubKategori.bulkCreate(rowsToCreate, { transaction, returning: true });
        }

        return { created, createdSubMenus };
      });

      return res.status(201).json({
        success: true,
        message: 'menu berhasil dibuat',
        data: result.created,
        sub_menus: result.createdSubMenus
      });
    } catch (err) {
      console.error('[MENU][POST] Error:', { message: err && err.message, name: err && err.name });
      const mapped = mapDbError(err);
      if (mapped) return buildError(res, mapped.status, mapped.message);
      if (err && err.message && String(err.message).startsWith('foto')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('format foto base64')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('sub_kategori')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('kategori')) return buildError(res, 400, err.message);
      return buildError(res, 500, 'server error');
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const { parent_id, kode_menu, nama_menu, foto, id_kategori, harga, deskripsi, sub_kategori } = req.body;

      let parsedSubKategori = null;
      if (sub_kategori !== undefined && sub_kategori !== null && sub_kategori !== '') {
        if (Array.isArray(sub_kategori)) {
          parsedSubKategori = sub_kategori;
        } else if (typeof sub_kategori === 'string') {
          try {
            parsedSubKategori = JSON.parse(sub_kategori);
          } catch (e) {
            return buildError(res, 400, 'sub_kategori harus berupa array atau JSON array');
          }
        } else {
          return buildError(res, 400, 'sub_kategori harus berupa array atau JSON array');
        }

        if (!Array.isArray(parsedSubKategori)) return buildError(res, 400, 'sub_kategori harus berupa array');
        if (parsedSubKategori.length === 0) parsedSubKategori = null;
      }

      if (parsedSubKategori) {
        const result = await db.sequelize.transaction(async (transaction) => {
          const row = await Menu.findOne({
            where: { id, id_cafe: req.user.id_cafe },
            transaction
          });
          if (!row) return { notFound: true };

          const patch = {};
          if (parent_id !== undefined) patch.parent_id = parent_id || null;
          if (id_kategori !== undefined) {
            const numericKategoriId = Number(id_kategori);
            if (Number.isNaN(numericKategoriId) || numericKategoriId <= 0) throw new Error('id_kategori tidak valid');
            const kategoriRow = await Kategori.findOne({
              where: { id: numericKategoriId, id_cafe: req.user.id_cafe },
              transaction
            });
            if (!kategoriRow) throw new Error('kategori tidak ditemukan');
            patch.id_kategori = numericKategoriId;
          }
          if (kode_menu !== undefined) {
            let normalizedKodeMenu = null;
            normalizedKodeMenu = normalizeKodeMenu(kode_menu);
            if (!normalizedKodeMenu) throw new Error('kode_menu wajib diisi');
            await ensureKodeMenuUniqueOrThrow({
              idCafe: req.user.id_cafe,
              kodeMenu: normalizedKodeMenu,
              excludeId: row.id,
              transaction
            });
            patch.kode_menu = normalizedKodeMenu;
          }
          if (nama_menu !== undefined) {
            if (!isNonEmptyString(nama_menu)) throw new Error('nama_menu wajib diisi');
            patch.nama_menu = nama_menu.trim();
          }
          if (req.file) {
            patch.foto = `${APP_URL}/uploads/menus/${req.file.filename}`;
          } else if (foto !== undefined) {
            if (!isAllowedFotoUrl(foto)) throw new Error('foto harus berupa URL http(s), base64 image, atau path /uploads/...');
            if (isDataImageUri(foto)) {
              patch.foto = saveDataImageUriToUploadsMenus(foto);
            } else {
              if (isNonEmptyString(foto) && foto.trim().length > 255) throw new Error('foto terlalu panjang');
              patch.foto = isNonEmptyString(foto) ? toPublicUrl(foto) : null;
            }
          }
          if (harga !== undefined) {
            if (harga === null || harga === '') throw new Error('harga wajib diisi');
            const numericHarga = Number(harga);
            if (Number.isNaN(numericHarga) || numericHarga < 0) throw new Error('harga harus berupa angka >= 0');
            patch.harga = numericHarga;
          }
          if (deskripsi !== undefined) patch.deskripsi = isNonEmptyString(deskripsi) ? deskripsi.trim() : null;

          await row.update(patch, { transaction });

          const existingChildren = await SubKategori.findAll({
            where: {
              id_cafe: req.user.id_cafe,
              id_menu: row.id
            },
            attributes: ['id', 'nama_menu'],
            order: [['id', 'ASC']],
            transaction
          });

          const desiredByName = new Map();
          for (const item of parsedSubKategori) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
              throw new Error('sub_kategori harus berisi object dengan nama_menu dan harga');
            }

            const childNama = item.nama_menu;
            if (!isNonEmptyString(childNama)) throw new Error('nama_menu sub_kategori wajib diisi');

            if (item.harga === undefined || item.harga === null || item.harga === '') {
              throw new Error('harga sub_kategori wajib diisi');
            }

            const normalizedChildName = childNama.trim().toLowerCase();
            if (!desiredByName.has(normalizedChildName)) {
              desiredByName.set(normalizedChildName, item);
            }
          }

          const existingByName = new Map();
          for (const child of existingChildren) {
            const key = child && child.nama_menu ? String(child.nama_menu).trim().toLowerCase() : '';
            if (!key) continue;
            if (!existingByName.has(key)) existingByName.set(key, []);
            existingByName.get(key).push(child);
          }

          const deletedIds = [];

          for (const [nameKey, rows] of existingByName.entries()) {
            if (!desiredByName.has(nameKey)) {
              for (const r of rows) deletedIds.push(r.id);
              continue;
            }
            if (rows.length > 1) {
              for (const r of rows.slice(1)) deletedIds.push(r.id);
            }
          }

          if (deletedIds.length) {
            await SubKategori.destroy({
              where: {
                id: { [db.Sequelize.Op.in]: deletedIds },
                id_cafe: req.user.id_cafe
              },
              transaction
            });
          }

          const rowsToCreate = [];
          for (const [nameKey, item] of desiredByName.entries()) {
            if (existingByName.has(nameKey) && existingByName.get(nameKey).length > 0) continue;

            const childNama = item.nama_menu;

            const childHarga = Number(item.harga);
            if (Number.isNaN(childHarga) || childHarga < 0) throw new Error('harga harus berupa angka >= 0');

            const childKategoriId = patch.id_kategori !== undefined ? patch.id_kategori : row.id_kategori;

            let childFotoPath = null;
            if (item.foto !== undefined) {
              if (!isAllowedFotoUrl(item.foto)) throw new Error('foto harus berupa URL http(s), base64 image, atau path /uploads/...');
              if (isDataImageUri(item.foto)) {
                childFotoPath = saveDataImageUriToUploadsMenus(item.foto);
              } else if (isNonEmptyString(item.foto)) {
                if (item.foto.trim().length > 255) throw new Error('foto terlalu panjang');
                childFotoPath = toPublicUrl(item.foto);
              }
            }

            const childDeskripsi = isNonEmptyString(item.deskripsi) ? item.deskripsi.trim() : null;

            rowsToCreate.push({
              id_cafe: req.user.id_cafe,
              id_menu: row.id,
              id_kategori: childKategoriId,
              nama_menu: childNama.trim(),
              foto: childFotoPath,
              harga: childHarga,
              deskripsi: childDeskripsi
            });
          }

          const createdSubMenus = rowsToCreate.length
            ? await SubKategori.bulkCreate(rowsToCreate, { transaction, returning: true })
            : [];
          return { row, createdSubMenus, deletedIds };
        });

        if (result.notFound) return buildError(res, 404, 'menu tidak ditemukan');
        return res.json({
          success: true,
          message: 'menu berhasil diupdate',
          data: result.row,
          sub_menus: result.createdSubMenus,
          deleted_sub_menu_ids: result.deletedIds
        });
      }

      const row = await Menu.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'menu tidak ditemukan');

      const patch = {};
      if (parent_id !== undefined) patch.parent_id = parent_id || null;
      if (id_kategori !== undefined) {
        const numericKategoriId = Number(id_kategori);
        if (Number.isNaN(numericKategoriId) || numericKategoriId <= 0) return buildError(res, 400, 'id_kategori tidak valid');
        const kategoriRow = await Kategori.findOne({
          where: { id: numericKategoriId, id_cafe: req.user.id_cafe }
        });
        if (!kategoriRow) return buildError(res, 400, 'kategori tidak ditemukan');
        patch.id_kategori = numericKategoriId;
      }
      if (kode_menu !== undefined) {
        let normalizedKodeMenu = null;
        try {
          normalizedKodeMenu = normalizeKodeMenu(kode_menu);
        } catch (e) {
          return buildError(res, 400, e.message);
        }

        if (!normalizedKodeMenu) return buildError(res, 400, 'kode_menu wajib diisi');

        try {
          await ensureKodeMenuUniqueOrThrow({
            idCafe: req.user.id_cafe,
            kodeMenu: normalizedKodeMenu,
            excludeId: row.id
          });
        } catch (e) {
          return buildError(res, 400, e.message);
        }

        patch.kode_menu = normalizedKodeMenu;
      }
      if (nama_menu !== undefined) {
        if (!isNonEmptyString(nama_menu)) return buildError(res, 400, 'nama_menu wajib diisi');
        patch.nama_menu = nama_menu.trim();
      }
      if (req.file) {
        patch.foto = `${APP_URL}/uploads/menus/${req.file.filename}`;
      } else if (foto !== undefined) {
        if (!isAllowedFotoUrl(foto)) return buildError(res, 400, 'foto harus berupa URL http(s), base64 image, atau path /uploads/...');
        if (isDataImageUri(foto)) {
          patch.foto = saveDataImageUriToUploadsMenus(foto);
        } else {
          if (isNonEmptyString(foto) && foto.trim().length > 255) return buildError(res, 400, 'foto terlalu panjang');
          patch.foto = isNonEmptyString(foto) ? toPublicUrl(foto) : null;
        }
      }
      if (harga !== undefined) {
        if (harga === null || harga === '') return buildError(res, 400, 'harga wajib diisi');
        const numericHarga = Number(harga);
        if (Number.isNaN(numericHarga) || numericHarga < 0) return buildError(res, 400, 'harga harus berupa angka >= 0');
        patch.harga = numericHarga;
      }
      if (deskripsi !== undefined) patch.deskripsi = isNonEmptyString(deskripsi) ? deskripsi.trim() : null;

      await row.update(patch);

      return res.json({
        success: true,
        message: 'menu berhasil diupdate',
        data: row
      });
    } catch (err) {
      console.error('[MENU][PUT] Error:', { message: err && err.message, name: err && err.name });
      const mapped = mapDbError(err);
      if (mapped) return buildError(res, mapped.status, mapped.message);
      if (err && err.message && String(err.message).startsWith('foto')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('format foto base64')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('kode_menu')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('sub_kategori')) return buildError(res, 400, err.message);
      if (err && err.message && String(err.message).includes('kategori')) return buildError(res, 400, err.message);
      return buildError(res, 500, 'server error');
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;
      const row = await Menu.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });

      if (!row) return buildError(res, 404, 'menu tidak ditemukan');

      await row.destroy();
      return res.json({
        success: true,
        message: 'menu berhasil dihapus'
      });
    } catch (err) {
      console.error('[MENU][DELETE] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  }
};
