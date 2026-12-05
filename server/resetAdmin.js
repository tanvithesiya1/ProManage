require('dotenv').config();

const connectDB = require('./utils/db');
const ensureAdminUser = require('./utils/ensureAdminUser');

const run = async () => {
  try {
    await connectDB();
    await ensureAdminUser();
    console.log('Admin account reset complete.');
    process.exit(0);
  } catch (error) {
    console.error('Failed to reset admin account:', error);
    process.exit(1);
  }
};

run();
