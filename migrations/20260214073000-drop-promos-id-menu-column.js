'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Drop indexes that depend on id_menu
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS "promos_id_menu_status_sampai_idx";');
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS "promos_id_menu_idx";');

    // Drop foreign key constraints that depend on id_menu (names may vary depending on previous migrations)
    await queryInterface.sequelize.query('ALTER TABLE "promos" DROP CONSTRAINT IF EXISTS "promos_id_menu_fkey";');
    await queryInterface.sequelize.query('ALTER TABLE "promos" DROP CONSTRAINT IF EXISTS "promos_id_menu_fkey1";');
    await queryInterface.sequelize.query('ALTER TABLE "promos" DROP CONSTRAINT IF EXISTS "promos_id_menu_fkey2";');

    await queryInterface.removeColumn('promos', 'id_menu');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn('promos', 'id_menu', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'menus',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });

    await queryInterface.addIndex('promos', ['id_menu'], { name: 'promos_id_menu_idx' });
    await queryInterface.addIndex('promos', ['id_menu', 'status', 'berlaku_sampai'], {
      name: 'promos_id_menu_status_sampai_idx'
    });
  }
};
