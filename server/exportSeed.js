/**
 * exportSeed.js
 * Run once: node exportSeed.js
 * Reads your current DB and overwrites seed.js with that exact data.
 * After this, `npm run seed` always restores YOUR data.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const dns = require('dns');

dns.setServers(['8.8.8.8', '1.1.1.1']);

const User = require('./models/User');
const Organization = require('./models/Organization');
const Task = require('./models/Task');
const Leave = require('./models/Leave');
const Attendance = require('./models/Attendance');

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 30000 });
  console.log('Connected. Reading current DB...');

  const users = await User.find({}).select('+password').lean();
  const orgs = await Organization.find({}).lean();
  const tasks = await Task.find({}).lean();
  const leaves = await Leave.find({}).lean();

  // Build an _id -> varName map for users
  const userVarMap = {};
  users.forEach((u, i) => {
    userVarMap[u._id.toString()] = `users[${i}]`;
  });

  const orgVarMap = {};
  orgs.forEach((o, i) => {
    orgVarMap[o._id.toString()] = `orgs[${i}]`;
  });

  const lines = [];

  lines.push(`require('dotenv').config();`);
  lines.push(`const mongoose = require('mongoose');`);
  lines.push(`const User = require('./models/User');`);
  lines.push(`const Organization = require('./models/Organization');`);
  lines.push(`const Task = require('./models/Task');`);
  lines.push(`const Leave = require('./models/Leave');`);
  lines.push(`const Attendance = require('./models/Attendance');`);
  lines.push(``);
  lines.push(`const connectDB = async () => {`);
  lines.push(`  const dns = require('dns');`);
  lines.push(`  dns.setServers(['8.8.8.8', '1.1.1.1']);`);
  lines.push(`  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 30000 });`);
  lines.push(`  console.log('MongoDB Connected for seeding...');`);
  lines.push(`};`);
  lines.push(``);
  lines.push(`const seedData = async () => {`);
  lines.push(`  try {`);
  lines.push(`    const force = process.argv.includes('--force');`);
  lines.push(`    const existing = await User.countDocuments();`);
  lines.push(`    if (existing > 0 && !force) {`);
  lines.push(`      console.log('✅ Database already has data. Skipping seed.');`);
  lines.push(`      console.log('   Use --force to wipe and re-seed: npm run seed -- --force');`);
  lines.push(`      return;`);
  lines.push(`    }`);
  lines.push(`    await User.deleteMany({});`);
  lines.push(`    await Organization.deleteMany({});`);
  lines.push(`    await Task.deleteMany({});`);
  lines.push(`    await Leave.deleteMany({});`);
  lines.push(`    await Attendance.deleteMany({});`);
  lines.push(`    console.log('✓ Cleared existing data');`);
  lines.push(``);

  // --- Users (insert with raw hashed passwords via insertMany to skip pre-save hash) ---
  lines.push(`    // Users are inserted with already-hashed passwords (bypasses pre-save hook)`);
  lines.push(`    const users = await User.insertMany([`);
  users.forEach((u, i) => {
    const comma = i < users.length - 1 ? ',' : '';
    lines.push(`      {`);
    lines.push(`        name: ${JSON.stringify(u.name)},`);
    lines.push(`        email: ${JSON.stringify(u.email)},`);
    lines.push(`        mobile: ${JSON.stringify(u.mobile)},`);
    lines.push(`        avatar: ${JSON.stringify(u.avatar || '')},`);
    lines.push(`        password: ${JSON.stringify(u.password)},`);
    lines.push(`        mode: ${JSON.stringify(u.mode)},`);
    lines.push(`        role: ${JSON.stringify(u.role)},`);
    lines.push(`        jobTitle: ${JSON.stringify(u.jobTitle || '')},`);
    lines.push(`        isVerified: ${u.isVerified},`);
    lines.push(`        isActive: ${u.isActive},`);
    lines.push(`        salary: { base: ${u.salary?.base || 0}, bonus: ${u.salary?.bonus || 0} },`);
    lines.push(`        leaveBalance: { casual: ${u.leaveBalance?.casual ?? 12}, sick: ${u.leaveBalance?.sick ?? 12}, unpaid: ${u.leaveBalance?.unpaid ?? 0} },`);
    lines.push(`        organizationId: null,`);
    lines.push(`        managerId: null`);
    lines.push(`      }${comma}`);
  });
  lines.push(`    ]);`);
  lines.push(`    console.log('✓ Created users');`);
  lines.push(``);

  // Build old _id -> new users[i]._id mapping for orgs/tasks/leaves
  // We'll use index-based references
  const userIdToIndex = {};
  users.forEach((u, i) => { userIdToIndex[u._id.toString()] = i; });

  // --- Organizations ---
  lines.push(`    const orgs = await Organization.insertMany([`);
  orgs.forEach((o, i) => {
    const comma = i < orgs.length - 1 ? ',' : '';
    const ownerIdx = userIdToIndex[o.owner?.toString()];
    const ownerRef = ownerIdx !== undefined ? `users[${ownerIdx}]._id` : 'null';
    lines.push(`      { name: ${JSON.stringify(o.name)}, owner: ${ownerRef} }${comma}`);
  });
  lines.push(`    ]);`);
  lines.push(`    console.log('✓ Created organizations');`);
  lines.push(``);

  // Build org _id -> index map
  const orgIdToIndex = {};
  orgs.forEach((o, i) => { orgIdToIndex[o._id.toString()] = i; });

  // --- Update users with correct organizationId ---
  lines.push(`    // Assign organizationId and managerId to users`);
  users.forEach((u, i) => {
    if (u.organizationId) {
      const orgIdx = orgIdToIndex[u.organizationId.toString()];
      if (orgIdx !== undefined) {
        lines.push(`    await User.findByIdAndUpdate(users[${i}]._id, { organizationId: orgs[${orgIdx}]._id });`);
      }
    }
    if (u.managerId) {
      const mgrIdx = userIdToIndex[u.managerId.toString()];
      if (mgrIdx !== undefined) {
        lines.push(`    await User.findByIdAndUpdate(users[${i}]._id, { managerId: users[${mgrIdx}]._id });`);
      }
    }
  });
  lines.push(``);

  // --- Tasks ---
  if (tasks.length > 0) {
    lines.push(`    await Task.insertMany([`);
    tasks.forEach((t, i) => {
      const comma = i < tasks.length - 1 ? ',' : '';
      const assignedIdx = userIdToIndex[t.assignedTo?.toString()];
      const createdIdx = userIdToIndex[t.createdBy?.toString()];
      const orgIdx = t.organizationId ? orgIdToIndex[t.organizationId.toString()] : null;

      const assignedRef = assignedIdx !== undefined ? `users[${assignedIdx}]._id` : 'null';
      const createdRef = createdIdx !== undefined ? `users[${createdIdx}]._id` : 'null';
      const orgRef = orgIdx !== undefined ? `orgs[${orgIdx}]._id` : 'null';

      lines.push(`      {`);
      lines.push(`        title: ${JSON.stringify(t.title)},`);
      lines.push(`        description: ${JSON.stringify(t.description || '')},`);
      lines.push(`        dueDate: new Date(${JSON.stringify(t.dueDate)}),`);
      lines.push(`        dueTime: ${JSON.stringify(t.dueTime || '')},`);
      lines.push(`        priority: ${JSON.stringify(t.priority)},`);
      lines.push(`        status: ${JSON.stringify(t.status)},`);
      lines.push(`        assignedTo: ${assignedRef},`);
      lines.push(`        createdBy: ${createdRef},`);
      lines.push(`        organizationId: ${orgRef}${t.completedAt ? ',' : ''}`);
      if (t.completedAt) lines.push(`        completedAt: new Date(${JSON.stringify(t.completedAt)})`);
      lines.push(`      }${comma}`);
    });
    lines.push(`    ]);`);
    lines.push(`    console.log('✓ Created tasks');`);
    lines.push(``);
  }

  // --- Leaves ---
  if (leaves.length > 0) {
    lines.push(`    await Leave.insertMany([`);
    leaves.forEach((l, i) => {
      const comma = i < leaves.length - 1 ? ',' : '';
      const userIdx = userIdToIndex[l.userId?.toString()];
      const orgIdx = l.organizationId ? orgIdToIndex[l.organizationId.toString()] : null;
      const approvedIdx = l.approvedBy ? userIdToIndex[l.approvedBy.toString()] : null;

      lines.push(`      {`);
      lines.push(`        userId: ${userIdx !== undefined ? `users[${userIdx}]._id` : 'null'},`);
      lines.push(`        organizationId: ${orgIdx !== undefined ? `orgs[${orgIdx}]._id` : 'null'},`);
      lines.push(`        fromDate: new Date(${JSON.stringify(l.fromDate)}),`);
      lines.push(`        toDate: new Date(${JSON.stringify(l.toDate)}),`);
      lines.push(`        type: ${JSON.stringify(l.type)},`);
      lines.push(`        reason: ${JSON.stringify(l.reason || '')},`);
      lines.push(`        status: ${JSON.stringify(l.status)},`);
      lines.push(`        isHalfDay: ${l.isHalfDay},`);
      lines.push(`        isLate: ${l.isLate},`);
      lines.push(`        penaltyApplied: ${l.penaltyApplied},`);
      lines.push(`        unpaidDeduction: ${l.unpaidDeduction || 0},`);
      lines.push(`        approvedBy: ${approvedIdx !== undefined ? `users[${approvedIdx}]._id` : 'null'}`);
      lines.push(`      }${comma}`);
    });
    lines.push(`    ]);`);
    lines.push(`    console.log('✓ Created leaves');`);
    lines.push(``);
  }

  lines.push(`    console.log('\\n✅ SEED COMPLETED SUCCESSFULLY!');`);
  lines.push(`    console.log('\\n🔐 Login Credentials (from your saved data):');`);
  users.forEach(u => {
    lines.push(`    console.log('   ${u.role.padEnd(8)}: ${u.email}');`);
  });
  lines.push(`    console.log('\\n🚀 Ready to use! Start the server with: npm run dev\\n');`);
  lines.push(``);
  lines.push(`  } catch (error) {`);
  lines.push(`    console.error('❌ Seed failed:', error.message);`);
  lines.push(`  } finally {`);
  lines.push(`    mongoose.connection.close();`);
  lines.push(`  }`);
  lines.push(`};`);
  lines.push(``);
  lines.push(`connectDB().then(() => seedData());`);

  const output = lines.join('\n');
  const seedPath = path.join(__dirname, 'seed.js');
  fs.writeFileSync(seedPath, output, 'utf8');

  console.log('✅ seed.js has been updated with your current DB data!');
  console.log('   From now on, `npm run seed` restores YOUR data.');
  await mongoose.connection.close();
};

run().catch(err => {
  console.error('❌ Export failed:', err.message);
  process.exit(1);
});
