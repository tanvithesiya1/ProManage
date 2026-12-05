const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../models/Task');
const Organization = require('../models/Organization');

const initializeDatabase = async () => {
  try {
    console.log(' Initializing database indexes...');

    // User indexes
    await User.collection.createIndex({ email: 1 }, { unique: true });
    await User.collection.createIndex({ mobile: 1 }, { unique: true }); // FIX 7: enforce mobile uniqueness at DB level
    await User.collection.createIndex({ organizationId: 1 });
    await User.collection.createIndex({ role: 1 });
    await User.collection.createIndex({ managerId: 1 });
    await User.collection.createIndex({ isActive: 1 });

    // Task indexes
    await Task.collection.createIndex({ assignedTo: 1 });
    await Task.collection.createIndex({ createdBy: 1 });
    await Task.collection.createIndex({ organizationId: 1 });
    await Task.collection.createIndex({ status: 1 });
    await Task.collection.createIndex({ priority: 1 });
    await Task.collection.createIndex({ dueDate: 1 });
    await Task.collection.createIndex({ createdAt: -1 });

    // Compound indexes for common queries
    await Task.collection.createIndex({ assignedTo: 1, status: 1 });
    await Task.collection.createIndex({ organizationId: 1, status: 1 });
    await Task.collection.createIndex({ assignedTo: 1, dueDate: 1 });

    // Organization indexes
    await Organization.collection.createIndex({ owner: 1 });

    console.log(' Database indexes created successfully');
  } catch (error) {
    console.error(' Error creating indexes:', error.message);
  }
};

module.exports = initializeDatabase;
