const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [200, 'Task title cannot exceed 200 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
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
  type: {
    type: String,
    enum: ['assignment', 'study', 'quiz', 'exam', 'project', 'reading', 'review', 'other'],
    default: 'study'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'cancelled', 'postponed'],
    default: 'pending'
  },
  dueDate: {
    type: Date,
    required: true
  },
  estimatedDuration: {
    type: Number, // in minutes
    required: true,
    min: 5
  },
  actualDuration: {
    type: Number, // in minutes
    default: 0
  },
  tags: [String],
  attachments: [{
    filename: String,
    originalName: String,
    url: String,
    size: Number,
    type: String
  }],
  subtasks: [{
    title: {
      type: String,
      required: true
    },
    completed: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  reminders: [{
    time: Date,
    message: String,
    sent: {
      type: Boolean,
      default: false
    }
  }],
  progress: {
    percentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  pomodoroSessions: [{
    startTime: Date,
    endTime: Date,
    duration: Number,
    completed: {
      type: Boolean,
      default: false
    },
    notes: String
  }],
  aiSuggestions: {
    estimatedDifficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard']
    },
    recommendedStudyTime: String,
    tips: [String],
    resources: [{
      title: String,
      url: String,
      type: String
    }]
  },
  completionData: {
    completedAt: Date,
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    feedback: {
      rating: {
        type: Number,
        min: 1,
        max: 5
      },
      notes: String,
      difficulty: {
        type: String,
        enum: ['easier', 'as_expected', 'harder']
      }
    }
  },
  recurrence: {
    type: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'none'],
      default: 'none'
    },
    interval: {
      type: Number,
      default: 1
    },
    endDate: Date,
    daysOfWeek: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }]
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  collaborators: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['viewer', 'editor'],
      default: 'viewer'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Calculate progress based on subtasks
taskSchema.methods.calculateProgress = function() {
  if (this.subtasks.length === 0) {
    this.progress.percentage = this.status === 'completed' ? 100 : 0;
  } else {
    const completedSubtasks = this.subtasks.filter(subtask => subtask.completed).length;
    this.progress.percentage = Math.round((completedSubtasks / this.subtasks.length) * 100);
  }
  this.progress.lastUpdated = new Date();
};

// Check if task is overdue
taskSchema.methods.isOverdue = function() {
  return this.dueDate < new Date() && this.status !== 'completed';
};

// Get days until due
taskSchema.methods.getDaysUntilDue = function() {
  const now = new Date();
  const dueDate = new Date(this.dueDate);
  const diffTime = dueDate - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Mark task as completed
taskSchema.methods.markCompleted = function() {
  this.status = 'completed';
  this.progress.percentage = 100;
  this.completionData.completedAt = new Date();
  this.subtasks.forEach(subtask => {
    subtask.completed = true;
  });
};

// Add pomodoro session
taskSchema.methods.addPomodoroSession = function(duration, completed = true) {
  this.pomodoroSessions.push({
    startTime: new Date(),
    endTime: new Date(),
    duration: duration,
    completed: completed
  });
  this.actualDuration += duration;
};

// Virtual for checking if task is due soon
taskSchema.virtual('isDueSoon').get(function() {
  const daysUntilDue = this.getDaysUntilDue();
  return daysUntilDue <= 3 && daysUntilDue >= 0;
});

// Index for better query performance
taskSchema.index({ user: 1 });
taskSchema.index({ subject: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ priority: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ type: 1 });

// Ensure virtuals are included in JSON
taskSchema.set('toJSON', { virtuals: true });
taskSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Task', taskSchema);
