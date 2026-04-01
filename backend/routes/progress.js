const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const Progress = require('../models/Progress');
const Subject = require('../models/Subject');
const Task = require('../models/Task');

const router = express.Router();

// @route   GET /api/progress
// @desc    Get all progress records for a user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      subject,
      startDate,
      endDate
    } = req.query;
    
    const query = { user: req.user._id };

    // Build filters
    if (subject) query.subject = subject;
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        query.date.$gte = new Date(startDate);
      }
      if (endDate) {
        query.date.$lte = new Date(endDate);
      }
    }

    const progress = await Progress.find(query)
      .populate('subject', 'name color icon')
      .populate('tasksCompleted.task', 'title type')
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Progress.countDocuments(query);

    res.json({
      success: true,
      progress,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress records'
    });
  }
});

// @route   GET /api/progress/:id
// @desc    Get single progress record
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const progress = await Progress.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    })
      .populate('subject', 'name color icon description')
      .populate('tasksCompleted.task', 'title description type')
      .populate('topicsCovered.resources');

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: 'Progress record not found'
      });
    }

    res.json({
      success: true,
      progress
    });
  } catch (error) {
    console.error('Get progress record error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress record'
    });
  }
});

// @route   POST /api/progress
// @desc    Create new progress record
// @access  Private
router.post('/', protect, [
  body('subject')
    .isMongoId()
    .withMessage('Valid subject ID is required'),
  body('studyTime')
    .isNumeric()
    .withMessage('Study time must be a number')
    .isInt({ min: 1 })
    .withMessage('Study time must be at least 1 minute'),
  body('date')
    .optional()
    .isISO8601()
    .withMessage('Valid date is required'),
  body('productivity.score')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Productivity score must be between 1 and 10'),
  body('productivity.focus')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Focus score must be between 1 and 10'),
  body('productivity.energy')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy score must be between 1 and 10')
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

    const { 
      subject,
      studyTime,
      date,
      topicsCovered,
      tasksCompleted,
      productivity,
      notes,
      sessionData,
      goals,
      milestones
    } = req.body;

    // Verify subject exists and belongs to user
    const subjectDoc = await Subject.findOne({ 
      _id: subject, 
      user: req.user._id 
    });

    if (!subjectDoc) {
      return res.status(400).json({
        success: false,
        message: 'Subject not found or does not belong to user'
      });
    }

    // Validate tasks if provided
    if (tasksCompleted && tasksCompleted.length > 0) {
      for (const taskItem of tasksCompleted) {
        if (taskItem.task) {
          const taskDoc = await Task.findOne({
            _id: taskItem.task,
            user: req.user._id
          });
          if (!taskDoc) {
            return res.status(400).json({
              success: false,
              message: 'Task not found or does not belong to user'
            });
          }
        }
      }
    }

    const progressData = {
      user: req.user._id,
      subject,
      studyTime: parseInt(studyTime),
      date: date ? new Date(date) : new Date(),
      topicsCovered: topicsCovered || [],
      tasksCompleted: tasksCompleted || [],
      productivity: {
        score: productivity?.score || 5,
        focus: productivity?.focus || 5,
        energy: productivity?.energy || 5,
        mood: productivity?.mood || 'neutral'
      },
      notes: notes || {},
      sessionData: sessionData || {},
      goals: goals || [],
      milestones: milestones || []
    };

    const progress = new Progress(progressData);
    
    // Calculate derived values
    progress.calculateProductivityScore();
    progress.updateStreak();
    progress.calculateBurnoutRisk();

    await progress.save();

    // Update subject progress
    subjectDoc.addStudySession(parseInt(studyTime));
    await subjectDoc.save();

    // Populate for response
    await progress.populate('subject', 'name color icon');
    await progress.populate('tasksCompleted.task', 'title type');

    res.status(201).json({
      success: true,
      progress
    });
  } catch (error) {
    console.error('Create progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating progress record'
    });
  }
});

// @route   PUT /api/progress/:id
// @desc    Update progress record
// @access  Private
router.put('/:id', protect, [
  body('studyTime')
    .optional()
    .isNumeric()
    .withMessage('Study time must be a number')
    .isInt({ min: 1 })
    .withMessage('Study time must be at least 1 minute'),
  body('productivity.score')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Productivity score must be between 1 and 10'),
  body('productivity.focus')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Focus score must be between 1 and 10'),
  body('productivity.energy')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy score must be between 1 and 10')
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

    const progress = await Progress.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: 'Progress record not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = [
      'studyTime', 'topicsCovered', 'tasksCompleted', 'productivity', 
      'notes', 'sessionData', 'goals', 'milestones'
    ];
    
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'studyTime') {
          updates[field] = parseInt(req.body[field]);
        } else {
          updates[field] = req.body[field];
        }
      }
    });

    Object.assign(progress, updates);

    // Recalculate derived values
    progress.calculateProductivityScore();
    progress.calculateBurnoutRisk();

    await progress.save();

    // Populate for response
    await progress.populate('subject', 'name color icon');
    await progress.populate('tasksCompleted.task', 'title type');

    res.json({
      success: true,
      progress
    });
  } catch (error) {
    console.error('Update progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating progress record'
    });
  }
});

// @route   DELETE /api/progress/:id
// @desc    Delete progress record
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const progress = await Progress.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: 'Progress record not found'
      });
    }

    await Progress.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'Progress record deleted successfully'
    });
  } catch (error) {
    console.error('Delete progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting progress record'
    });
  }
});

