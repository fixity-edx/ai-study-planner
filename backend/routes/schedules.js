const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const Schedule = require('../models/Schedule');
const Subject = require('../models/Subject');
const Task = require('../models/Task');

const router = express.Router();

// @route   GET /api/schedules
// @desc    Get all schedules for a user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      type, 
      status,
      subject 
    } = req.query;
    
    const query = { user: req.user._id };

    // Build date range filter
    if (startDate || endDate) {
      query.startTime = {};
      if (startDate) {
        query.startTime.$gte = new Date(startDate);
      }
      if (endDate) {
        query.startTime.$lte = new Date(endDate);
      }
    }

    // Build other filters
    if (type) query.type = type;
    if (status) query.status = status;
    if (subject) query.subject = subject;

    const schedules = await Schedule.find(query)
      .populate('subject', 'name color icon')
      .populate('task', 'title priority')
      .sort({ startTime: 1 });

    res.json({
      success: true,
      schedules
    });
  } catch (error) {
    console.error('Get schedules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching schedules'
    });
  }
});

// @route   GET /api/schedules/calendar/:year/:month
// @desc    Get schedules for calendar view
// @access  Private
router.get('/calendar/:year/:month', protect, async (req, res) => {
  try {
    const { year, month } = req.params;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0); // Last day of month

    const schedules = await Schedule.find({
      user: req.user._id,
      startTime: { $gte: startDate, $lte: endDate }
    })
      .populate('subject', 'name color icon')
      .populate('task', 'title priority')
      .sort({ startTime: 1 });

    res.json({
      success: true,
      schedules,
      month: parseInt(month),
      year: parseInt(year)
    });
  } catch (error) {
    console.error('Get calendar schedules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching calendar schedules'
    });
  }
});

// @route   GET /api/schedules/:id
// @desc    Get single schedule
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const schedule = await Schedule.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    })
      .populate('subject', 'name color icon description')
      .populate('task', 'title description priority')
      .populate('attendees.user', 'name email avatar');

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    res.json({
      success: true,
      schedule
    });
  } catch (error) {
    console.error('Get schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching schedule'
    });
  }
});

// @route   POST /api/schedules
// @desc    Create new schedule
// @access  Private
router.post('/', protect, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('type')
    .isIn(['study', 'break', 'exam', 'assignment', 'review', 'leisure', 'other'])
    .withMessage('Invalid schedule type'),
  body('startTime')
    .isISO8601()
    .withMessage('Valid start time is required'),
  body('endTime')
    .isISO8601()
    .withMessage('Valid end time is required'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority')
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
      title, 
      description, 
      type, 
      subject, 
      task, 
      startTime, 
      endTime, 
      timezone,
      location,
      isOnline,
      meetingUrl,
      priority,
      reminders,
      attendees,
      notes,
      tags,
      color,
      isRecurring,
      recurrencePattern
    } = req.body;

    // Validate subject and task if provided
    if (subject) {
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
    }

    if (task) {
      const taskDoc = await Task.findOne({ 
        _id: task, 
        user: req.user._id 
      });
      if (!taskDoc) {
        return res.status(400).json({
          success: false,
          message: 'Task not found or does not belong to user'
        });
      }
    }

    const scheduleData = {
      title: title.trim(),
      user: req.user._id,
      description,
      type,
      subject,
      task,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      timezone: timezone || 'UTC',
      location,
      isOnline: isOnline || false,
      meetingUrl,
      priority: priority || 'medium',
      reminders: reminders || [],
      attendees: attendees || [],
      notes,
      tags: tags || [],
      color: color || '#3B82F6',
      isRecurring: isRecurring || false,
      recurrencePattern: recurrencePattern || {},
      createdBy: req.user._id
    };

    const schedule = new Schedule(scheduleData);
    await schedule.save();

    // Populate for response
    await schedule.populate('subject', 'name color icon');
    await schedule.populate('task', 'title priority');

    res.status(201).json({
      success: true,
      schedule
    });
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating schedule'
    });
  }
});

// @route   PUT /api/schedules/:id
// @desc    Update schedule
// @access  Private
router.put('/:id', protect, [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('type')
    .optional()
    .isIn(['study', 'break', 'exam', 'assignment', 'review', 'leisure', 'other'])
    .withMessage('Invalid schedule type'),
  body('startTime')
    .optional()
    .isISO8601()
    .withMessage('Valid start time is required'),
  body('endTime')
    .optional()
    .isISO8601()
    .withMessage('Valid end time is required'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority')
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

    const schedule = await Schedule.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'description', 'type', 'subject', 'task', 'startTime', 'endTime',
      'timezone', 'location', 'isOnline', 'meetingUrl', 'priority', 'status',
      'reminders', 'attendees', 'notes', 'tags', 'color', 'isPublic'
    ];
    
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'title') {
          updates[field] = req.body[field].trim();
        } else if (field === 'startTime' || field === 'endTime') {
          updates[field] = new Date(req.body[field]);
        } else {
          updates[field] = req.body[field];
        }
      }
    });

    Object.assign(schedule, updates);
    await schedule.save();

    // Populate for response
    await schedule.populate('subject', 'name color icon');
    await schedule.populate('task', 'title priority');

    res.json({
      success: true,
      schedule
    });
  } catch (error) {
    console.error('Update schedule error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating schedule'
    });
  }
});

