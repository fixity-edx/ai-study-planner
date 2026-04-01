const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect, checkOwnership } = require('../middleware/auth');
const Subject = require('../models/Subject');
const Task = require('../models/Task');
const Progress = require('../models/Progress');

const router = express.Router();

// @route   GET /api/subjects
// @desc    Get all subjects for a user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, difficulty, priority } = req.query;
    const query = { user: req.user._id };

    // Build filters
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }
    if (difficulty) {
      query.difficulty = difficulty;
    }
    if (priority) {
      query.priority = priority;
    }

    const subjects = await Subject.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Subject.countDocuments(query);

    res.json({
      success: true,
      subjects,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects'
    });
  }
});

// @route   GET /api/subjects/:id
// @desc    Get single subject
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    }).populate('goals');

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    res.json({
      success: true,
      subject
    });
  } catch (error) {
    console.error('Get subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subject'
    });
  }
});

// @route   POST /api/subjects
// @desc    Create new subject
// @access  Private
router.post('/', protect, [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Subject name must be between 1 and 100 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('difficulty')
    .optional()
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Difficulty must be beginner, intermediate, or advanced'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Priority must be low, medium, or high'),
  body('targetHours')
    .optional()
    .isNumeric()
    .withMessage('Target hours must be a number')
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

    const { name, description, color, icon, difficulty, priority, targetHours, topics, goals } = req.body;

    // Check if subject already exists for this user
    const existingSubject = await Subject.findOne({ 
      name: name.trim(), 
      user: req.user._id 
    });

    if (existingSubject) {
      return res.status(400).json({
        success: false,
        message: 'Subject with this name already exists'
      });
    }

    const subjectData = {
      name: name.trim(),
      user: req.user._id,
      description,
      color: color || '#3B82F6',
      icon: icon || '📚',
      difficulty: difficulty || 'intermediate',
      priority: priority || 'medium',
      targetHours: targetHours || 0
    };

    if (topics && Array.isArray(topics)) {
      subjectData.topics = topics.map(topic => ({
        name: topic.name,
        difficulty: topic.difficulty || 'intermediate',
        estimatedHours: topic.estimatedHours || 1,
        completed: false,
        resources: topic.resources || []
      }));
    }

    if (goals && Array.isArray(goals)) {
      subjectData.goals = goals.map(goal => ({
        title: goal.title,
        description: goal.description,
        targetDate: goal.targetDate ? new Date(goal.targetDate) : undefined,
        completed: false
      }));
    }

    const subject = new Subject(subjectData);
    await subject.save();

    res.status(201).json({
      success: true,
      subject
    });
  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating subject'
    });
  }
});

// @route   PUT /api/subjects/:id
// @desc    Update subject
// @access  Private
router.put('/:id', protect, [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Subject name must be between 1 and 100 characters'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('difficulty')
    .optional()
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Difficulty must be beginner, intermediate, or advanced'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Priority must be low, medium, or high')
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

    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['name', 'description', 'color', 'icon', 'difficulty', 'priority', 'targetHours', 'isActive', 'tags'];
    const updates = {};

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Check for duplicate name if updating name
    if (updates.name && updates.name !== subject.name) {
      const existingSubject = await Subject.findOne({ 
        name: updates.name.trim(), 
        user: req.user._id,
        _id: { $ne: req.params.id }
      });

      if (existingSubject) {
        return res.status(400).json({
          success: false,
          message: 'Subject with this name already exists'
        });
      }
      updates.name = updates.name.trim();
    }

    Object.assign(subject, updates);
    await subject.save();

    res.json({
      success: true,
      subject
    });
  } catch (error) {
    console.error('Update subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating subject'
    });
  }
});

// @route   DELETE /api/subjects/:id
// @desc    Delete subject
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Check if subject has related tasks
    const taskCount = await Task.countDocuments({ 
      subject: req.params.id,
      user: req.user._id 
    });

    if (taskCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete subject with existing tasks. Please delete tasks first.'
      });
    }

    await Subject.deleteOne({ _id: req.params.id });

    res.json({
      success: true,
      message: 'Subject deleted successfully'
    });
  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting subject'
    });
  }
});

// @route   POST /api/subjects/:id/topics
// @desc    Add topic to subject
// @access  Private
router.post('/:id/topics', protect, [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Topic name must be between 1 and 100 characters'),
  body('difficulty')
    .optional()
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Difficulty must be beginner, intermediate, or advanced'),
  body('estimatedHours')
    .optional()
    .isNumeric()
    .withMessage('Estimated hours must be a number')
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

    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    const { name, difficulty, estimatedHours, resources } = req.body;

    const newTopic = {
      name: name.trim(),
      difficulty: difficulty || 'intermediate',
      estimatedHours: estimatedHours || 1,
      completed: false,
      resources: resources || []
    };

    subject.topics.push(newTopic);
    await subject.save();
    subject.calculateProgress();

    res.status(201).json({
      success: true,
      topic: subject.topics[subject.topics.length - 1],
      subject
    });
  } catch (error) {
    console.error('Add topic error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding topic'
    });
  }
});

