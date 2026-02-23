'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class cafe extends Model {
    static associate(models) {
      cafe.hasMany(models.user, {
        foreignKey: 'id_cafe'
      });

      cafe.hasMany(models.table, {
        foreignKey: 'id_cafe'
      });

      cafe.hasMany(models.kategori, {
        foreignKey: 'id_cafe'
      });

      cafe.hasMany(models.subKategori, {
        foreignKey: 'id_cafe'
      });

      cafe.hasMany(models.promo, {
        foreignKey: 'id_cafe'
      });
    }
  }
  cafe.init({
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    }
  }, {
    sequelize,
    modelName: 'cafe',
    tableName: 'cafes'
  });
  return cafe;
};
