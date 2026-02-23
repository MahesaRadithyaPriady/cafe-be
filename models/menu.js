'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class menu extends Model {
    static associate(models) {
      menu.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });

      menu.belongsTo(models.kategori, {
        foreignKey: 'id_kategori'
      });

      menu.hasMany(models.subKategori, {
        foreignKey: 'id_menu'
      });

      menu.belongsToMany(models.promo, {
        as: 'promos',
        through: 'promo_menus',
        foreignKey: 'menu_id',
        otherKey: 'promo_id'
      });

      menu.belongsTo(models.menu, {
        as: 'parent',
        foreignKey: 'parent_id'
      });

      menu.hasMany(models.menu, {
        as: 'children',
        foreignKey: 'parent_id'
      });
    }
  }

  menu.init({
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_kategori: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    kode_menu: {
      type: DataTypes.STRING,
      allowNull: true
    },
    parent_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    nama_menu: {
      type: DataTypes.STRING,
      allowNull: false
    },
    foto: {
      type: DataTypes.STRING,
      allowNull: true
    },
    harga: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'menu',
    tableName: 'menus'
  });

  return menu;
};
