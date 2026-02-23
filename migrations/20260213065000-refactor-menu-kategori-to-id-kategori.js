'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('kategoris', {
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
      name: {
        type: Sequelize.STRING,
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

    await queryInterface.addIndex('kategoris', ['id_cafe'], {
      name: 'kategoris_id_cafe_idx'
    });

    await queryInterface.addIndex('kategoris', ['id_cafe', 'name'], {
      name: 'kategoris_id_cafe_name_uq',
      unique: true
    });

    await queryInterface.addColumn('menus', 'id_kategori', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'kategoris',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT'
    });

    await queryInterface.addIndex('menus', ['id_cafe', 'id_kategori'], {
      name: 'menus_id_cafe_id_kategori_idx'
    });

    await queryInterface.sequelize.query(
      `INSERT INTO kategoris (id_cafe, name, "createdAt", "updatedAt")
       SELECT DISTINCT m.id_cafe, m.kategori, NOW(), NOW()
       FROM menus m
       WHERE m.kategori IS NOT NULL AND m.kategori <> ''
       ON CONFLICT (id_cafe, name) DO NOTHING;`
    );

    await queryInterface.sequelize.query(
      `INSERT INTO kategoris (id_cafe, name, "createdAt", "updatedAt")
       SELECT DISTINCT m.id_cafe, 'Uncategorized', NOW(), NOW()
       FROM menus m
       ON CONFLICT (id_cafe, name) DO NOTHING;`
    );

    await queryInterface.sequelize.query(
      `UPDATE menus m
       SET id_kategori = k.id
       FROM kategoris k
       WHERE m.id_cafe = k.id_cafe
         AND m.kategori = k.name
         AND (m.id_kategori IS NULL);`
    );

    await queryInterface.sequelize.query(
      `UPDATE menus m
       SET id_kategori = k.id
       FROM kategoris k
       WHERE m.id_cafe = k.id_cafe
         AND k.name = 'Uncategorized'
         AND (m.id_kategori IS NULL);`
    );

    await queryInterface.removeColumn('menus', 'kategori');

    await queryInterface.changeColumn('menus', 'id_kategori', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'kategoris',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn('menus', 'kategori', {
      type: Sequelize.STRING,
      allowNull: true
    });

    await queryInterface.sequelize.query(
      `UPDATE menus m
       SET kategori = k.name
       FROM kategoris k
       WHERE m.id_kategori = k.id;`
    );

    await queryInterface.removeIndex('menus', 'menus_id_cafe_id_kategori_idx');
    await queryInterface.removeColumn('menus', 'id_kategori');

    await queryInterface.removeIndex('kategoris', 'kategoris_id_cafe_name_uq');
    await queryInterface.removeIndex('kategoris', 'kategoris_id_cafe_idx');
    await queryInterface.dropTable('kategoris');
  }
};
