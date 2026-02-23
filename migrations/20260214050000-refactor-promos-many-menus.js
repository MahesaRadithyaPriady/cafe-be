'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('promo_menus', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      promo_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'promos',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      menu_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'menus',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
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

    await queryInterface.addIndex('promo_menus', ['promo_id'], {
      name: 'promo_menus_promo_id_idx'
    });

    await queryInterface.addIndex('promo_menus', ['menu_id'], {
      name: 'promo_menus_menu_id_idx'
    });

    await queryInterface.addIndex('promo_menus', ['promo_id', 'menu_id'], {
      name: 'promo_menus_promo_menu_uq',
      unique: true
    });

    // migrate existing promos.id_menu into promo_menus
    await queryInterface.sequelize.query(
      `INSERT INTO promo_menus (promo_id, menu_id, "createdAt", "updatedAt")
       SELECT p.id, p.id_menu, NOW(), NOW()
       FROM promos p
       WHERE p.id_menu IS NOT NULL
       ON CONFLICT (promo_id, menu_id) DO NOTHING;`
    );

    // allow promos.id_menu to be nullable (legacy support)
    await queryInterface.changeColumn('promos', 'id_menu', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'menus',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });
  },

  async down(queryInterface, Sequelize) {
    // make promos.id_menu non-null again (best effort: take first menu per promo)
    await queryInterface.sequelize.query(
      `UPDATE promos p
       SET id_menu = pm.menu_id
       FROM (
         SELECT promo_id, MIN(menu_id) AS menu_id
         FROM promo_menus
         GROUP BY promo_id
       ) pm
       WHERE p.id = pm.promo_id;`
    );

    await queryInterface.changeColumn('promos', 'id_menu', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'menus',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    });

    await queryInterface.removeIndex('promo_menus', 'promo_menus_promo_menu_uq');
    await queryInterface.removeIndex('promo_menus', 'promo_menus_menu_id_idx');
    await queryInterface.removeIndex('promo_menus', 'promo_menus_promo_id_idx');
    await queryInterface.dropTable('promo_menus');
  }
};
