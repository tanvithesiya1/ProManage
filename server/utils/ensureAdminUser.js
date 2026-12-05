const User = require('../models/User');

const ensureAdminUser = async () => {
  // FIX 4: Do not create admin with hardcoded defaults if env vars are missing.
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.warn('[WARN] ADMIN_EMAIL or ADMIN_PASSWORD not set. Skipping admin account creation.');
    return;
  }

  const adminEmail = process.env.ADMIN_EMAIL.toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || 'System Admin';
  const adminMobile = process.env.ADMIN_MOBILE;

  if (!adminMobile) {
    console.warn('[WARN] ADMIN_MOBILE not set. Skipping admin account creation.');
    return;
  }

  // Reuse an existing record when either the configured email or mobile already
  // exists so startup does not fail on unique index conflicts.
  const existingAdmin = await User.findOne({
    $or: [{ email: adminEmail }, { mobile: adminMobile }]
  }).select('+password');

  if (existingAdmin) {
    existingAdmin.name = adminName;
    existingAdmin.email = adminEmail;
    existingAdmin.mobile = adminMobile;
    existingAdmin.password = adminPassword;
    existingAdmin.role = 'admin';
    existingAdmin.mode = 'personal';
    existingAdmin.organizationId = null;
    existingAdmin.managerId = null;
    existingAdmin.isActive = true;
    existingAdmin.isVerified = true;
    existingAdmin.loginAttempts = 0;
    existingAdmin.lockUntil = null;
    await existingAdmin.save();
    console.log(`Admin account ensured: ${adminEmail}`);
    return;
  }

  await User.create({
    name: adminName,
    email: adminEmail,
    mobile: adminMobile,
    password: adminPassword,
    mode: 'personal',
    role: 'admin',
    organizationId: null,
    managerId: null,
    isActive: true,
    isVerified: true
  });

  console.log(`Admin account created: ${adminEmail}`);
};

module.exports = ensureAdminUser;
