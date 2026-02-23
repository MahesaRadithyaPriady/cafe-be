'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class authentication extends Model {
    static associate(models) {
      authentication.belongsTo(models.user, {
        foreignKey: 'user_id'
      });
      authentication.belongsTo(models.cafe, {
        foreignKey: 'id_cafe'
      });
    }
  }

  authentication.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    id_cafe: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    access_token: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    refresh_token: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    access_expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    refresh_expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'authentication',
    tableName: 'authentications'
  });

  return authentication;
};
