'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class promo extends Model {
    static associate(models) {
      promo.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });

      promo.belongsToMany(models.menu, {
        as: 'menus',
        through: 'promo_menus',
        foreignKey: 'promo_id',
        otherKey: 'menu_id'
      });
    }
  }

  promo.init({
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    kode_promo: {
      type: DataTypes.STRING,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('aktif', 'nonaktif', 'expired'),
      allowNull: false,
      defaultValue: 'nonaktif'
    },
    berlaku_sampai: {
      type: DataTypes.DATE,
      allowNull: false
    },
    diskon_persen: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'promo',
    tableName: 'promos'
  });

  return promo;
};
