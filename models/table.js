'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class table extends Model {
    static associate(models) {
      table.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });
    }
  }

  table.init({
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    nomor_meja: {
      type: DataTypes.STRING,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('kosong', 'terisi'),
      allowNull: false,
      defaultValue: 'kosong'
    },
    qr_code_png: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'table',
    tableName: 'tables'
  });

  return table;
};
