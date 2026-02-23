'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();

    await queryInterface.bulkInsert('cafes', [
      {
        name: 'Cafe Sample 1',
        createdAt: now,
        updatedAt: now
      }
    ]);

    const [cafes] = await queryInterface.sequelize.query(
      "SELECT id FROM cafes WHERE name = 'Cafe Sample 1' LIMIT 1"
    );
    const cafeId = cafes && cafes[0] && cafes[0].id;
    if (!cafeId) throw new Error('failed to create sample cafe');

    const passwordHash = await bcrypt.hash('password123', 10);

    await queryInterface.bulkInsert('users', [
      {
        username: 'sample_admin',
        email: 'sample_admin@mail.com',
        no_hp: '080000000001',
        role: 'admin',
        password: passwordHash,
        id_cafe: cafeId,
        createdAt: now,
        updatedAt: now
      }
    ]);

    await queryInterface.bulkInsert('kategoris', [
      {
        id_cafe: cafeId,
        name: 'Makanan',
        createdAt: now,
        updatedAt: now
      }
    ]);

    const [kategoris] = await queryInterface.sequelize.query(
      `SELECT id FROM kategoris WHERE id_cafe = ${Number(cafeId)} AND name = 'Makanan' LIMIT 1`
    );
    const kategoriId = kategoris && kategoris[0] && kategoris[0].id;
    if (!kategoriId) throw new Error('failed to create sample kategori');

    await queryInterface.bulkInsert('menus', [
      {
        id_cafe: cafeId,
        id_kategori: kategoriId,
        kode_menu: 'MNU-SAMPLE-1',
        parent_id: null,
        nama_menu: 'Nasi Goreng',
        foto: null,
        harga: 20000,
        deskripsi: 'Menu sample',
        createdAt: now,
        updatedAt: now
      }
    ]);

    await queryInterface.bulkInsert('tables', [
      {
        id_cafe: cafeId,
        nomor_meja: '1',
        status: 'kosong',
        qr_code_png: null,
        createdAt: now,
        updatedAt: now
      }
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('tables', { nomor_meja: '1' });
    await queryInterface.bulkDelete('menus', { kode_menu: 'MNU-SAMPLE-1' });
    await queryInterface.bulkDelete('kategoris', { name: 'Makanan' });
    await queryInterface.bulkDelete('users', { username: 'sample_admin' });
    await queryInterface.bulkDelete('cafes', { name: 'Cafe Sample 1' });
  }
};
