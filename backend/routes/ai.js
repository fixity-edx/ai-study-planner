const express = require('express');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Task = require('../models/Task');
const Progress = require('../models/Progress');
const axios = require('axios');

const router = express.Router();

// Grok API configuration
const GROK_API_URL = process.env.GROK_API_URL || 'https://api.groq.com/openai/v1/chat/completions';
const GROK_API_KEY = process.env.GROK_API_KEY;
const GROK_MODEL = process.env.GROK_MODEL || 'meta-llama/llama-prompt-guard-2-86m';

// Helper function to call Grok API
const callGrokAPI = async (messages, maxTokens = 1000) => {
  try {
    const response = await axios.post(GROK_API_URL, {
      model: GROK_MODEL,
      messages: messages,
      max_tokens: maxTokens,
      temperature: 0.7
    }, {
      headers: {
        'Authorization': `Bearer ${GROK_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.choices[0].message.content;
  } catch (error) {
    console.error('Grok API error:', error.response?.data || error.message);
    throw new Error('AI service temporarily unavailable');
  }
};

// @route   POST /api/ai/study-plan
// @desc    Generate AI-powered study plan
// @access  Private
router.post('/study-plan', protect, [
  body('subjects')
    .isArray({ min: 1 })
    .withMessage('At least one subject is required'),
  body('goals')
    .optional()
    .isArray()
    .withMessage('Goals must be an array'),
  body('timeAvailable')
    .isNumeric()
    .withMessage('Time available must be a number'),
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

    const { subjects, goals, timeAvailable, difficulty, preferences } = req.body;
    const user = req.user;

    // Get user's progress data for personalization
    const userProgress = await Progress.find({ user: user._id })
      .populate('subject')
      .sort({ date: -1 })
      .limit(30);

    // Prepare context for AI
    const context = {
      user: {
        name: user.name,
        role: user.role,
        preferences: user.profile?.studyPreferences || {},
        timezone: user.profile?.timezone || 'UTC'
      },
      subjects,
      goals: goals || [],
      timeAvailable,
      difficulty: difficulty || 'intermediate',
      preferences: preferences || {},
      recentProgress: userProgress.map(p => ({
        subject: p.subject?.name,
        studyTime: p.studyTime,
        productivity: p.productivity?.score,
        date: p.date
      }))
    };

    const messages = [
      {
        role: 'system',
        content: `You are an expert study planner and educational AI assistant. Create a personalized, effective study plan based on the user's information. Consider their learning style, available time, subjects, goals, and past performance. Provide a structured, actionable plan with specific time allocations, study techniques, and milestones. Format your response as JSON with the following structure:
        {
          "title": "Study Plan Title",
          "description": "Brief description",
          "duration": "Total duration in weeks",
          "weeklySchedule": [
            {
              "day": "Monday",
              "sessions": [
                {
                  "time": "09:00-10:30",
                  "subject": "Subject Name",
                  "activity": "Study Activity",
                  "technique": "Study Technique",
                  "duration": 90
                }
              ]
            }
          ],
          "milestones": [
            {
              "title": "Milestone Title",
              "description": "Description",
              "targetDate": "YYYY-MM-DD",
              "subjects": ["Subject1", "Subject2"]
            }
          ],
          "recommendations": [
            "Study recommendation 1",
            "Study recommendation 2"
          ],
          "tips": [
            "Study tip 1",
            "Study tip 2"
          ]
        }`
      },
      {
        role: 'user',
        content: `Create a study plan for this student: ${JSON.stringify(context, null, 2)}`
      }
    ];

    const aiResponse = await callGrokAPI(messages, 2000);
    
    try {
      const studyPlan = JSON.parse(aiResponse);
      res.json({
        success: true,
        studyPlan,
        generatedAt: new Date()
      });
    } catch (parseError) {
      // If JSON parsing fails, return raw text
      res.json({
        success: true,
        studyPlan: {
          title: 'AI Generated Study Plan',
          description: aiResponse,
          rawResponse: aiResponse
        },
        generatedAt: new Date()
      });
    }
  } catch (error) {
    console.error('Study plan generation error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error generating study plan'
    });
  }
});

// @route   POST /api/ai/performance-analysis
// @desc    Analyze user's performance and provide insights
// @access  Private
router.post('/performance-analysis', protect, [
  body('timeframe')
    .optional()
    .isIn(['week', 'month', 'quarter', 'year'])
    .withMessage('Timeframe must be week, month, quarter, or year')
], async (req, res) => {
  try {
    const { timeframe = 'month' } = req.body;
    const user = req.user;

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
      user: user._id,
      date: { $gte: startDate, $lte: now }
    }).populate('subject');

    // Get task completion data
    const tasks = await Task.find({
      user: user._id,
      createdAt: { $gte: startDate, $lte: now }
    });

    // Prepare analysis data
    const analysisData = {
      timeframe,
      totalStudyTime: progressData.reduce((sum, p) => sum + p.studyTime, 0),
      averageProductivity: progressData.reduce((sum, p) => sum + p.productivity?.score, 0) / (progressData.length || 1),
      tasksCompleted: tasks.filter(t => t.status === 'completed').length,
      totalTasks: tasks.length,
      subjectsStudied: [...new Set(progressData.map(p => p.subject?.name).filter(Boolean))],
      studyFrequency: progressData.length,
      averageSessionDuration: progressData.reduce((sum, p) => sum + p.studyTime, 0) / (progressData.length || 1),
      moodDistribution: progressData.reduce((acc, p) => {
        acc[p.productivity?.mood] = (acc[p.productivity?.mood] || 0) + 1;
        return acc;
      }, {})
    };

    const messages = [
      {
        role: 'system',
        content: `You are an expert educational analyst. Analyze the student's performance data and provide actionable insights, recommendations, and predictions. Focus on identifying patterns, strengths, areas for improvement, and potential burnout risks. Format your response as JSON:
        {
          "summary": "Brief performance summary",
          "strengths": ["Strength 1", "Strength 2"],
          "improvements": ["Improvement area 1", "Improvement area 2"],
          "recommendations": ["Recommendation 1", "Recommendation 2"],
          "burnoutRisk": "low/medium/high",
          "productivityTrend": "increasing/stable/decreasing",
          "optimalStudyTime": "Best time recommendations",
          "nextSteps": ["Next step 1", "Next step 2"],
          "motivationalMessage": "Encouraging message"
        }`
      },
      {
        role: 'user',
        content: `Analyze this student's performance: ${JSON.stringify(analysisData, null, 2)}`
      }
    ];

    const aiResponse = await callGrokAPI(messages, 1500);
    
    try {
      const analysis = JSON.parse(aiResponse);
      res.json({
        success: true,
        analysis,
        data: analysisData,
        generatedAt: new Date()
      });
    } catch (parseError) {
      res.json({
        success: true,
        analysis: {
          summary: aiResponse,
          rawResponse: aiResponse
        },
        data: analysisData,
        generatedAt: new Date()
      });
    }
  } catch (error) {
    console.error('Performance analysis error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error analyzing performance'
    });
  }
});

