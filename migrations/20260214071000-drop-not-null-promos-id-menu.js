'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('ALTER TABLE "promos" ALTER COLUMN "id_menu" DROP NOT NULL;');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('ALTER TABLE "promos" ALTER COLUMN "id_menu" SET NOT NULL;');
  }
};
