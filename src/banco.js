const mysql = require("mysql2/promise");

const banco = mysql.createPool({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "",
  database: "bazar_da_pri"
});

module.exports = banco;