// @route   DELETE /api/schedules/:id
// @desc    Delete schedule
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const schedule = await Schedule.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    await Schedule.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'Schedule deleted successfully'
    });
  } catch (error) {
    console.error('Delete schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting schedule'
    });
  }
});

// @route   POST /api/schedules/:id/complete
// @desc    Mark schedule as completed
// @access  Private
router.post('/:id/complete', protect, [
  body('duration')
    .optional()
    .isNumeric()
    .withMessage('Duration must be a number'),
  body('productivity')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Productivity must be between 1 and 10'),
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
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

    const schedule = await Schedule.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    const { duration, productivity, notes, distractions, achievements } = req.body;

    const completionData = {
      actualStartTime: schedule.startTime,
      actualEndTime: new Date(),
      duration: duration || schedule.getDuration(),
      productivity: productivity || 5,
      notes,
      distractions: distractions || [],
      achievements: achievements || []
    };

    schedule.markCompleted(completionData);
    await schedule.save();

    res.json({
      success: true,
      schedule
    });
  } catch (error) {
    console.error('Complete schedule error:', error);
    res.status(500).json({
      success: false,
      message: 'Error completing schedule'
    });
  }
});

// @route   GET /api/schedules/conflicts
// @desc    Check for schedule conflicts
// @access  Private
router.get('/conflicts/check', protect, async (req, res) => {
  try {
    const { startTime, endTime, excludeId } = req.query;

    if (!startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'Start time and end time are required'
      });
    }

    const query = {
      user: req.user._id,
      $or: [
        {
          startTime: { $lt: new Date(endTime) },
          endTime: { $gt: new Date(startTime) }
        }
      ],
      status: { $ne: 'cancelled' }
    };

    if (excludeId) {
      query._id = { $ne: excludeId };
    }

    const conflicts = await Schedule.find(query)
      .populate('subject', 'name color icon')
      .populate('task', 'title');

    res.json({
      success: true,
      conflicts,
      hasConflicts: conflicts.length > 0
    });
  } catch (error) {
    console.error('Check conflicts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking schedule conflicts'
    });
  }
});

// @route   GET /api/schedules/stats/overview
// @desc    Get schedules overview statistics
// @access  Private
router.get('/stats/overview', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const totalSchedules = await Schedule.countDocuments({ user: userId });
    const completedSchedules = await Schedule.countDocuments({ 
      user: userId, 
      status: 'completed' 
    });
    const upcomingSchedules = await Schedule.countDocuments({ 
      user: userId, 
      startTime: { $gt: today },
      status: 'scheduled' 
    });

    // This week's schedules
    const thisWeekSchedules = await Schedule.find({
      user: userId,
      startTime: { $gte: startOfWeek, $lte: endOfWeek }
    });

    // Total study time this week
    const studySchedulesThisWeek = thisWeekSchedules.filter(s => s.type === 'study');
    const totalStudyTimeThisWeek = studySchedulesThisWeek.reduce((sum, s) => 
      sum + s.getDuration(), 0
    );

    // Schedules by type
    const schedulesByType = await Schedule.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    // Average productivity for completed schedules
    const completedSchedulesWithProductivity = await Schedule.find({
      user: userId,
      status: 'completed',
      'completionData.productivity': { $exists: true }
    });

    const avgProductivity = completedSchedulesWithProductivity.length > 0
      ? completedSchedulesWithProductivity.reduce((sum, s) => 
          sum + s.completionData.productivity, 0
        ) / completedSchedulesWithProductivity.length
      : 0;

    res.json({
      success: true,
      stats: {
        totalSchedules,
        completedSchedules,
        upcomingSchedules,
        thisWeekSchedules: thisWeekSchedules.length,
        totalStudyTimeThisWeek,
        avgProductivity: Math.round(avgProductivity * 10) / 10,
        completionRate: totalSchedules > 0 ? Math.round((completedSchedules / totalSchedules) * 100) : 0,
        schedulesByType: schedulesByType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Get schedules stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching schedules statistics'
    });
  }
});

module.exports = router;
