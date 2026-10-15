const fs = require('fs');
const path = require('path');

const target = process.argv[2]; // 'sqlite' or 'postgres'
const schemaPath = path.join(__dirname, '..', 'prisma', 'schema.prisma');
const envPath = path.join(__dirname, '..', '.env');

if (!target || !['sqlite', 'postgres'].includes(target)) {
  console.log('Usage: node scripts/switch-db.js <sqlite|postgres>');
  process.exit(1);
}

let schema = fs.readFileSync(schemaPath, 'utf8');

if (target === 'sqlite') {
  schema = schema.replace(/provider\s*=\s*"postgresql"/g, 'provider = "sqlite"');
  fs.writeFileSync(schemaPath, schema);
  console.log('Switched Prisma provider to SQLite.');

  if (fs.existsSync(envPath)) {
    let env = fs.readFileSync(envPath, 'utf8');
    env = env.replace(/DATABASE_URL=.*/g, 'DATABASE_URL="file:./dev.db"');
    fs.writeFileSync(envPath, env);
    console.log('Updated .env DATABASE_URL to "file:./dev.db"');
  }
} else {
  schema = schema.replace(/provider\s*=\s*"sqlite"/g, 'provider = "postgresql"');
  fs.writeFileSync(schemaPath, schema);
  console.log('Switched Prisma provider to PostgreSQL.');

  if (fs.existsSync(envPath)) {
    let env = fs.readFileSync(envPath, 'utf8');
    env = env.replace(/DATABASE_URL=.*/g, 'DATABASE_URL="postgresql://postgres:postgres@localhost:5432/reachinbox?schema=public"');
    fs.writeFileSync(envPath, env);
    console.log('Updated .env DATABASE_URL to PostgreSQL connection.');
  }
}
