const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const Reminder = require('../models/Reminder');
const Task = require('../models/Task');
const Schedule = require('../models/Schedule');
const Subject = require('../models/Subject');

const router = express.Router();

// @route   GET /api/reminders
// @desc    Get all reminders for a user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status, 
      type, 
      priority,
      upcoming
    } = req.query;
    
    const query = { user: req.user._id };

    // Build filters
    if (status) query.status = status;
    if (type) query.type = type;
    if (priority) query.priority = priority;
    
    if (upcoming === 'true') {
      query.scheduledTime = { $gte: new Date() };
      query.status = 'pending';
    }

    const reminders = await Reminder.find(query)
      .populate('relatedEntity.entityId', 'title name')
      .sort({ scheduledTime: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Reminder.countDocuments(query);

    res.json({
      success: true,
      reminders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get reminders error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reminders'
    });
  }
});

// @route   GET /api/reminders/:id
// @desc    Get single reminder
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    }).populate('relatedEntity.entityId');

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Get reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reminder'
    });
  }
});

// @route   POST /api/reminders
// @desc    Create new reminder
// @access  Private
router.post('/', protect, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('message')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be between 1 and 500 characters'),
  body('type')
    .optional()
    .isIn(['study', 'break', 'deadline', 'exam', 'assignment', 'goal', 'custom'])
    .withMessage('Invalid reminder type'),
  body('scheduledTime')
    .isISO8601()
    .withMessage('Valid scheduled time is required'),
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
      message, 
      type, 
      scheduledTime, 
      timezone,
      isRecurring,
      recurrencePattern,
      relatedEntity,
      priority,
      deliveryMethods,
      metadata
    } = req.body;

    // Validate related entity if provided
    if (relatedEntity && relatedEntity.entityType !== 'none') {
      let entityDoc;
      switch (relatedEntity.entityType) {
        case 'Task':
          entityDoc = await Task.findOne({ 
            _id: relatedEntity.entityId, 
            user: req.user._id 
          });
          break;
        case 'Schedule':
          entityDoc = await Schedule.findOne({ 
            _id: relatedEntity.entityId, 
            user: req.user._id 
          });
          break;
        case 'Subject':
          entityDoc = await Subject.findOne({ 
            _id: relatedEntity.entityId, 
            user: req.user._id 
          });
          break;
      }

      if (!entityDoc) {
        return res.status(400).json({
          success: false,
          message: 'Related entity not found or does not belong to user'
        });
      }
    }

    const reminderData = {
      title: title.trim(),
      user: req.user._id,
      message: message.trim(),
      type: type || 'custom',
      scheduledTime: new Date(scheduledTime),
      timezone: timezone || 'UTC',
      isRecurring: isRecurring || false,
      recurrencePattern: recurrencePattern || {
        type: 'once',
        interval: 1
      },
      relatedEntity: relatedEntity || {
        entityType: 'none'
      },
      priority: priority || 'medium',
      deliveryMethods: deliveryMethods || [
        { type: 'notification', enabled: true, sent: false }
      ],
      metadata: metadata || {},
      isActive: true
    };

    // Calculate next trigger for recurring reminders
    if (isRecurring) {
      const reminder = new Reminder(reminderData);
      const nextTrigger = reminder.calculateNextTrigger();
      if (nextTrigger) {
        reminderData.nextTrigger = nextTrigger;
      }
    }

    const reminder = new Reminder(reminderData);
    await reminder.save();

    // Populate related entity for response
    await reminder.populate('relatedEntity.entityId');

    res.status(201).json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Create reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating reminder'
    });
  }
});

// @route   PUT /api/reminders/:id
// @desc    Update reminder
// @access  Private
router.put('/:id', protect, [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('message')
    .optional()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be between 1 and 500 characters'),
  body('scheduledTime')
    .optional()
    .isISO8601()
    .withMessage('Valid scheduled time is required'),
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

    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'message', 'type', 'scheduledTime', 'timezone', 'priority',
      'isRecurring', 'recurrencePattern', 'relatedEntity', 'isActive',
      'deliveryMethods', 'metadata'
    ];
    
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'title' || field === 'message') {
          updates[field] = req.body[field].trim();
        } else if (field === 'scheduledTime') {
          updates[field] = new Date(req.body[field]);
        } else {
          updates[field] = req.body[field];
        }
      }
    });

    Object.assign(reminder, updates);

    // Recalculate next trigger for recurring reminders
    if (reminder.isRecurring) {
      const nextTrigger = reminder.calculateNextTrigger();
      reminder.nextTrigger = nextTrigger;
    }

    await reminder.save();

    // Populate related entity for response
    await reminder.populate('relatedEntity.entityId');

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Update reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating reminder'
    });
  }
});

