const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Subject name is required'],
    trim: true,
    maxlength: [100, 'Subject name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  color: {
    type: String,
    default: '#3B82F6',
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color']
  },
  icon: {
    type: String,
    default: '📚'
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'intermediate'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  targetHours: {
    type: Number,
    default: 0,
    min: 0
  },
  completedHours: {
    type: Number,
    default: 0,
    min: 0
  },
  topics: [{
    name: {
      type: String,
      required: true
    },
    completed: {
      type: Boolean,
      default: false
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate'
    },
    estimatedHours: {
      type: Number,
      default: 1
    },
    resources: [{
      type: {
        type: String,
        enum: ['video', 'article', 'book', 'quiz', 'assignment', 'other'],
        default: 'other'
      },
      title: String,
      url: String,
      description: String
    }]
  }],
  goals: [{
    title: {
      type: String,
      required: true
    },
    description: String,
    targetDate: Date,
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: Date
  }],
  studySchedule: [{
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true
    },
    startTime: String,
    endTime: String,
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  progress: {
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    lastStudied: Date,
    streak: {
      type: Number,
      default: 0
    },
    totalSessions: {
      type: Number,
      default: 0
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tags: [String],
  notes: [{
    content: String,
    createdAt: {
      type: Date,
      default: Date.now
    },
    tags: [String]
  }]
}, {
  timestamps: true
});

// Calculate completion percentage
subjectSchema.methods.calculateProgress = function() {
  const totalTopics = this.topics.length;
  if (totalTopics === 0) {
    this.progress.completionPercentage = 0;
    return;
  }
  
  const completedTopics = this.topics.filter(topic => topic.completed).length;
  this.progress.completionPercentage = Math.round((completedTopics / totalTopics) * 100);
};

// Update study streak
subjectSchema.methods.updateStreak = function() {
  const today = new Date();
  const lastStudied = this.progress.lastStudied;
  
  if (!lastStudied) {
    this.progress.streak = 1;
  } else {
    const diffTime = Math.abs(today - lastStudied);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) {
      this.progress.streak += 1;
    } else if (diffDays > 1) {
      this.progress.streak = 1;
    }
  }
  
  this.progress.lastStudied = today;
  this.progress.totalSessions += 1;
};

// Add study session
subjectSchema.methods.addStudySession = function(duration) {
  this.completedHours += duration;
  this.updateStreak();
  this.calculateProgress();
};

// Index for better query performance
subjectSchema.index({ user: 1 });
subjectSchema.index({ name: 1 });
subjectSchema.index({ priority: 1 });
subjectSchema.index({ 'progress.completionPercentage': 1 });

module.exports = mongoose.model('Subject', subjectSchema);
