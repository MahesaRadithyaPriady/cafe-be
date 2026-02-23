'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class subKategori extends Model {
    static associate(models) {
      subKategori.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });

      subKategori.belongsTo(models.menu, {
        foreignKey: 'id_menu'
      });

      subKategori.belongsTo(models.kategori, {
        foreignKey: 'id_kategori'
      });
    }
  }

  subKategori.init({
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_menu: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_kategori: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nama_menu: {
      type: DataTypes.STRING,
      allowNull: false
    },
    harga: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    foto: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'subKategori',
    tableName: 'sub_kategoris'
  });

  return subKategori;
};
