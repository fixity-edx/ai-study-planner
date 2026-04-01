const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  studyTime: {
    type: Number, // in minutes
    required: true,
    min: 0
  },
  topicsCovered: [{
    name: String,
    completed: {
      type: Boolean,
      default: true
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate'
    },
    timeSpent: Number // in minutes
  }],
  tasksCompleted: [{
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task'
    },
    completedAt: {
      type: Date,
      default: Date.now
    },
    timeSpent: Number // in minutes
  }],
  productivity: {
    score: {
      type: Number,
      min: 1,
      max: 10,
      default: 5
    },
    focus: {
      type: Number,
      min: 1,
      max: 10,
      default: 5
    },
    energy: {
      type: Number,
      min: 1,
      max: 10,
      default: 5
    },
    mood: {
      type: String,
      enum: ['very_bad', 'bad', 'neutral', 'good', 'very_good'],
      default: 'neutral'
    }
  },
  notes: {
    content: String,
    tags: [String],
    difficulties: [String],
    achievements: [String]
  },
  aiInsights: {
    performanceAnalysis: String,
    recommendations: [String],
    nextSteps: [String],
    burnoutRisk: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'low'
    },
    optimalStudyTime: String,
    confidence: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  sessionData: {
    startTime: Date,
    endTime: Date,
    breaks: [{
      startTime: Date,
      endTime: Date,
      duration: Number,
      reason: String
    }],
    interruptions: [{
      time: Date,
      reason: String,
      duration: Number
    }],
    environment: {
      location: String,
      noise: {
        type: String,
        enum: ['silent', 'quiet', 'moderate', 'noisy'],
        default: 'moderate'
      },
      lighting: {
        type: String,
        enum: ['dark', 'dim', 'bright', 'very_bright'],
        default: 'bright'
      }
    }
  },
  goals: [{
    description: String,
    target: Number,
    achieved: Number,
    unit: String,
    completed: {
      type: Boolean,
      default: false
    }
  }],
  milestones: [{
    title: String,
    description: String,
    achievedAt: {
      type: Date,
      default: Date.now
    },
    type: {
      type: String,
      enum: ['time_based', 'topic_based', 'task_based', 'custom'],
      default: 'custom'
    }
  }],
  streak: {
    current: {
      type: Number,
      default: 0
    },
    longest: {
      type: Number,
      default: 0
    },
    lastStudyDate: Date
  },
  weeklyStats: {
    totalStudyTime: Number,
    averageProductivity: Number,
    tasksCompleted: Number,
    topicsCovered: Number,
    streakDays: Number
  },
  monthlyStats: {
    totalStudyTime: Number,
    averageProductivity: Number,
    tasksCompleted: Number,
    topicsCovered: Number,
    improvementPercentage: Number
  }
}, {
  timestamps: true
});

// Calculate productivity score based on various factors
progressSchema.methods.calculateProductivityScore = function() {
  let score = 5; // Base score
  
  // Factor in study time efficiency
  if (this.studyTime > 0) {
    const tasksPerHour = this.tasksCompleted.length / (this.studyTime / 60);
    score += Math.min(tasksPerHour, 3); // Max 3 points from task efficiency
  }
  
  // Factor in focus and energy
  score += (this.productivity.focus - 5) * 0.3;
  score += (this.productivity.energy - 5) * 0.2;
  
  // Factor in mood
  const moodScores = {
    'very_bad': -2,
    'bad': -1,
    'neutral': 0,
    'good': 1,
    'very_good': 2
  };
  score += moodScores[this.productivity.mood] || 0;
  
  // Ensure score is within bounds
  this.productivity.score = Math.max(1, Math.min(10, Math.round(score)));
};

// Update streak information
progressSchema.methods.updateStreak = function() {
  const today = new Date();
  const lastStudy = this.streak.lastStudyDate;
  
  if (!lastStudy) {
    this.streak.current = 1;
    this.streak.longest = 1;
  } else {
    const diffTime = Math.abs(today - lastStudy);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) {
      this.streak.current += 1;
      this.streak.longest = Math.max(this.streak.longest, this.streak.current);
    } else if (diffDays > 1) {
      this.streak.current = 1;
    }
  }
  
  this.streak.lastStudyDate = today;
};

// Calculate burnout risk
progressSchema.methods.calculateBurnoutRisk = function() {
  let risk = 'low';
  
  // Check for excessive study time
  if (this.studyTime > 480) { // More than 8 hours
    risk = 'high';
  } else if (this.studyTime > 360) { // More than 6 hours
    risk = 'medium';
  }
  
  // Check for low productivity
  if (this.productivity.score < 4 && this.studyTime > 240) {
    risk = 'high';
  }
  
  // Check for negative mood
  if (this.productivity.mood === 'very_bad' || this.productivity.mood === 'bad') {
    risk = risk === 'high' ? 'high' : 'medium';
  }
  
  this.aiInsights.burnoutRisk = risk;
  return risk;
};

// Get weekly statistics
progressSchema.methods.getWeeklyStats = function() {
  const weekStart = new Date(this.date);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  weekStart.setHours(0, 0, 0, 0);
  
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  
  return {
    weekStart,
    weekEnd,
    totalStudyTime: this.studyTime,
    averageProductivity: this.productivity.score,
    tasksCompleted: this.tasksCompleted.length,
    topicsCovered: this.topicsCovered.length,
    streakDays: this.streak.current
  };
};

// Get monthly statistics
progressSchema.methods.getMonthlyStats = function() {
  const monthStart = new Date(this.date.getFullYear(), this.date.getMonth(), 1);
  const monthEnd = new Date(this.date.getFullYear(), this.date.getMonth() + 1, 0);
  
  return {
    monthStart,
    monthEnd,
    totalStudyTime: this.studyTime,
    averageProductivity: this.productivity.score,
    tasksCompleted: this.tasksCompleted.length,
    topicsCovered: this.topicsCovered.length,
    improvementPercentage: 0 // Would be calculated comparing with previous month
  };
};

// Static method to get user's overall progress
progressSchema.statics.getUserOverallProgress = function(userId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        date: {
          $gte: startDate,
          $lte: endDate
        }
      }
    },
    {
      $group: {
        _id: '$user',
        totalStudyTime: { $sum: '$studyTime' },
        averageProductivity: { $avg: '$productivity.score' },
        totalTasksCompleted: { $sum: { $size: '$tasksCompleted' } },
        totalTopicsCovered: { $sum: { $size: '$topicsCovered' } },
        streakDays: { $max: '$streak.current' },
        sessions: { $sum: 1 }
      }
    },
    {
      $lookup: {
        from: 'subjects',
        localField: '_id',
        foreignField: 'user',
        as: 'subjects'
      }
    }
  ]);
};

// Index for better query performance
progressSchema.index({ user: 1 });
progressSchema.index({ subject: 1 });
progressSchema.index({ date: 1 });
progressSchema.index({ 'productivity.score': 1 });

// Ensure virtuals are included in JSON
progressSchema.set('toJSON', { virtuals: true });
progressSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Progress', progressSchema);
