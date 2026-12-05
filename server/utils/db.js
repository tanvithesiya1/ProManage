const mongoose = require('mongoose');
const dns = require('dns');

const connectDB = async (retries = 3) => {
  // Apply fallback DNS upfront if configured, avoiding the first failed attempt
  const fallbackDns = (process.env.DNS_SERVERS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (fallbackDns.length > 0) {
    dns.setServers(fallbackDns);
  }

  for (let i = 0; i < retries; i++) {
    try {
      mongoose.set('strictQuery', false);
      const conn = await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 30000,
        socketTimeoutMS: 45000
      });
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return;
    } catch (error) {
      const isSrvDnsRefused =
        error?.code === 'ECONNREFUSED' && error?.syscall === 'querySrv';

      if (isSrvDnsRefused && fallbackDns.length === 0) {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
      }

      if (i === retries - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
};

module.exports = connectDB;