// @route   PUT /api/subjects/:id/topics/:topicId
// @desc    Update topic
// @access  Private
router.put('/:id/topics/:topicId', protect, [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Topic name must be between 1 and 100 characters'),
  body('difficulty')
    .optional()
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Difficulty must be beginner, intermediate, or advanced')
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

    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    const topic = subject.topics.id(req.params.topicId);
    if (!topic) {
      return res.status(404).json({
        success: false,
        message: 'Topic not found'
      });
    }

    // Update topic fields
    const allowedUpdates = ['name', 'difficulty', 'estimatedHours', 'completed', 'resources'];
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'name') {
          topic[field] = req.body[field].trim();
        } else {
          topic[field] = req.body[field];
        }
      }
    });

    await subject.save();
    subject.calculateProgress();

    res.json({
      success: true,
      topic,
      subject
    });
  } catch (error) {
    console.error('Update topic error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating topic'
    });
  }
});

// @route   DELETE /api/subjects/:id/topics/:topicId
// @desc    Delete topic
// @access  Private
router.delete('/:id/topics/:topicId', protect, async (req, res) => {
  try {
    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    const topic = subject.topics.id(req.params.topicId);
    if (!topic) {
      return res.status(404).json({
        success: false,
        message: 'Topic not found'
      });
    }

    topic.remove();
    await subject.save();
    subject.calculateProgress();

    res.json({
      success: true,
      message: 'Topic deleted successfully',
      subject
    });
  } catch (error) {
    console.error('Delete topic error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting topic'
    });
  }
});

// @route   POST /api/subjects/:id/goals
// @desc    Add goal to subject
// @access  Private
router.post('/:id/goals', protect, [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Goal title must be between 1 and 200 characters'),
  body('targetDate')
    .optional()
    .isISO8601()
    .withMessage('Target date must be a valid date')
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

    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    const { title, description, targetDate } = req.body;

    const newGoal = {
      title: title.trim(),
      description,
      targetDate: targetDate ? new Date(targetDate) : undefined,
      completed: false
    };

    subject.goals.push(newGoal);
    await subject.save();

    res.status(201).json({
      success: true,
      goal: subject.goals[subject.goals.length - 1],
      subject
    });
  } catch (error) {
    console.error('Add goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding goal'
    });
  }
});

// @route   PUT /api/subjects/:id/goals/:goalId
// @desc    Update goal
// @access  Private
router.put('/:id/goals/:goalId', protect, async (req, res) => {
  try {
    const subject = await Subject.findOne({ 
      _id: req.params.id, 
      user: req.user._id 
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    const goal = subject.goals.id(req.params.goalId);
    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found'
      });
    }

    // Update goal fields
    const allowedUpdates = ['title', 'description', 'targetDate', 'completed'];
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'title') {
          goal[field] = req.body[field].trim();
        } else if (field === 'targetDate') {
          goal[field] = req.body[field] ? new Date(req.body[field]) : undefined;
        } else if (field === 'completed' && req.body[field]) {
          goal[field] = true;
          goal.completedAt = new Date();
        } else {
          goal[field] = req.body[field];
        }
      }
    });

    await subject.save();

    res.json({
      success: true,
      goal,
      subject
    });
  } catch (error) {
    console.error('Update goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating goal'
    });
  }
});

// @route   GET /api/subjects/stats/overview
// @desc    Get subjects overview statistics
// @access  Private
router.get('/stats/overview', protect, async (req, res) => {
  try {
    const subjects = await Subject.find({ user: req.user._id });
    
    const totalSubjects = subjects.length;
    const activeSubjects = subjects.filter(s => s.isActive).length;
    const completedSubjects = subjects.filter(s => s.progress.completionPercentage === 100).length;
    
    const totalStudyTime = subjects.reduce((sum, s) => sum + s.completedHours, 0);
    const totalTargetHours = subjects.reduce((sum, s) => sum + s.targetHours, 0);
    
    const averageProgress = subjects.length > 0 
      ? subjects.reduce((sum, s) => sum + s.progress.completionPercentage, 0) / subjects.length 
      : 0;

    const subjectsByDifficulty = subjects.reduce((acc, s) => {
      acc[s.difficulty] = (acc[s.difficulty] || 0) + 1;
      return acc;
    }, {});

    const subjectsByPriority = subjects.reduce((acc, s) => {
      acc[s.priority] = (acc[s.priority] || 0) + 1;
      return acc;
    }, {});

    res.json({
      success: true,
      stats: {
        totalSubjects,
        activeSubjects,
        completedSubjects,
        totalStudyTime,
        totalTargetHours,
        averageProgress: Math.round(averageProgress),
        subjectsByDifficulty,
        subjectsByPriority,
        completionRate: totalSubjects > 0 ? Math.round((completedSubjects / totalSubjects) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get subjects stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects statistics'
    });
  }
});

module.exports = router;
