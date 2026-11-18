const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    user: 'u0_a279',
    host: 'localhost',
    database: 'betting_db',
    password: '',
    port: 5432,
});

pool.connect()
    .then(() => console.log('Connected to PostgreSQL database successfully!'))
    .catch(err => console.error('Database connection error:', err.stack));

module.exports = pool;
