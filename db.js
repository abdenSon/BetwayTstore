const { Pool } = require('pg');

const connectionString =
  process.env.DATABASE_URL ||
  `postgresql://${process.env.USER || 'postgres'}@127.0.0.1:5432/postgres`;

const pool = new Pool({
  connectionString
});

module.exports = pool;
