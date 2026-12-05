const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Organization = require('../models/Organization');
const constants = require('../config/constants');
const emailPattern = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

const removeUploadedFile = (filePath) => {
  if (!filePath) return;

  fs.promises.unlink(filePath).catch(() => {});
};

const removeExistingAvatar = (avatarPath) => {
  if (!avatarPath || !avatarPath.startsWith('/uploads/')) return;

  const normalizedPath = avatarPath.replace(/^\/+/, '');
  const absolutePath = path.join(__dirname, '..', normalizedPath);
  removeUploadedFile(absolutePath);
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('organizationId', 'name');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const userObj = user.toObject();
    res.json({ success: true, user: { ...userObj, id: userObj._id } });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name, mobile, email, currentPassword, avatarData } = req.body;
    const uploadedAvatar = req.file;
    const normalizedEmail = email?.toLowerCase().trim();

    if (uploadedAvatar && !uploadedAvatar.mimetype.startsWith('image/')) {
      removeUploadedFile(uploadedAvatar.path);
      return res.status(400).json({ message: 'Only image files can be used as profile photos' });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      if (uploadedAvatar) {
        removeUploadedFile(uploadedAvatar.path);
      }
      return res.status(404).json({ message: 'User not found' });
    }

    const isCurrentPasswordCorrect = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordCorrect) {
      if (uploadedAvatar) {
        removeUploadedFile(uploadedAvatar.path);
      }
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    if (normalizedEmail && !emailPattern.test(normalizedEmail)) {
      if (uploadedAvatar) {
        removeUploadedFile(uploadedAvatar.path);
      }
      return res.status(400).json({ message: 'Invalid email address' });
    }

    if (normalizedEmail && normalizedEmail !== user.email) {
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        if (uploadedAvatar) {
          removeUploadedFile(uploadedAvatar.path);
        }
        return res.status(400).json({ message: 'Email already in use' });
      }
      user.email = normalizedEmail;
    }

    if (mobile && mobile !== user.mobile) {
      const existingMobileUser = await User.findOne({ mobile });
      if (existingMobileUser) {
        if (uploadedAvatar) {
          removeUploadedFile(uploadedAvatar.path);
        }
        return res.status(400).json({ message: 'Mobile number already in use' });
      }
      user.mobile = mobile;
    }

    if (name) user.name = name;
    if (uploadedAvatar) {
      removeExistingAvatar(user.avatar);
      user.avatar = `/uploads/${uploadedAvatar.filename}`;
    } else if (avatarData) {
      removeExistingAvatar(user.avatar);
      user.avatar = avatarData;
    }

    await user.save();
    await user.populate('organizationId', 'name');

    res.json({ success: true, user });
  } catch (error) {
    if (req.file?.path) {
      removeUploadedFile(req.file.path);
    }
    res.status(500).json({ message: error.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!constants.PASSWORD_REGEX.test(newPassword)) {
      return res.status(400).json({ message: constants.PASSWORD_ERROR_MESSAGE });
    }
    
    const isCurrentPasswordCorrect = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordCorrect) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getOrganizationUsers = async (req, res) => {
  try {
    if (!req.user.organizationId) {
      return res.status(400).json({ message: 'User not part of any organization' });
    }

    const baseQuery = { 
      organizationId: req.user.organizationId,
      isActive: true 
    };

    const users = req.user.role === 'manager'
      ? await User.find({
          ...baseQuery,
          $or: [
            { _id: req.user.id },
            { managerId: req.user.id }
          ]
        }).select('-password')
      : await User.find(baseQuery).select('-password');

    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAdminDirectory = async (req, res) => {
  try {
    const organizations = await Organization.find({})
      .populate({
        path: 'owner',
        select: 'name email mobile avatar role mode isVerified createdAt jobTitle organizationId'
      })
      .sort({ createdAt: -1 })
      .lean();

    const organizationIds = organizations.map((organization) => organization._id);

    const organizationUsers = organizationIds.length > 0
      ? await User.find({
          organizationId: { $in: organizationIds },
          isActive: true
        })
          .select('name email mobile avatar role mode isVerified createdAt jobTitle organizationId')
          .lean()
      : [];

    const memberStatsByOrganization = organizationUsers.reduce((acc, targetUser) => {
      const key = String(targetUser.organizationId);
      if (!acc[key]) {
        acc[key] = {
          totalMembers: 0,
          managers: 0,
          employees: 0
        };
      }

      acc[key].totalMembers += 1;
      if (targetUser.role === 'manager') acc[key].managers += 1;
      if (targetUser.role === 'employee') acc[key].employees += 1;
      return acc;
    }, {});

    const membersByOrganization = organizationUsers.reduce((acc, targetUser) => {
      const key = String(targetUser.organizationId);
      if (!acc[key]) {
        acc[key] = [];
      }

      acc[key].push({
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        mobile: targetUser.mobile,
        avatar: targetUser.avatar || '',
        role: targetUser.role,
        mode: targetUser.mode,
        isVerified: targetUser.isVerified,
        createdAt: targetUser.createdAt,
        jobTitle: targetUser.jobTitle || ''
      });

      return acc;
    }, {});

    const organizationSummaries = organizations.map((organization) => {
      const key = String(organization._id);
      const stats = memberStatsByOrganization[key] || {
        totalMembers: organization.owner ? 1 : 0,
        managers: 0,
        employees: 0
      };

      return {
        _id: organization._id,
        name: organization.name,
        createdAt: organization.createdAt,
        boss: organization.owner
          ? {
              _id: organization.owner._id,
              name: organization.owner.name,
              email: organization.owner.email,
              mobile: organization.owner.mobile,
              avatar: organization.owner.avatar || '',
              role: organization.owner.role,
              mode: organization.owner.mode,
              isVerified: organization.owner.isVerified,
              createdAt: organization.owner.createdAt,
              jobTitle: organization.owner.jobTitle || ''
            }
          : null,
        stats,
        members: (membersByOrganization[key] || [])
          .filter((member) => member.role !== 'boss')
          .sort((a, b) => {
            const roleOrder = { manager: 0, employee: 1 };
            return (roleOrder[a.role] ?? 99) - (roleOrder[b.role] ?? 99)
              || a.name.localeCompare(b.name);
          })
      };
    });

    const personalUsers = await User.find({
      mode: 'personal',
      isActive: true
    })
      .select('name email mobile avatar role mode isVerified createdAt jobTitle')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      organizations: organizationSummaries,
      personalUsers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const updatePayload = role === 'manager'
      ? { role, managerId: null }
      : { role };

    const user = await User.findOneAndUpdate(
      { 
        _id: id, 
        organizationId: req.user.organizationId,
        role: { $ne: 'boss' } // Cannot change boss role
      },
      updatePayload,
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found or cannot modify boss role' });
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateUserManager = async (req, res) => {
  try {
    const { id } = req.params;
    const { managerId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    if (!req.user.organizationId) {
      return res.status(400).json({ message: 'User not part of any organization' });
    }

    let resolvedManagerId = null;
    if (managerId) {
      if (!mongoose.Types.ObjectId.isValid(managerId)) {
        return res.status(400).json({ message: 'Invalid manager ID' });
      }
      const manager = await User.findOne({
        _id: managerId,
        organizationId: req.user.organizationId,
        role: 'manager',
        isActive: true
      });
      if (!manager) {
        return res.status(400).json({ message: 'Manager not found in your organization' });
      }
      resolvedManagerId = manager._id;
    }

    const updated = await User.findOneAndUpdate(
      { 
        _id: id,
        organizationId: req.user.organizationId,
        role: 'employee',
        isActive: true
      },
      { managerId: resolvedManagerId },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updated) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    res.json({ success: true, user: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createOrganizationUser = async (req, res) => {
  try {
    const { name, email, mobile, password, role, managerId, jobTitle, baseSalary } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();

    if (!req.user.organizationId) {
      return res.status(400).json({ message: 'User not part of any organization' });
    }

    if (!emailPattern.test(normalizedEmail || '')) {
      return res.status(400).json({ message: 'Invalid email address' });
    }

    if (!constants.PASSWORD_REGEX.test(password)) {
      return res.status(400).json({ message: constants.PASSWORD_ERROR_MESSAGE });
    }

    if (!['manager', 'employee'].includes(role)) {
      return res.status(400).json({ message: 'Role must be manager or employee' });
    }

    if (managerId && !mongoose.Types.ObjectId.isValid(managerId)) {
      return res.status(400).json({ message: 'Invalid manager ID' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const existingMobileUser = await User.findOne({ mobile });
    if (existingMobileUser) {
      return res.status(400).json({ message: 'User already exists with this mobile number' });
    }

    let resolvedRole = role;
    let resolvedManagerId = null;

    if (req.user.role === 'manager') {
      resolvedRole = 'employee';
      resolvedManagerId = req.user.id;
    } else if (role === 'employee') {
      if (!managerId) {
        return res.status(400).json({ message: 'Manager is required for employees' });
      }
      const manager = await User.findOne({
        _id: managerId,
        organizationId: req.user.organizationId,
        role: 'manager',
        isActive: true
      });
      if (!manager) {
        return res.status(400).json({ message: 'Manager not found in your organization' });
      }
      resolvedManagerId = manager._id;
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      mobile,
      password,
      mode: 'organization',
      role: resolvedRole,
      organizationId: req.user.organizationId,
      managerId: resolvedManagerId,
      isVerified: true,
      jobTitle: jobTitle?.trim() || '',
      salary: { base: Number(baseSalary) > 0 ? Number(baseSalary) : 0 }
    });

    res.status(201).json({ success: true, user });
  } catch (error) {
    if (error?.code === 11000) {
      if (error.keyPattern?.email) {
        return res.status(400).json({ message: 'User already exists with this email' });
      }
      if (error.keyPattern?.mobile) {
        return res.status(400).json({ message: 'User already exists with this mobile number' });
      }
    }
    res.status(500).json({ message: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const user = await User.findOneAndUpdate(
      { 
        _id: id, 
        organizationId: req.user.organizationId,
        role: { $ne: 'boss' } // Cannot delete boss
      },
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found or cannot delete boss' });
    }

    res.json({ success: true, message: 'User deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateUserSalary = async (req, res) => {
  try {
    const { id } = req.params;
    const { base } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const parsedBase = Number(base);
    if (!Number.isFinite(parsedBase) || parsedBase < 0) {
      return res.status(400).json({ message: 'Base salary must be a non-negative number' });
    }

    let query = { _id: id };
    if (req.user.role === 'boss') {
      query = { _id: id, organizationId: req.user.organizationId };
    }

    const user = await User.findOneAndUpdate(query, { $set: { 'salary.base': parsedBase } }, { new: true, runValidators: true })
      .select('name email role salary');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getMe,
  updateProfile,
  changePassword,
  getOrganizationUsers,
  getAdminDirectory,
  createOrganizationUser,
  updateUserRole,
  updateUserManager,
  deleteUser,
  updateUserSalary
};