// @route   POST /api/ai/study-suggestions
// @desc    Get AI-powered study suggestions based on current context
// @access  Private
router.post('/study-suggestions', protect, [
  body('subject')
    .optional()
    .isString()
    .withMessage('Subject must be a string'),
  body('currentTask')
    .optional()
    .isString()
    .withMessage('Current task must be a string'),
  body('difficulty')
    .optional()
    .isIn(['easy', 'medium', 'hard'])
    .withMessage('Difficulty must be easy, medium, or hard')
], async (req, res) => {
  try {
    const { subject, currentTask, difficulty, timeAvailable = 60 } = req.body;
    const user = req.user;

    // Get recent progress for context
    const recentProgress = await Progress.find({ user: user._id })
      .populate('subject')
      .sort({ date: -1 })
      .limit(10);

    const context = {
      user: {
        name: user.name,
        preferences: user.profile?.studyPreferences || {}
      },
      subject,
      currentTask,
      difficulty,
      timeAvailable,
      recentPerformance: recentProgress.map(p => ({
        subject: p.subject?.name,
        productivity: p.productivity?.score,
        mood: p.productivity?.mood
      }))
    };

    const messages = [
      {
        role: 'system',
        content: `You are an expert study coach. Provide personalized study suggestions based on the student's current context. Include specific techniques, time management strategies, focus tips, and motivation. Format your response as JSON:
        {
          "studyTechnique": "Specific technique to use",
          "timeBreakdown": [
            {"activity": "Activity", "duration": 30, "description": "Description"}
          ],
          "focusTips": ["Tip 1", "Tip 2"],
          "resources": [
            {"title": "Resource title", "type": "video/article/book", "description": "Description"}
          ],
          "motivation": "Motivational message",
          "nextSteps": ["Next step 1", "Next step 2"]
        }`
      },
      {
        role: 'user',
        content: `Provide study suggestions for: ${JSON.stringify(context, null, 2)}`
      }
    ];

    const aiResponse = await callGrokAPI(messages, 1000);
    
    try {
      const suggestions = JSON.parse(aiResponse);
      res.json({
        success: true,
        suggestions,
        generatedAt: new Date()
      });
    } catch (parseError) {
      res.json({
        success: true,
        suggestions: {
          studyTechnique: aiResponse,
          rawResponse: aiResponse
        },
        generatedAt: new Date()
      });
    }
  } catch (error) {
    console.error('Study suggestions error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error generating study suggestions'
    });
  }
});

