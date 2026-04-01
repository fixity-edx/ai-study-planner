const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Progress = require('../models/Progress');
const Subject = require('../models/Subject');
const Task = require('../models/Task');

const router = express.Router();

// @route   GET /api/users
// @desc    Get all users (admin/mentor only)
// @access  Private (Admin/Mentor)
router.get('/', protect, authorize('ADMIN', 'MENTOR'), async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      role, 
      search,
      isActive
    } = req.query;
    
    const query = {};

    // Build filters
    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    // Mentors can only see students
    if (req.user.role === 'MENTOR') {
      query.role = 'USER';
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get single user profile
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const requestingUser = req.user;

    // Users can only view their own profile, mentors can view their students, admins can view all
    let query = { _id: id };
    
    if (requestingUser.role === 'USER' && id !== requestingUser._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (requestingUser.role === 'MENTOR') {
      // Check if this user is a student of the mentor
      const mentorUser = await User.findById(requestingUser._id);
      if (!mentorUser.mentorInfo.students.includes(id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
    }

    const user = await User.findOne(query).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get additional user statistics
    const stats = await getUserStats(id);

    res.json({
      success: true,
      user: user.getProfile(),
      stats
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user'
    });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user (admin only)
// @access  Private (Admin)
router.put('/:id', protect, authorize('ADMIN'), [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('role')
    .optional()
    .isIn(['USER', 'MENTOR', 'ADMIN'])
    .withMessage('Invalid role'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['name', 'email', 'role', 'isActive', 'profile', 'settings'];
    const updates = {};

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Check for duplicate email if updating email
    if (updates.email && updates.email !== user.email) {
      const existingUser = await User.findOne({ 
        email: updates.email,
        _id: { $ne: req.params.id }
      });

      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    Object.assign(user, updates);
    await user.save();

    res.json({
      success: true,
      user: user.getProfile()
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user'
    });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete user (admin only)
// @access  Private (Admin)
router.delete('/:id', protect, authorize('ADMIN'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deleting themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete your own account'
      });
    }

    await User.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user'
    });
  }
});

// @route   POST /api/users/:id/deactivate
// @desc    Deactivate user (admin only)
// @access  Private (Admin)
router.post('/:id/deactivate', protect, authorize('ADMIN'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deactivating themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot deactivate your own account'
      });
    }

    user.isActive = false;
    await user.save();

    res.json({
      success: true,
      message: 'User deactivated successfully'
    });
  } catch (error) {
    console.error('Deactivate user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deactivating user'
    });
  }
});

// @route   POST /api/users/:id/activate
// @desc    Activate user (admin only)
// @access  Private (Admin)
router.post('/:id/activate', protect, authorize('ADMIN'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isActive = true;
    await user.save();

    res.json({
      success: true,
      message: 'User activated successfully'
    });
  } catch (error) {
    console.error('Activate user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error activating user'
    });
  }
});

