'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class kategori extends Model {
    static associate(models) {
      kategori.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });

      kategori.hasMany(models.menu, {
        foreignKey: 'id_kategori'
      });
    }
  }

  kategori.init({
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'kategori',
    tableName: 'kategoris'
  });

  return kategori;
};
