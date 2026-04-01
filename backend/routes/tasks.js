const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const Task = require('../models/Task');
const Subject = require('../models/Subject');
const Schedule = require('../models/Schedule');

const router = express.Router();

// @route   GET /api/tasks
// @desc    Get all tasks for a user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status, 
      priority, 
      type, 
      subject,
      dueDate,
      search 
    } = req.query;
    
    const query = { user: req.user._id };

    // Build filters
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (type) query.type = type;
    if (subject) query.subject = subject;
    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }
    
    // Due date filters
    if (dueDate === 'today') {
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      query.dueDate = { $gte: today, $lt: tomorrow };
    } else if (dueDate === 'week') {
      const today = new Date();
      const nextWeek = new Date(today);
      nextWeek.setDate(nextWeek.getDate() + 7);
      query.dueDate = { $gte: today, $lte: nextWeek };
    } else if (dueDate === 'overdue') {
      query.dueDate = { $lt: new Date() };
      query.status = { $ne: 'completed' };
    }

    const tasks = await Task.find(query)
      .populate('subject', 'name color icon')
      .sort({ dueDate: 1, priority: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Task.countDocuments(query);

    res.json({
      success: true,
      tasks,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tasks'
    });
  }
});

// @route   GET /api/tasks/:id
// @desc    Get single task
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    }).populate('subject', 'name color icon description');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    res.json({
      success: true,
      task
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching task'
    });
  }
});

// @route   POST /api/tasks
// @desc    Create new task
// @access  Private
router.post('/', protect, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Task title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('subject')
    .isMongoId()
    .withMessage('Valid subject ID is required'),
  body('type')
    .optional()
    .isIn(['assignment', 'study', 'quiz', 'exam', 'project', 'reading', 'review', 'other'])
    .withMessage('Invalid task type'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority'),
  body('dueDate')
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('estimatedDuration')
    .isNumeric()
    .withMessage('Estimated duration must be a number')
    .isInt({ min: 5 })
    .withMessage('Estimated duration must be at least 5 minutes')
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
      subject, 
      type, 
      priority, 
      dueDate, 
      estimatedDuration,
      tags,
      subtasks,
      reminders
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

    const taskData = {
      title: title.trim(),
      user: req.user._id,
      subject,
      description,
      type: type || 'study',
      priority: priority || 'medium',
      dueDate: new Date(dueDate),
      estimatedDuration: parseInt(estimatedDuration),
      tags: tags || [],
      subtasks: subtasks || [],
      reminders: reminders || []
    };

    const task = new Task(taskData);
    await task.save();

    // Populate subject for response
    await task.populate('subject', 'name color icon');

    res.status(201).json({
      success: true,
      task
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating task'
    });
  }
});

// @route   PUT /api/tasks/:id
// @desc    Update task
// @access  Private
router.put('/:id', protect, [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Task title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority'),
  body('status')
    .optional()
    .isIn(['pending', 'in_progress', 'completed', 'cancelled', 'postponed'])
    .withMessage('Invalid status'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('estimatedDuration')
    .optional()
    .isNumeric()
    .withMessage('Estimated duration must be a number')
    .isInt({ min: 5 })
    .withMessage('Estimated duration must be at least 5 minutes')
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

    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'description', 'priority', 'status', 'dueDate', 
      'estimatedDuration', 'tags', 'notes', 'isPublic'
    ];
    
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'title') {
          updates[field] = req.body[field].trim();
        } else if (field === 'dueDate') {
          updates[field] = new Date(req.body[field]);
        } else if (field === 'estimatedDuration') {
          updates[field] = parseInt(req.body[field]);
        } else {
          updates[field] = req.body[field];
        }
      }
    });

    Object.assign(task, updates);

    // Handle status change to completed
    if (updates.status === 'completed' && task.status !== 'completed') {
      task.markCompleted();
    }

    // Recalculate progress
    task.calculateProgress();

    await task.save();

    // Populate subject for response
    await task.populate('subject', 'name color icon');

    res.json({
      success: true,
      task
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating task'
    });
  }
});

// @route   DELETE /api/tasks/:id
// @desc    Delete task
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    await Task.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting task'
    });
  }
});

