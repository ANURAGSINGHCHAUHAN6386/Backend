const mongoose = require('mongoose');

let memoryServer = null;
let dbMode = 'disconnected';

async function connectDB() {
  const uri = (process.env.MONGO_URI || process.env.MONGODB_URI || '').trim().replace(/^["']|["']$/g, '');
  const dbName = (process.env.MONGO_DB_NAME || 'hrms').trim();
  const forceMemory = process.env.USE_MEMORY_DB === 'true';

  if (uri && !forceMemory) {
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 10000,
    });
    dbMode = 'external';
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
    return;
  }

  // Optional fallback / demo mode using mongodb-memory-server
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri(dbName);
  await mongoose.connect(memUri);
  dbMode = 'in-memory';
  console.log('[DB] Connected to embedded MongoDB (in-memory demo mode).');
  console.log('[DB] Tip: Set MONGO_URI in server/.env to connect to MongoDB Atlas or local MongoDB.');
}

async function closeDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  dbMode = 'disconnected';
}

function getDbMode() {
  return dbMode;
}

module.exports = { connectDB, closeDB, getDbMode };