// @route   GET /api/progress/analytics/overview
// @desc    Get progress analytics overview
// @access  Private
router.get('/analytics/overview', protect, async (req, res) => {
  try {
    const userId = req.user._id;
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

    // Get progress data
    const progressData = await Progress.find({
      user: userId,
      date: { $gte: startDate, $lte: now }
    }).populate('subject', 'name color');

    // Calculate analytics
    const totalStudyTime = progressData.reduce((sum, p) => sum + p.studyTime, 0);
    const averageProductivity = progressData.length > 0 
      ? progressData.reduce((sum, p) => sum + p.productivity.score, 0) / progressData.length 
      : 0;
    const averageFocus = progressData.length > 0 
      ? progressData.reduce((sum, p) => sum + p.productivity.focus, 0) / progressData.length 
      : 0;
    const averageEnergy = progressData.length > 0 
      ? progressData.reduce((sum, p) => sum + p.productivity.energy, 0) / progressData.length 
      : 0;

    // Study sessions
    const totalSessions = progressData.length;
    const avgSessionDuration = totalSessions > 0 ? totalStudyTime / totalSessions : 0;

    // Tasks completed
    const tasksCompleted = progressData.reduce((sum, p) => sum + p.tasksCompleted.length, 0);

    // Topics covered
    const topicsCovered = progressData.reduce((sum, p) => sum + p.topicsCovered.length, 0);

    // Mood distribution
    const moodDistribution = progressData.reduce((acc, p) => {
      acc[p.productivity.mood] = (acc[p.productivity.mood] || 0) + 1;
      return acc;
    }, {});

    // Study time by subject
    const studyTimeBySubject = progressData.reduce((acc, p) => {
      const subjectName = p.subject?.name || 'Unknown';
      acc[subjectName] = (acc[subjectName] || 0) + p.studyTime;
      return acc;
    }, {});

    // Burnout risk assessment
    const burnoutRisks = progressData.map(p => p.aiInsights?.burnoutRisk).filter(Boolean);
    const burnoutRiskLevel = burnoutRisks.length > 0 
      ? burnoutRisks.reduce((acc, risk) => {
          if (risk === 'high') return 'high';
          if (risk === 'medium' && acc !== 'high') return 'medium';
          return acc;
        }, 'low')
      : 'low';

    // Streak information
    const currentStreak = progressData.length > 0 
      ? Math.max(...progressData.map(p => p.streak?.current || 0))
      : 0;
    const longestStreak = progressData.length > 0 
      ? Math.max(...progressData.map(p => p.streak?.longest || 0))
      : 0;

    res.json({
      success: true,
      analytics: {
        timeframe,
        totalStudyTime,
        averageProductivity: Math.round(averageProductivity * 10) / 10,
        averageFocus: Math.round(averageFocus * 10) / 10,
        averageEnergy: Math.round(averageEnergy * 10) / 10,
        totalSessions,
        avgSessionDuration: Math.round(avgSessionDuration),
        tasksCompleted,
        topicsCovered,
        moodDistribution,
        studyTimeBySubject,
        burnoutRiskLevel,
        currentStreak,
        longestStreak,
        studyDays: progressData.length
      }
    });
  } catch (error) {
    console.error('Get progress analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress analytics'
    });
  }
});

// @route   GET /api/progress/analytics/trends
// @desc    Get progress trends over time
// @access  Private
router.get('/analytics/trends', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const { timeframe = 'month', granularity = 'daily' } = req.query;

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

    // Aggregate progress data
    const groupFormat = granularity === 'daily' ? '%Y-%m-%d' : 
                       granularity === 'weekly' ? '%Y-%U' : 
                       '%Y-%m';

    const trends = await Progress.aggregate([
      {
        $match: {
          user: userId,
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: groupFormat,
              date: '$date'
            }
          },
          totalStudyTime: { $sum: '$studyTime' },
          avgProductivity: { $avg: '$productivity.score' },
          avgFocus: { $avg: '$productivity.focus' },
          avgEnergy: { $avg: '$productivity.energy' },
          sessions: { $sum: 1 },
          tasksCompleted: { $sum: { $size: '$tasksCompleted' } },
          topicsCovered: { $sum: { $size: '$topicsCovered' } }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    res.json({
      success: true,
      trends,
      timeframe,
      granularity
    });
  } catch (error) {
    console.error('Get progress trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress trends'
    });
  }
});

// @route   GET /api/progress/analytics/subjects
// @desc    Get progress analytics by subject
// @access  Private
router.get('/analytics/subjects', protect, async (req, res) => {
  try {
    const userId = req.user._id;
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

    const subjectAnalytics = await Progress.aggregate([
      {
        $match: {
          user: userId,
          date: { $gte: startDate, $lte: now }
        }
      },
      {
        $group: {
          _id: '$subject',
          totalStudyTime: { $sum: '$studyTime' },
          avgProductivity: { $avg: '$productivity.score' },
          avgFocus: { $avg: '$productivity.focus' },
          avgEnergy: { $avg: '$productivity.energy' },
          sessions: { $sum: 1 },
          tasksCompleted: { $sum: { $size: '$tasksCompleted' } },
          topicsCovered: { $sum: { $size: '$topicsCovered' } },
          lastStudied: { $max: '$date' }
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
          subject: {
            _id: '$subjectInfo._id',
            name: '$subjectInfo.name',
            color: '$subjectInfo.color',
            icon: '$subjectInfo.icon'
          },
          totalStudyTime: 1,
          avgProductivity: { $round: ['$avgProductivity', 1] },
          avgFocus: { $round: ['$avgFocus', 1] },
          avgEnergy: { $round: ['$avgEnergy', 1] },
          sessions: 1,
          tasksCompleted: 1,
          topicsCovered: 1,
          lastStudied: 1
        }
      },
      { $sort: { totalStudyTime: -1 } }
    ]);

    res.json({
      success: true,
      subjectAnalytics,
      timeframe
    });
  } catch (error) {
    console.error('Get subject analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subject analytics'
    });
  }
});

module.exports = router;