// @route   GET /api/users/stats/overview
// @desc    Get users overview statistics (admin/mentor only)
// @access  Private (Admin/Mentor)
router.get('/stats/overview', protect, authorize('ADMIN', 'MENTOR'), async (req, res) => {
  try {
    const userId = req.user._id;
    let baseQuery = {};

    // Mentors can only see stats for their students
    if (req.user.role === 'MENTOR') {
      const mentorUser = await User.findById(userId);
      const studentIds = mentorUser.mentorInfo.students;
      baseQuery._id = { $in: studentIds };
    }

    const totalUsers = await User.countDocuments(baseQuery);
    const activeUsers = await User.countDocuments({ ...baseQuery, isActive: true });
    const students = await User.countDocuments({ ...baseQuery, role: 'USER' });
    const mentors = await User.countDocuments({ ...baseQuery, role: 'MENTOR' });

    // Users by role
    const usersByRole = await User.aggregate([
      { $match: baseQuery },
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);

    // Recent registrations
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentRegistrations = await User.countDocuments({
      ...baseQuery,
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Active users in last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentlyActive = await User.countDocuments({
      ...baseQuery,
      lastLogin: { $gte: sevenDaysAgo }
    });

    res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        students,
        mentors,
        recentRegistrations,
        recentlyActive,
        usersByRole: usersByRole.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        activationRate: totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get users stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users statistics'
    });
  }
});

// @route   GET /api/users/:id/performance
// @desc    Get user performance summary (mentor/admin only)
// @access  Private (Mentor/Admin)
router.get('/:id/performance', protect, authorize('MENTOR', 'ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const requestingUser = req.user;

    // Check permissions
    if (requestingUser.role === 'MENTOR') {
      const mentorUser = await User.findById(requestingUser._id);
      if (!mentorUser.mentorInfo.students.includes(id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
    }

    // Get user's progress data
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const progressData = await Progress.find({
      user: id,
      date: { $gte: thirtyDaysAgo }
    }).populate('subject', 'name color');

    const subjects = await Subject.find({ user: id });
    const tasks = await Task.find({ user: id });

    // Calculate performance metrics
    const totalStudyTime = progressData.reduce((sum, p) => sum + p.studyTime, 0);
    const averageProductivity = progressData.length > 0 
      ? progressData.reduce((sum, p) => sum + p.productivity.score, 0) / progressData.length 
      : 0;
    const totalSessions = progressData.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const totalTasks = tasks.length;

    // Subject performance
    const subjectPerformance = progressData.reduce((acc, p) => {
      const subjectName = p.subject?.name || 'Unknown';
      if (!acc[subjectName]) {
        acc[subjectName] = {
          studyTime: 0,
          sessions: 0,
          avgProductivity: 0,
          productivitySum: 0
        };
      }
      acc[subjectName].studyTime += p.studyTime;
      acc[subjectName].sessions += 1;
      acc[subjectName].productivitySum += p.productivity.score;
      return acc;
    }, {});

    // Calculate averages for each subject
    Object.keys(subjectPerformance).forEach(subject => {
      const data = subjectPerformance[subject];
      data.avgProductivity = data.productivitySum / data.sessions;
      delete data.productivitySum;
    });

    // Recent trends
    const weeklyProgress = await Progress.aggregate([
      {
        $match: {
          user: mongoose.Types.ObjectId(id),
          date: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%U', date: '$date' } },
          totalStudyTime: { $sum: '$studyTime' },
          avgProductivity: { $avg: '$productivity.score' },
          sessions: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      performance: {
        totalStudyTime,
        averageProductivity: Math.round(averageProductivity * 10) / 10,
        totalSessions,
        completedTasks,
        totalTasks,
        taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        subjectPerformance,
        weeklyProgress,
        subjectsCount: subjects.length,
        activeSubjects: subjects.filter(s => s.isActive).length
      }
    });
  } catch (error) {
    console.error('Get user performance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user performance'
    });
  }
});

// Helper function to get user statistics
const getUserStats = async (userId) => {
  try {
    const subjects = await Subject.countDocuments({ user: userId });
    const tasks = await Task.countDocuments({ user: userId });
    const completedTasks = await Task.countDocuments({ 
      user: userId, 
      status: 'completed' 
    });
    const progress = await Progress.countDocuments({ user: userId });
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentProgress = await Progress.find({
      user: userId,
      date: { $gte: thirtyDaysAgo }
    });
    
    const totalStudyTime = recentProgress.reduce((sum, p) => sum + p.studyTime, 0);
    const avgProductivity = recentProgress.length > 0 
      ? recentProgress.reduce((sum, p) => sum + p.productivity.score, 0) / recentProgress.length 
      : 0;

    return {
      subjects,
      tasks,
      completedTasks,
      taskCompletionRate: tasks > 0 ? Math.round((completedTasks / tasks) * 100) : 0,
      progress,
      totalStudyTime,
      avgProductivity: Math.round(avgProductivity * 10) / 10,
      studySessions: recentProgress.length
    };
  } catch (error) {
    console.error('Get user stats error:', error);
    return {};
  }
};

module.exports = router;
