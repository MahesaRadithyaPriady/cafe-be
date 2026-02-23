'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../models');
const { user: User, cafe: Cafe, authentication: Authentication } = db;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeEmail(value) {
  if (!isNonEmptyString(value)) return '';
  return value.trim().toLowerCase();
}

function normalizePhone(value) {
  if (!isNonEmptyString(value)) return '';
  return value.trim().replace(/[\s-]/g, '');
}

function isValidPhone(value) {
  if (!isNonEmptyString(value)) return false;
  const v = normalizePhone(value);
  if (!/^\+?\d+$/.test(v)) return false;
  const digits = v.startsWith('+') ? v.slice(1) : v;
  return digits.length >= 10 && digits.length <= 15;
}

function buildError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isValidEmail(value) {
  if (!isNonEmptyString(value)) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(value.trim());
}


module.exports = {
  async register(req, res) {
    try {
      const { nama_cafe, username, email, no_hp, password, role } = req.body;

      if (!isNonEmptyString(nama_cafe)) return buildError(res, 400, 'nama_cafe wajib diisi');
      if (!isNonEmptyString(username)) return buildError(res, 400, 'username wajib diisi');
      if (!isNonEmptyString(email)) return buildError(res, 400, 'email wajib diisi');
      if (!isValidEmail(email)) return buildError(res, 400, 'email tidak valid');
      if (!isNonEmptyString(no_hp)) return buildError(res, 400, 'no_hp wajib diisi');
      if (!isValidPhone(no_hp)) return buildError(res, 400, 'no_hp harus berupa nomor (10-15 digit)');
      if (!isNonEmptyString(password)) return buildError(res, 400, 'password wajib diisi');
      if (password.length < 6) return buildError(res, 400, 'password minimal 6 karakter');

      const normalizedEmail = normalizeEmail(email);
      const normalizedPhone = normalizePhone(no_hp);

      const existingUsername = await User.findOne({ where: { username } });
      if (existingUsername) return buildError(res, 409, 'username sudah digunakan');

      const existingEmail = await User.findOne({ where: { email: normalizedEmail } });
      if (existingEmail) return buildError(res, 409, 'email sudah digunakan');

      const existingPhone = await User.findOne({ where: { no_hp: normalizedPhone } });
      if (existingPhone) return buildError(res, 409, 'no_hp sudah digunakan');

      const transaction = await db.sequelize.transaction();
      try {
        const [cafe] = await Cafe.findOrCreate({
          where: { name: nama_cafe.trim() },
          defaults: { name: nama_cafe.trim() },
          transaction
        });

        const passwordHash = await bcrypt.hash(password, 10);

        const createdUser = await User.create({
          id_cafe: cafe.id,
          username: username.trim(),
          email: normalizedEmail,
          no_hp: normalizedPhone,
          role: isNonEmptyString(role) ? role.trim() : 'admin',
          password: passwordHash
        }, { transaction });

        await transaction.commit();

        return res.status(201).json({
          success: true,
          message: 'register berhasil',
          data: {
            cafe: { id: cafe.id, name: cafe.name },
            user: {
              id: createdUser.id,
              id_cafe: createdUser.id_cafe,
              username: createdUser.username,
              email: createdUser.email,
              no_hp: createdUser.no_hp,
              role: createdUser.role
            }
          }
        });
      } catch (err) {
        await transaction.rollback();
        throw err;
      }
    } catch (err) {
      console.error('[AUTH][REGISTER] Error:', {
        message: err && err.message,
        name: err && err.name
      });
      if (err && err.name === 'SequelizeUniqueConstraintError') {
        return buildError(res, 409, 'data sudah digunakan');
      }
      return buildError(res, 500, 'server error');
    }
  },

  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!isNonEmptyString(email)) return buildError(res, 400, 'email wajib diisi');
      if (!isNonEmptyString(password)) return buildError(res, 400, 'password wajib diisi');

      const normalizedEmail = normalizeEmail(email);

      const foundUser = await User.findOne({
        where: { email: normalizedEmail },
        include: [{ model: Cafe }]
      });

      if (!foundUser) return buildError(res, 401, 'email yang dimasukkan tidak terdaftar');

      const ok = await bcrypt.compare(password, foundUser.password);
      if (!ok) return buildError(res, 401, 'password yang anda masukan salah');

      const secret = process.env.JWT_SECRET || 'dev-secret';
      const accessTokenExpiresDays = 90;
      const refreshTokenExpiresDays = 180;

      const accessToken = jwt.sign(
        {
          id: foundUser.id,
          id_cafe: foundUser.id_cafe,
          role: foundUser.role,
          type: 'access'
        },
        secret,
        { expiresIn: `${accessTokenExpiresDays}d` }
      );

      const refreshToken = jwt.sign(
        {
          id: foundUser.id,
          id_cafe: foundUser.id_cafe,
          role: foundUser.role,
          type: 'refresh'
        },
        secret,
        { expiresIn: `${refreshTokenExpiresDays}d` }
      );

      const now = Date.now();
      const accessExpiresAt = new Date(now + accessTokenExpiresDays * 24 * 60 * 60 * 1000);
      const refreshExpiresAt = new Date(now + refreshTokenExpiresDays * 24 * 60 * 60 * 1000);

      const transaction = await db.sequelize.transaction();
      try {
        const existingAuth = await Authentication.findOne({
          where: { user_id: foundUser.id },
          transaction
        });

        if (existingAuth) {
          await existingAuth.update({
            id_cafe: foundUser.id_cafe,
            access_token: accessToken,
            refresh_token: refreshToken,
            access_expires_at: accessExpiresAt,
            refresh_expires_at: refreshExpiresAt
          }, { transaction });
        } else {
          await Authentication.create({
            user_id: foundUser.id,
            id_cafe: foundUser.id_cafe,
            access_token: accessToken,
            refresh_token: refreshToken,
            access_expires_at: accessExpiresAt,
            refresh_expires_at: refreshExpiresAt
          }, { transaction });
        }

        await transaction.commit();
      } catch (err) {
        await transaction.rollback();
        throw err;
      }

      return res.json({
        success: true,
        message: 'login berhasil',
        data: {
          access_token: accessToken,
          refresh_token: refreshToken,
          access_expires_at: accessExpiresAt,
          refresh_expires_at: refreshExpiresAt,
          user: {
            id: foundUser.id,
            id_cafe: foundUser.id_cafe,
            username: foundUser.username,
            email: foundUser.email,
            no_hp: foundUser.no_hp,
            role: foundUser.role
          },
          cafe: foundUser.cafe ? { id: foundUser.cafe.id, name: foundUser.cafe.name } : null
        }
      });
    } catch (err) {
      console.error('[AUTH][LOGIN] Error:', {
        message: err && err.message,
        name: err && err.name
      });
      return buildError(res, 500, 'server error');
    }
  }
};
