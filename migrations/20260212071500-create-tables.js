'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tables', {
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
      nomor_meja: {
        type: Sequelize.STRING,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('kosong', 'terisi'),
        allowNull: false,
        defaultValue: 'kosong'
      },
      qr_code_png: {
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

    await queryInterface.addIndex('tables', ['id_cafe'], {
      name: 'tables_id_cafe_idx'
    });

    await queryInterface.addIndex('tables', ['id_cafe', 'nomor_meja'], {
      name: 'tables_id_cafe_nomor_meja_uq',
      unique: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('tables', 'tables_id_cafe_nomor_meja_uq');
    await queryInterface.removeIndex('tables', 'tables_id_cafe_idx');
    await queryInterface.dropTable('tables');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_tables_status";');
  }
};
