'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'id_cafe', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'cafes',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT'
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('users', 'id_cafe');
  }
};