// @route   DELETE /api/reminders/:id
// @desc    Delete reminder
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    await Reminder.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'Reminder deleted successfully'
    });
  } catch (error) {
    console.error('Delete reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting reminder'
    });
  }
});

// @route   POST /api/reminders/:id/acknowledge
// @desc    Acknowledge reminder
// @access  Private
router.post('/:id/acknowledge', protect, [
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

    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    const { notes } = req.body;
    reminder.acknowledge(notes);
    await reminder.save();

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Acknowledge reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error acknowledging reminder'
    });
  }
});

// @route   POST /api/reminders/:id/dismiss
// @desc    Dismiss reminder
// @access  Private
router.post('/:id/dismiss', protect, [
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

    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    const { notes } = req.body;
    reminder.dismiss(notes);
    await reminder.save();

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Dismiss reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error dismissing reminder'
    });
  }
});

// @route   POST /api/reminders/:id/snooze
// @desc    Snooze reminder
// @access  Private
router.post('/:id/snooze', protect, [
  body('minutes')
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage('Minutes must be between 1 and 1440')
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

    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    const { minutes = 15 } = req.body;
    reminder.snooze(minutes);
    await reminder.save();

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Snooze reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error snoozing reminder'
    });
  }
});

// @route   POST /api/reminders/:id/cancel
// @desc    Cancel reminder
// @access  Private
router.post('/:id/cancel', protect, async (req, res) => {
  try {
    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    reminder.cancel();
    await reminder.save();

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Cancel reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error canceling reminder'
    });
  }
});

// @route   GET /api/reminders/due
// @desc    Get due reminders (for triggering)
// @access  Private (or could be internal)
router.get('/due/check', protect, async (req, res) => {
  try {
    const now = new Date();
    
    const dueReminders = await Reminder.find({
      user: req.user._id,
      scheduledTime: { $lte: now },
      status: 'pending',
      isActive: true
    })
      .populate('relatedEntity.entityId', 'title name dueDate startTime')
      .sort({ priority: -1, scheduledTime: 1 });

    res.json({
      success: true,
      dueReminders,
      count: dueReminders.length
    });
  } catch (error) {
    console.error('Get due reminders error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching due reminders'
    });
  }
});

// @route   POST /api/reminders/:id/send
// @desc    Mark reminder as sent
// @access  Private
router.post('/:id/send', protect, [
  body('deliveryMethod')
    .isIn(['notification', 'email', 'sms', 'push'])
    .withMessage('Invalid delivery method')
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

    const reminder = await Reminder.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: 'Reminder not found'
      });
    }

    const { deliveryMethod } = req.body;
    reminder.markSent(deliveryMethod);
    await reminder.save();

    res.json({
      success: true,
      reminder
    });
  } catch (error) {
    console.error('Send reminder error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending reminder'
    });
  }
});

// @route   GET /api/reminders/stats/overview
// @desc    Get reminders overview statistics
// @access  Private
router.get('/stats/overview', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    
    const totalReminders = await Reminder.countDocuments({ user: userId });
    const pendingReminders = await Reminder.countDocuments({ 
      user: userId, 
      status: 'pending' 
    });
    const sentReminders = await Reminder.countDocuments({ 
      user: userId, 
      status: 'sent' 
    });
    const acknowledgedReminders = await Reminder.countDocuments({ 
      user: userId, 
      status: 'acknowledged' 
    });

    // Reminders due today
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const remindersDueToday = await Reminder.countDocuments({
      user: userId,
      scheduledTime: { $gte: today, $lt: tomorrow },
      status: 'pending'
    });

    // Overdue reminders
    const overdueReminders = await Reminder.countDocuments({
      user: userId,
      scheduledTime: { $lt: today },
      status: 'pending'
    });

    // Reminders by type
    const remindersByType = await Reminder.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    // Reminders by priority
    const remindersByPriority = await Reminder.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      stats: {
        totalReminders,
        pendingReminders,
        sentReminders,
        acknowledgedReminders,
        remindersDueToday,
        overdueReminders,
        acknowledgmentRate: totalReminders > 0 ? Math.round((acknowledgedReminders / totalReminders) * 100) : 0,
        remindersByType: remindersByType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        remindersByPriority: remindersByPriority.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Get reminders stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reminders statistics'
    });
  }
});

module.exports = router;
