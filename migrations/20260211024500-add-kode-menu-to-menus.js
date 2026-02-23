'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('menus', 'kode_menu', {
      type: Sequelize.STRING,
      allowNull: true
    });

    await queryInterface.addIndex('menus', ['id_cafe', 'kode_menu'], {
      name: 'menus_id_cafe_kode_menu_uq',
      unique: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('menus', 'menus_id_cafe_kode_menu_uq');
    await queryInterface.removeColumn('menus', 'kode_menu');
  }
};
