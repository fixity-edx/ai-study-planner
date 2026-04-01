const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Task = require('../models/Task');
const Progress = require('../models/Progress');
const Schedule = require('../models/Schedule');
const Reminder = require('../models/Reminder');

const router = express.Router();

// All admin routes require admin role
router.use(protect);
router.use(authorize('ADMIN'));

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard statistics
// @access  Private (Admin)
router.get('/dashboard', async (req, res) => {
  try {
    // User statistics
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const students = await User.countDocuments({ role: 'USER' });
    const mentors = await User.countDocuments({ role: 'MENTOR' });
    
    // Recent registrations (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentRegistrations = await User.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Content statistics
    const totalSubjects = await Subject.countDocuments();
    const totalTasks = await Task.countDocuments();
    const totalProgress = await Progress.countDocuments();
    const totalSchedules = await Schedule.countDocuments();
    const totalReminders = await Reminder.countDocuments();

    // Activity statistics
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentlyActiveUsers = await User.countDocuments({
      lastLogin: { $gte: sevenDaysAgo }
    });

    const recentProgress = await Progress.countDocuments({
      date: { $gte: sevenDaysAgo }
    });

    // System health
    const systemHealth = {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development'
    };

    // User growth over time (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const userGrowth = await User.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: '$createdAt'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    // Study activity trends
    const studyTrends = await Progress.aggregate([
      {
        $match: {
          date: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$date'
            }
          },
          totalStudyTime: { $sum: '$studyTime' },
          sessions: { $sum: 1 },
          avgProductivity: { $avg: '$productivity.score' }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      dashboard: {
        users: {
          total: totalUsers,
          active: activeUsers,
          students,
          mentors,
          recentRegistrations,
          recentlyActive: recentlyActiveUsers,
          activationRate: totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0
        },
        content: {
          subjects: totalSubjects,
          tasks: totalTasks,
          progress: totalProgress,
          schedules: totalSchedules,
          reminders: totalReminders
        },
        activity: {
          recentProgress,
          studyTrends
        },
        systemHealth,
        userGrowth
      }
    });
  } catch (error) {
    console.error('Get admin dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching admin dashboard'
    });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users with detailed information
// @access  Private (Admin)
router.get('/users', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      role, 
      isActive,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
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

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const users = await User.find(query)
      .select('-password')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    // Get additional stats for each user
    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const stats = await getUserDetailedStats(user._id);
        return {
          ...user.toObject(),
          stats
        };
      })
    );

    res.json({
      success: true,
      users: usersWithStats,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// @route   GET /api/admin/content
// @desc    Get content overview and statistics
// @access  Private (Admin)
router.get('/content', async (req, res) => {
  try {
    // Subject statistics
    const subjectStats = await Subject.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } },
          avgCompletion: { $avg: '$progress.completionPercentage' }
        }
      }
    ]);

    // Task statistics
    const taskStats = await Task.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Progress statistics
    const progressStats = await Progress.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          totalStudyTime: { $sum: '$studyTime' },
          avgProductivity: { $avg: '$productivity.score' },
          avgFocus: { $avg: '$productivity.focus' },
          avgEnergy: { $avg: '$productivity.energy' }
        }
      }
    ]);

    // Schedule statistics
    const scheduleStats = await Schedule.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);

    // Reminder statistics
    const reminderStats = await Reminder.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Recent activity
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentActivity = {
      newSubjects: await Subject.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      newTasks: await Task.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      newProgress: await Progress.countDocuments({ date: { $gte: sevenDaysAgo } }),
      newSchedules: await Schedule.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      newReminders: await Reminder.countDocuments({ createdAt: { $gte: sevenDaysAgo } })
    };

    res.json({
      success: true,
      content: {
        subjects: subjectStats[0] || { total: 0, active: 0, avgCompletion: 0 },
        tasks: taskStats.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        progress: progressStats[0] || { 
          total: 0, totalStudyTime: 0, avgProductivity: 0, avgFocus: 0, avgEnergy: 0 
        },
        schedules: scheduleStats.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        reminders: reminderStats.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        recentActivity
      }
    });
  } catch (error) {
    console.error('Get admin content error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching content statistics'
    });
  }
});

