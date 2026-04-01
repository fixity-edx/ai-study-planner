const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Schedule title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  type: {
    type: String,
    enum: ['study', 'break', 'exam', 'assignment', 'review', 'leisure', 'other'],
    default: 'study'
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  },
  task: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task'
  },
  startTime: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date,
    required: true
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurrencePattern: {
    type: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly'],
      default: null
    },
    interval: {
      type: Number,
      default: 1
    },
    daysOfWeek: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }],
    endDate: Date,
    occurrences: Number
  },
  location: {
    type: String,
    maxlength: [200, 'Location cannot exceed 200 characters']
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  meetingUrl: String,
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['scheduled', 'in_progress', 'completed', 'cancelled', 'missed'],
    default: 'scheduled'
  },
  reminders: [{
    time: Date,
    message: String,
    type: {
      type: String,
      enum: ['notification', 'email', 'sms'],
      default: 'notification'
    },
    sent: {
      type: Boolean,
      default: false
    }
  }],
  attendees: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'tentative'],
      default: 'pending'
    },
    isOptional: {
      type: Boolean,
      default: false
    }
  }],
  notes: String,
  tags: [String],
  color: {
    type: String,
    default: '#3B82F6',
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color']
  },
  aiGenerated: {
    type: Boolean,
    default: false
  },
  aiOptimization: {
    suggestedTime: Date,
    reason: String,
    confidence: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  completionData: {
    actualStartTime: Date,
    actualEndTime: Date,
    duration: Number, // in minutes
    productivity: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String,
    distractions: [String],
    achievements: [String]
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Validation for end time
scheduleSchema.pre('save', function(next) {
  if (this.endTime <= this.startTime) {
    next(new Error('End time must be after start time'));
  } else {
    next();
  }
});

// Check if schedule is currently active
scheduleSchema.methods.isActive = function() {
  const now = new Date();
  return this.startTime <= now && this.endTime >= now && this.status === 'in_progress';
};

// Check if schedule is upcoming
scheduleSchema.methods.isUpcoming = function() {
  const now = new Date();
  return this.startTime > now && this.status === 'scheduled';
};

// Check if schedule is in the past
scheduleSchema.methods.isPast = function() {
  const now = new Date();
  return this.endTime < now;
};

// Get duration in minutes
scheduleSchema.methods.getDuration = function() {
  return Math.round((this.endTime - this.startTime) / (1000 * 60));
};

// Mark schedule as completed
scheduleSchema.methods.markCompleted = function(completionData = {}) {
  this.status = 'completed';
  this.completionData = {
    ...this.completionData,
    ...completionData,
    duration: completionData.duration || this.getDuration()
  };
};

// Generate recurring instances
scheduleSchema.methods.generateRecurringInstances = function(startDate, endDate) {
  if (!this.isRecurring || !this.recurrencePattern.type) {
    return [];
  }

  const instances = [];
  const current = new Date(this.startTime);
  const end = new Date(endDate);

  while (current <= end) {
    if (current >= startDate) {
      const instance = new this.constructor({
        ...this.toObject(),
        _id: undefined,
        startTime: new Date(current),
        endTime: new Date(current.getTime() + (this.endTime - this.startTime)),
        createdAt: new Date(),
        updatedAt: new Date()
      });
      instances.push(instance);
    }

    // Move to next occurrence
    switch (this.recurrencePattern.type) {
      case 'daily':
        current.setDate(current.getDate() + this.recurrencePattern.interval);
        break;
      case 'weekly':
        current.setDate(current.getDate() + (7 * this.recurrencePattern.interval));
        break;
      case 'monthly':
        current.setMonth(current.getMonth() + this.recurrencePattern.interval);
        break;
      case 'yearly':
        current.setFullYear(current.getFullYear() + this.recurrencePattern.interval);
        break;
    }

    // Check if we've reached the end date for recurrence
    if (this.recurrencePattern.endDate && current > this.recurrencePattern.endDate) {
      break;
    }
  }

  return instances;
};

// Virtual for checking if schedule conflicts with another
scheduleSchema.virtual('conflicts').get(function() {
  // This would be implemented with a static method to check against other schedules
  return [];
});

// Index for better query performance
scheduleSchema.index({ user: 1 });
scheduleSchema.index({ startTime: 1 });
scheduleSchema.index({ endTime: 1 });
scheduleSchema.index({ status: 1 });
scheduleSchema.index({ type: 1 });
scheduleSchema.index({ subject: 1 });

// Ensure virtuals are included in JSON
scheduleSchema.set('toJSON', { virtuals: true });
scheduleSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Schedule', scheduleSchema);