// @route   POST /api/ai/chat
// @desc    AI chatbot for study assistance
// @access  Private
router.post('/chat', protect, [
  body('message')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be between 1 and 500 characters'),
  body('context')
    .optional()
    .isObject()
    .withMessage('Context must be an object')
], async (req, res) => {
  try {
    const { message, context = {} } = req.body;
    const user = req.user;

    // Get user's current study context
    const currentSubjects = await Subject.find({ user: user._id }).limit(5);
    const currentTasks = await Task.find({ 
      user: user._id, 
      status: { $in: ['pending', 'in_progress'] } 
    }).limit(5);

    const systemContext = {
      userName: user.name,
      userRole: user.role,
      currentSubjects: currentSubjects.map(s => s.name),
      currentTasks: currentTasks.map(t => ({ title: t.title, subject: t.subject })),
      preferences: user.profile?.studyPreferences || {},
      ...context
    };

    const messages = [
      {
        role: 'system',
        content: `You are a friendly and knowledgeable AI study assistant helping students with their learning journey. You have access to their current study context. Provide helpful, encouraging, and personalized responses. Keep responses concise but informative. Focus on practical advice, study techniques, motivation, and problem-solving. User context: ${JSON.stringify(systemContext, null, 2)}`
      },
      {
        role: 'user',
        content: message
      }
    ];

    const aiResponse = await callGrokAPI(messages, 800);

    res.json({
      success: true,
      response: aiResponse,
      timestamp: new Date()
    });
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error processing chat message'
    });
  }
});

// @route   POST /api/ai/optimize-schedule
// @desc    AI-powered schedule optimization
// @access  Private
router.post('/optimize-schedule', protect, [
  body('currentSchedule')
    .isArray()
    .withMessage('Current schedule must be an array'),
  body('constraints')
    .optional()
    .isObject()
    .withMessage('Constraints must be an object')
], async (req, res) => {
  try {
    const { currentSchedule, constraints = {} } = req.body;
    const user = req.user;

    // Get user's performance patterns
    const progressData = await Progress.find({ user: user._id })
      .sort({ date: -1 })
      .limit(50);

    // Analyze optimal study times
    const performanceByHour = progressData.reduce((acc, p) => {
      const hour = new Date(p.date).getHours();
      if (!acc[hour]) {
        acc[hour] = { totalTime: 0, totalProductivity: 0, count: 0 };
      }
      acc[hour].totalTime += p.studyTime;
      acc[hour].totalProductivity += p.productivity?.score || 5;
      acc[hour].count += 1;
      return acc;
    }, {});

    const optimalHours = Object.entries(performanceByHour)
      .map(([hour, data]) => ({
        hour: parseInt(hour),
        avgProductivity: data.totalProductivity / data.count,
        totalTime: data.totalTime
      }))
      .sort((a, b) => b.avgProductivity - a.avgProductivity)
      .slice(0, 5);

    const optimizationContext = {
      currentSchedule,
      constraints,
      optimalHours,
      userPreferences: user.profile?.studyPreferences || {},
      timezone: user.profile?.timezone || 'UTC'
    };

    const messages = [
      {
        role: 'system',
        content: `You are an expert schedule optimizer. Analyze the student's current schedule and performance patterns to create an optimized study schedule. Consider their optimal study times, constraints, and preferences. Format your response as JSON:
        {
          "optimizedSchedule": [
            {
              "day": "Monday",
              "sessions": [
                {
                  "startTime": "09:00",
                  "endTime": "10:30",
                  "subject": "Subject Name",
                  "activity": "Activity Type",
                  "priority": "high/medium/low",
                  "reason": "Why this time is optimal"
                }
              ]
            }
          ],
          "improvements": ["Improvement 1", "Improvement 2"],
          "recommendations": ["Recommendation 1", "Recommendation 2"],
          "productivityGain": "Expected productivity improvement"
        }`
      },
      {
        role: 'user',
        content: `Optimize this study schedule: ${JSON.stringify(optimizationContext, null, 2)}`
      }
    ];

    const aiResponse = await callGrokAPI(messages, 1500);
    
    try {
      const optimizedSchedule = JSON.parse(aiResponse);
      res.json({
        success: true,
        optimizedSchedule,
        analysis: {
          optimalHours,
          currentProductivity: performanceByHour
        },
        generatedAt: new Date()
      });
    } catch (parseError) {
      res.json({
        success: true,
        optimizedSchedule: {
          schedule: aiResponse,
          rawResponse: aiResponse
        },
        generatedAt: new Date()
      });
    }
  } catch (error) {
    console.error('Schedule optimization error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error optimizing schedule'
    });
  }
});

module.exports = router;