// @route   GET /api/admin/analytics
// @desc    Get system analytics and insights
// @access  Private (Admin)
router.get('/analytics', async (req, res) => {
  try {
    const { timeframe = 'month' } = req.query;

    // Calculate date range
    const now = new Date();
    const startDate = new Date();
    
    switch (timeframe) {
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
    }

    // User engagement analytics
    const userEngagement = await Progress.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $group: {
          _id: '$user',
          totalStudyTime: { $sum: '$studyTime' },
          sessions: { $sum: 1 },
          avgProductivity: { $avg: '$productivity.score' },
          lastActive: { $max: '$date' }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      {
        $unwind: '$userInfo'
      },
      {
        $project: {
          userName: '$userInfo.name',
          userEmail: '$userInfo.email',
          userRole: '$userInfo.role',
          totalStudyTime: 1,
          sessions: 1,
          avgProductivity: { $round: ['$avgProductivity', 1] },
          lastActive: 1
        }
      },
      { $sort: { totalStudyTime: -1 } },
      { $limit: 50 }
    ]);

    // Subject popularity
    const subjectPopularity = await Progress.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $group: {
          _id: '$subject',
          totalStudyTime: { $sum: '$studyTime' },
          sessions: { $sum: 1 },
          uniqueUsers: { $addToSet: '$user' }
        }
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id',
          foreignField: '_id',
          as: 'subjectInfo'
        }
      },
      {
        $unwind: '$subjectInfo'
      },
      {
        $project: {
          subjectName: '$subjectInfo.name',
          totalStudyTime: 1,
          sessions: 1,
          uniqueUsers: { $size: '$uniqueUsers' }
        }
      },
      { $sort: { totalStudyTime: -1 } }
    ]);

    // Platform usage trends
    const usageTrends = await Progress.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$date'
            }
          },
          activeUsers: { $addToSet: '$user' },
          totalStudyTime: { $sum: '$studyTime' },
          sessions: { $sum: 1 },
          avgProductivity: { $avg: '$productivity.score' }
        }
      },
      {
        $project: {
          date: '$_id',
          activeUsers: { $size: '$activeUsers' },
          totalStudyTime: 1,
          sessions: 1,
          avgProductivity: { $round: ['$avgProductivity', 1] }
        }
      },
      { $sort: { date: 1 } }
    ]);

    // Performance distribution
    const performanceDistribution = await Progress.aggregate([
      {
        $match: {
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $bucket: {
          groupBy: '$productivity.score',
          boundaries: [1, 3, 5, 7, 9, 10],
          default: 'other',
          output: {
            count: { $sum: 1 },
            avgStudyTime: { $avg: '$studyTime' }
          }
        }
      }
    ]);

    res.json({
      success: true,
      analytics: {
        timeframe,
        userEngagement,
        subjectPopularity,
        usageTrends,
        performanceDistribution
      }
    });
  } catch (error) {
    console.error('Get admin analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching analytics'
    });
  }
});

// @route   POST /api/admin/notifications
// @desc    Send system notifications to users
// @access  Private (Admin)
router.post('/notifications', [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('message')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters'),
  body('targetAudience')
    .isIn(['all', 'students', 'mentors', 'active'])
    .withMessage('Invalid target audience')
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

    const { title, message, targetAudience } = req.body;

    // Build user query based on target audience
    let userQuery = {};
    switch (targetAudience) {
      case 'students':
        userQuery.role = 'USER';
        break;
      case 'mentors':
        userQuery.role = 'MENTOR';
        break;
      case 'active':
        userQuery.isActive = true;
        break;
      // 'all' doesn't need any filter
    }

    const targetUsers = await User.find(userQuery).select('_id email');

    // Here you would implement actual notification sending
    // For now, we'll just return the count of users who would receive it
    const notificationData = {
      title,
      message,
      targetAudience,
      recipientCount: targetUsers.length,
      sentAt: new Date(),
      sentBy: req.user._id
    };

    // In a real implementation, you would:
    // 1. Store notifications in a notifications collection
    // 2. Send email notifications
    // 3. Send push notifications
    // 4. Create in-app notifications

    res.json({
      success: true,
      message: `Notification prepared for ${targetUsers.length} users`,
      notification: notificationData
    });
  } catch (error) {
    console.error('Send admin notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending notifications'
    });
  }
});

// @route   GET /api/admin/system/health
// @desc    Get system health and performance metrics
// @access  Private (Admin)
router.get('/system/health', async (req, res) => {
  try {
    const systemHealth = {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      nodeVersion: process.version,
      platform: process.platform,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date()
    };

    // Database health check
    const dbHealth = {
      connected: true, // Would check actual MongoDB connection
      collections: {
        users: await User.countDocuments(),
        subjects: await Subject.countDocuments(),
        tasks: await Task.countDocuments(),
        progress: await Progress.countDocuments(),
        schedules: await Schedule.countDocuments(),
        reminders: await Reminder.countDocuments()
      }
    };

    // API performance metrics (would integrate with monitoring service)
    const apiMetrics = {
      responseTime: '45ms', // Example
      errorRate: '0.2%',
      requestsPerMinute: '150'
    };

    res.json({
      success: true,
      systemHealth: {
        ...systemHealth,
        database: dbHealth,
        api: apiMetrics
      }
    });
  } catch (error) {
    console.error('Get system health error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching system health'
    });
  }
});

// Helper function to get detailed user statistics
const getUserDetailedStats = async (userId) => {
  try {
    const subjects = await Subject.countDocuments({ user: userId });
    const tasks = await Task.countDocuments({ user: userId });
    const completedTasks = await Task.countDocuments({ 
      user: userId, 
      status: 'completed' 
    });
    const progress = await Progress.countDocuments({ user: userId });
    const schedules = await Schedule.countDocuments({ user: userId });
    const reminders = await Reminder.countDocuments({ user: userId });

    // Study time in last 30 days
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
      schedules,
      reminders,
      totalStudyTime,
      avgProductivity: Math.round(avgProductivity * 10) / 10,
      studySessions: recentProgress.length
    };
  } catch (error) {
    console.error('Get user detailed stats error:', error);
    return {};
  }
};

module.exports = router;
