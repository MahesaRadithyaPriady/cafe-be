'use strict';

const jwt = require('jsonwebtoken');

const db = require('../models');
const { authentication: Authentication } = db;

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

module.exports = async function auth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header) return buildError(res, 401, 'authorization header diperlukan');

    const [type, token] = header.split(' ');
    if (type !== 'Bearer' || !token) return buildError(res, 401, 'format authorization tidak valid');

    const secret = process.env.JWT_SECRET || 'dev-secret';
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch (err) {
      return buildError(res, 401, 'token tidak valid');
    }

    if (!payload || payload.type !== 'access') return buildError(res, 401, 'token tidak valid');

    const authRow = await Authentication.findOne({ where: { user_id: payload.id } });
    if (!authRow) return buildError(res, 401, 'sesi tidak ditemukan, silakan login ulang');

    if (authRow.access_token !== token) return buildError(res, 401, 'token sudah tidak berlaku, silakan login ulang');

    const now = new Date();
    if (authRow.access_expires_at && now > authRow.access_expires_at) {
      return buildError(res, 401, 'token kadaluarsa, silakan login ulang');
    }

    req.user = {
      id: payload.id,
      id_cafe: payload.id_cafe,
      role: payload.role
    };

    return next();
  } catch (err) {
    console.error('[AUTH_MIDDLEWARE] Error:', {
      message: err && err.message,
      name: err && err.name
    });
    return buildError(res, 500, 'server error');
  }
};
