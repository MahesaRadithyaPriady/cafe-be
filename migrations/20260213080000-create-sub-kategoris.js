'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sub_kategoris', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      id_cafe: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'cafes',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      id_menu: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'menus',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      id_kategori: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'kategoris',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      nama_menu: {
        type: Sequelize.STRING,
        allowNull: false
      },
      harga: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false
      },
      foto: {
        type: Sequelize.STRING,
        allowNull: true
      },
      deskripsi: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });

    await queryInterface.addIndex('sub_kategoris', ['id_cafe'], {
      name: 'sub_kategoris_id_cafe_idx'
    });

    await queryInterface.addIndex('sub_kategoris', ['id_menu'], {
      name: 'sub_kategoris_id_menu_idx'
    });

    await queryInterface.addIndex('sub_kategoris', ['id_menu', 'nama_menu'], {
      name: 'sub_kategoris_id_menu_nama_menu_uq',
      unique: true
    });

    // migrate existing sub-menus from menus(parent_id != null) to sub_kategoris
    await queryInterface.sequelize.query(
      `INSERT INTO sub_kategoris (id_cafe, id_menu, id_kategori, nama_menu, harga, foto, deskripsi, "createdAt", "updatedAt")
       SELECT m.id_cafe, m.parent_id, m.id_kategori, m.nama_menu, m.harga, m.foto, m.deskripsi, m."createdAt", m."updatedAt"
       FROM menus m
       WHERE m.parent_id IS NOT NULL
       ON CONFLICT (id_menu, nama_menu) DO NOTHING;`
    );

    // remove migrated sub-menu rows from menus to prevent duplicates
    await queryInterface.sequelize.query(
      `DELETE FROM menus
       WHERE parent_id IS NOT NULL;`
    );
  },

  async down(queryInterface, Sequelize) {
    // restore sub-menus back into menus as rows with parent_id
    await queryInterface.sequelize.query(
      `INSERT INTO menus (id_cafe, id_kategori, kode_menu, parent_id, nama_menu, foto, harga, deskripsi, "createdAt", "updatedAt")
       SELECT sk.id_cafe, sk.id_kategori, NULL, sk.id_menu, sk.nama_menu, sk.foto, sk.harga, sk.deskripsi, sk."createdAt", sk."updatedAt"
       FROM sub_kategoris sk;`
    );

    await queryInterface.removeIndex('sub_kategoris', 'sub_kategoris_id_menu_nama_menu_uq');
    await queryInterface.removeIndex('sub_kategoris', 'sub_kategoris_id_menu_idx');
    await queryInterface.removeIndex('sub_kategoris', 'sub_kategoris_id_cafe_idx');

    await queryInterface.dropTable('sub_kategoris');
  }
};
