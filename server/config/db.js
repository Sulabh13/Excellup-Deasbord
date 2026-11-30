const path = require('path');
const mongoose = require('mongoose');

// Load env when this module is required by the Vercel app entry, not only by server.js
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();

let cached = global.__excellupMongoose;
if (!cached) {
  cached = global.__excellupMongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error(
        'MONGO_URI is not set. Add it to server/.env locally and to the Vercel server project environment variables.'
      );
    }

    cached.promise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: 5,
      })
      .then((conn) => {
        console.log(`MongoDB connected: ${conn.connection.host}`);
        return conn;
      })
      .catch((error) => {
        cached.promise = null;
        cached.conn = null;
        console.error(`MongoDB connection error: ${error.message}`);
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

module.exports = connectDB;
