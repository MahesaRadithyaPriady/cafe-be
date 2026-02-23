'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('promos', {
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
      kode_promo: {
        type: Sequelize.STRING,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('aktif', 'nonaktif', 'expired'),
        allowNull: false,
        defaultValue: 'nonaktif'
      },
      berlaku_sampai: {
        type: Sequelize.DATE,
        allowNull: false
      },
      diskon_persen: {
        type: Sequelize.INTEGER,
        allowNull: false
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

    await queryInterface.addIndex('promos', ['id_cafe'], { name: 'promos_id_cafe_idx' });
    await queryInterface.addIndex('promos', ['id_menu'], { name: 'promos_id_menu_idx' });

    await queryInterface.addIndex('promos', ['id_cafe', 'kode_promo'], {
      name: 'promos_id_cafe_kode_promo_uq',
      unique: true
    });

    await queryInterface.addIndex('promos', ['id_menu', 'status', 'berlaku_sampai'], {
      name: 'promos_id_menu_status_sampai_idx'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('promos', 'promos_id_menu_status_sampai_idx');
    await queryInterface.removeIndex('promos', 'promos_id_cafe_kode_promo_uq');
    await queryInterface.removeIndex('promos', 'promos_id_menu_idx');
    await queryInterface.removeIndex('promos', 'promos_id_cafe_idx');

    await queryInterface.dropTable('promos');

    // cleanup enum type on postgres
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_promos_status";');
  }
};
