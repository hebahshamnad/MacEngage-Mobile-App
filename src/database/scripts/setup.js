const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

(async () => {
  const connectionString =
    process.env.DATABASE_URL ||
    'postgresql://postgres:your_password@localhost:5432/large_event_db';

  const sqlPath = path.join(__dirname, 'CREATE_ALL_TABLES.sql');
  const pool = new Pool({ connectionString });

  console.log('Setting up MacEngage database tables...');
  console.log(`Database: ${connectionString.replace(/:[^:@]*@/, ':***@')}`);

  try {
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);
    console.log('Database setup complete.');
  } catch (error) {
    console.error('Database setup failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
})();
