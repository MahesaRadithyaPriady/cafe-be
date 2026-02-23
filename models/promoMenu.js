'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class promoMenu extends Model {
    static associate(models) {
      promoMenu.belongsTo(models.promo, {
        foreignKey: 'promo_id'
      });

      promoMenu.belongsTo(models.menu, {
        foreignKey: 'menu_id'
      });
    }
  }

  promoMenu.init({
    promo_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    menu_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'promoMenu',
    tableName: 'promo_menus'
  });

  return promoMenu;
};
