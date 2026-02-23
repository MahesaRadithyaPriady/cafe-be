'use strict';

const QRCode = require('qrcode');

const db = require('../models');
const { table: Table } = db;

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://192.168.1.2:5173';

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeStatus(value) {
  if (!isNonEmptyString(value)) return null;
  const v = value.trim().toLowerCase();
  if (v !== 'kosong' && v !== 'terisi') throw new Error('status harus kosong atau terisi');
  return v;
}

function formatStatusForResponse(value) {
  if (!isNonEmptyString(value)) return value;
  const v = value.trim().toLowerCase();
  if (v === 'kosong') return 'Kosong';
  if (v === 'terisi') return 'Terisi';
  return value;
}

function serializeTable(row) {
  if (!row) return row;
  const obj = typeof row.toJSON === 'function' ? row.toJSON() : row;
  return {
    ...obj,
    status: formatStatusForResponse(obj.status)
  };
}

module.exports = {
  async getAll(req, res) {
    try {
      const { status, nomor_meja } = req.query;
      const where = { id_cafe: req.user.id_cafe };

      if (status !== undefined && status !== null && status !== '') {
        if (String(status).trim().toLowerCase() !== 'semua') {
          try {
            const v = normalizeStatus(status);
            if (!v) return buildError(res, 400, 'status wajib diisi');
            where.status = v;
          } catch (e) {
            return buildError(res, 400, e.message);
          }
        }
      }

      if (nomor_meja !== undefined && nomor_meja !== null && nomor_meja !== '') {
        if (!isNonEmptyString(nomor_meja)) return buildError(res, 400, 'nomor_meja wajib diisi');
        where.nomor_meja = nomor_meja.trim();
      }

      const rows = await Table.findAll({ where, order: [['id', 'ASC']] });

      return res.json({
        success: true,
        message: 'success',
        data: rows.map(serializeTable)
      });
    } catch (err) {
      console.error('[TABLE][GET] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getStats(req, res) {
    try {
      const total = await Table.count({ where: { id_cafe: req.user.id_cafe } });
      const kosong = await Table.count({ where: { id_cafe: req.user.id_cafe, status: 'kosong' } });
      const terisi = await Table.count({ where: { id_cafe: req.user.id_cafe, status: 'terisi' } });

      return res.json({
        success: true,
        message: 'success',
        data: {
          total,
          kosong,
          terisi
        }
      });
    } catch (err) {
      console.error('[TABLE][STATS] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async getById(req, res) {
    try {
      const { id } = req.params;

      const row = await Table.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'meja tidak ditemukan');

      return res.json({
        success: true,
        message: 'success',
        data: serializeTable(row)
      });
    } catch (err) {
      console.error('[TABLE][GET_BY_ID] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async create(req, res) {
    try {
      const { nomor_meja, status } = req.body;

      if (!isNonEmptyString(nomor_meja)) return buildError(res, 400, 'nomor_meja wajib diisi');

      let normalizedStatus = 'kosong';
      if (status !== undefined) {
        try {
          const v = normalizeStatus(status);
          if (v) normalizedStatus = v;
        } catch (e) {
          return buildError(res, 400, e.message);
        }
      }

      const created = await Table.create({
        id_cafe: req.user.id_cafe,
        nomor_meja: nomor_meja.trim(),
        status: normalizedStatus,
        qr_code_png: null
      });

      return res.status(201).json({
        success: true,
        message: 'meja berhasil dibuat',
        data: serializeTable(created)
      });
    } catch (err) {
      console.error('[TABLE][POST] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'nomor_meja sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async update(req, res) {
    try {
      const { id } = req.params;
      const { nomor_meja, status } = req.body;

      const row = await Table.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'meja tidak ditemukan');

      const patch = {};

      if (nomor_meja !== undefined) {
        if (!isNonEmptyString(nomor_meja)) return buildError(res, 400, 'nomor_meja wajib diisi');
        patch.nomor_meja = nomor_meja.trim();
      }

      if (status !== undefined) {
        try {
          const v = normalizeStatus(status);
          if (!v) return buildError(res, 400, 'status wajib diisi');
          patch.status = v;
        } catch (e) {
          return buildError(res, 400, e.message);
        }
      }

      await row.update(patch);

      return res.json({
        success: true,
        message: 'meja berhasil diupdate',
        data: serializeTable(row)
      });
    } catch (err) {
      console.error('[TABLE][PUT] Error:', { message: err && err.message, name: err && err.name });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 400, 'nomor_meja sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async generateQr(req, res) {
    try {
      const { id } = req.params;

      const row = await Table.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'meja tidak ditemukan');

      const targetUrl = `${FRONTEND_URL}/user?id_cafe=${encodeURIComponent(String(req.user.id_cafe))}&tables=${encodeURIComponent(String(row.id))}`;

      let pngDataUrl;
      try {
        pngDataUrl = await QRCode.toDataURL(targetUrl, {
          type: 'image/png',
          errorCorrectionLevel: 'M',
          margin: 2,
          scale: 8
        });
      } catch (e) {
        console.error('[TABLE][QR] QR generation failed:', { message: e && e.message, name: e && e.name });
        return buildError(res, 500, 'gagal generate qr');
      }

      await row.update({ qr_code_png: pngDataUrl });

      return res.json({
        success: true,
        message: 'qr berhasil digenerate',
        data: {
          id: row.id,
          id_cafe: row.id_cafe,
          nomor_meja: row.nomor_meja,
          status: formatStatusForResponse(row.status),
          qr_url: targetUrl,
          qr_code_png: row.qr_code_png
        }
      });
    } catch (err) {
      console.error('[TABLE][QR] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  },

  async remove(req, res) {
    try {
      const { id } = req.params;

      const row = await Table.findOne({
        where: { id, id_cafe: req.user.id_cafe }
      });
      if (!row) return buildError(res, 404, 'meja tidak ditemukan');

      await row.destroy();
      return res.json({
        success: true,
        message: 'meja berhasil dihapus'
      });
    } catch (err) {
      console.error('[TABLE][DELETE] Error:', { message: err && err.message, name: err && err.name });
      return buildError(res, 500, 'server error');
    }
  }
};