// @route   POST /api/tasks/:id/subtasks
// @desc    Add subtask to task
// @access  Private
router.post('/:id/subtasks', protect, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Subtask title must be between 1 and 200 characters')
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

    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    const { title } = req.body;

    const newSubtask = {
      title: title.trim(),
      completed: false,
      createdAt: new Date()
    };

    task.subtasks.push(newSubtask);
    task.calculateProgress();
    await task.save();

    res.status(201).json({
      success: true,
      subtask: task.subtasks[task.subtasks.length - 1],
      task
    });
  } catch (error) {
    console.error('Add subtask error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding subtask'
    });
  }
});

// @route   PUT /api/tasks/:id/subtasks/:subtaskId
// @desc    Update subtask
// @access  Private
router.put('/:id/subtasks/:subtaskId', protect, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    const subtask = task.subtasks.id(req.params.subtaskId);
    if (!subtask) {
      return res.status(404).json({
        success: false,
        message: 'Subtask not found'
      });
    }

    // Update subtask fields
    if (req.body.title !== undefined) {
      subtask.title = req.body.title.trim();
    }
    if (req.body.completed !== undefined) {
      subtask.completed = req.body.completed;
    }

    task.calculateProgress();
    await task.save();

    res.json({
      success: true,
      subtask,
      task
    });
  } catch (error) {
    console.error('Update subtask error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating subtask'
    });
  }
});

// @route   DELETE /api/tasks/:id/subtasks/:subtaskId
// @desc    Delete subtask
// @access  Private
router.delete('/:id/subtasks/:subtaskId', protect, async (req, res) => {
  try {
    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    const subtask = task.subtasks.id(req.params.subtaskId);
    if (!subtask) {
      return res.status(404).json({
        success: false,
        message: 'Subtask not found'
      });
    }

    subtask.remove();
    task.calculateProgress();
    await task.save();

    res.json({
      success: true,
      message: 'Subtask deleted successfully',
      task
    });
  } catch (error) {
    console.error('Delete subtask error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting subtask'
    });
  }
});

// @route   POST /api/tasks/:id/pomodoro
// @desc    Add pomodoro session to task
// @access  Private
router.post('/:id/pomodoro', protect, [
  body('duration')
    .isNumeric()
    .withMessage('Duration must be a number')
    .isInt({ min: 1 })
    .withMessage('Duration must be at least 1 minute'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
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

    const task = await Task.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    const { duration, completed = true, notes } = req.body;

    task.addPomodoroSession(parseInt(duration), completed);

    if (notes) {
      const lastSession = task.pomodoroSessions[task.pomodoroSessions.length - 1];
      lastSession.notes = notes;
    }

    await task.save();

    res.status(201).json({
      success: true,
      pomodoroSession: task.pomodoroSessions[task.pomodoroSessions.length - 1],
      task
    });
  } catch (error) {
    console.error('Add pomodoro session error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding pomodoro session'
    });
  }
});

// @route   GET /api/tasks/stats/overview
// @desc    Get tasks overview statistics
// @access  Private
router.get('/stats/overview', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    
    const totalTasks = await Task.countDocuments({ user: userId });
    const completedTasks = await Task.countDocuments({ 
      user: userId, 
      status: 'completed' 
    });
    const pendingTasks = await Task.countDocuments({ 
      user: userId, 
      status: 'pending' 
    });
    const inProgressTasks = await Task.countDocuments({ 
      user: userId, 
      status: 'in_progress' 
    });
    const overdueTasks = await Task.countDocuments({ 
      user: userId, 
      dueDate: { $lt: new Date() },
      status: { $ne: 'completed' }
    });

    // Tasks by priority
    const tasksByPriority = await Task.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]);

    // Tasks by type
    const tasksByType = await Task.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    // Tasks due this week
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const tasksDueThisWeek = await Task.countDocuments({
      user: userId,
      dueDate: { $gte: today, $lte: nextWeek },
      status: { $ne: 'completed' }
    });

    // Average completion time
    const completedTasksWithTime = await Task.find({
      user: userId,
      status: 'completed',
      actualDuration: { $gt: 0 }
    });

    const avgCompletionTime = completedTasksWithTime.length > 0
      ? completedTasksWithTime.reduce((sum, task) => sum + task.actualDuration, 0) / completedTasksWithTime.length
      : 0;

    res.json({
      success: true,
      stats: {
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        tasksDueThisWeek,
        avgCompletionTime: Math.round(avgCompletionTime),
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        tasksByPriority: tasksByPriority.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        tasksByType: tasksByType.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Get tasks stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tasks statistics'
    });
  }
});

module.exports = router;
