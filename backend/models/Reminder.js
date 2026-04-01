const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Reminder title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  message: {
    type: String,
    required: [true, 'Reminder message is required'],
    maxlength: [500, 'Message cannot exceed 500 characters']
  },
  type: {
    type: String,
    enum: ['study', 'break', 'deadline', 'exam', 'assignment', 'goal', 'custom'],
    default: 'custom'
  },
  scheduledTime: {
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
      enum: ['once', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'once'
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
    specificTime: String // HH:MM format
  },
  relatedEntity: {
    entityType: {
      type: String,
      enum: ['Task', 'Schedule', 'Subject', 'Goal', 'none'],
      default: 'none'
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'relatedEntity.entityType'
    }
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['pending', 'sent', 'acknowledged', 'dismissed', 'cancelled'],
    default: 'pending'
  },
  deliveryMethods: [{
    type: {
      type: String,
      enum: ['notification', 'email', 'sms', 'push'],
      required: true
    },
    enabled: {
      type: Boolean,
      default: true
    },
    sent: {
      type: Boolean,
      default: false
    },
    sentAt: Date,
    response: String
  }],
  metadata: {
    color: {
      type: String,
      default: '#3B82F6',
      match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color']
    },
    icon: {
      type: String,
      default: '🔔'
    },
    sound: {
      type: String,
      default: 'default'
    },
    vibrate: {
      type: Boolean,
      default: true
    }
  },
  aiGenerated: {
    type: Boolean,
    default: false
  },
  aiOptimization: {
    optimalTime: Date,
    reason: String,
    confidence: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  response: {
    acknowledged: Boolean,
    dismissed: Boolean,
    snoozed: Boolean,
    snoozedUntil: Date,
    notes: String,
    respondedAt: Date
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastTriggered: Date,
  nextTrigger: Date,
  triggerCount: {
    type: Number,
    default: 0
  },
  maxTriggers: {
    type: Number,
    default: null // null means unlimited
  }
}, {
  timestamps: true
});

// Calculate next trigger time for recurring reminders
reminderSchema.methods.calculateNextTrigger = function() {
  if (!this.isRecurring || this.recurrencePattern.type === 'once') {
    return null;
  }

  const current = new Date(this.scheduledTime);
  const now = new Date();

  // Find the next occurrence after now
  while (current <= now) {
    switch (this.recurrencePattern.type) {
      case 'daily':
        current.setDate(current.getDate() + this.recurrencePattern.interval);
        break;
      case 'weekly':
        if (this.recurrencePattern.daysOfWeek.length > 0) {
          // Handle specific days of week
          const currentDay = current.getDay();
          const targetDays = this.recurrencePattern.daysOfWeek.map(day => {
            const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            return days.indexOf(day);
          }).sort();

          let nextDay = targetDays.find(day => day > currentDay);
          if (nextDay === undefined) {
            nextDay = targetDays[0];
            current.setDate(current.getDate() + (7 - currentDay + nextDay));
          } else {
            current.setDate(current.getDate() + (nextDay - currentDay));
          }
        } else {
          current.setDate(current.getDate() + (7 * this.recurrencePattern.interval));
        }
        break;
      case 'monthly':
        current.setMonth(current.getMonth() + this.recurrencePattern.interval);
        break;
      case 'yearly':
        current.setFullYear(current.getFullYear() + this.recurrencePattern.interval);
        break;
    }
  }

  // Check if we've exceeded the end date
  if (this.recurrencePattern.endDate && current > this.recurrencePattern.endDate) {
    return null;
  }

  return current;
};

// Check if reminder should be triggered now
reminderSchema.methods.shouldTrigger = function() {
  const now = new Date();
  return this.isActive && 
         this.status === 'pending' && 
         this.scheduledTime <= now &&
         (!this.maxTriggers || this.triggerCount < this.maxTriggers);
};

// Mark reminder as sent
reminderSchema.methods.markSent = function(deliveryMethod) {
  const method = this.deliveryMethods.find(m => m.type === deliveryMethod);
  if (method) {
    method.sent = true;
    method.sentAt = new Date();
  }
  
  this.lastTriggered = new Date();
  this.triggerCount += 1;
  
  // Check if this was the last trigger
  if (this.maxTriggers && this.triggerCount >= this.maxTriggers) {
    this.status = 'sent';
  } else if (this.isRecurring) {
    // Schedule next occurrence
    const nextTrigger = this.calculateNextTrigger();
    if (nextTrigger) {
      this.scheduledTime = nextTrigger;
      this.nextTrigger = nextTrigger;
    } else {
      this.status = 'sent';
    }
  } else {
    this.status = 'sent';
  }
};

// Acknowledge reminder
reminderSchema.methods.acknowledge = function(notes = '') {
  this.status = 'acknowledged';
  this.response.acknowledged = true;
  this.response.respondedAt = new Date();
  this.response.notes = notes;
};

// Dismiss reminder
reminderSchema.methods.dismiss = function(notes = '') {
  this.status = 'dismissed';
  this.response.dismissed = true;
  this.response.respondedAt = new Date();
  this.response.notes = notes;
};

// Snooze reminder
reminderSchema.methods.snooze = function(minutes = 15) {
  const snoozeUntil = new Date(Date.now() + minutes * 60 * 1000);
  this.status = 'pending';
  this.response.snoozed = true;
  this.response.snoozedUntil = snoozeUntil;
  this.scheduledTime = snoozeUntil;
  this.nextTrigger = snoozeUntil;
};

// Cancel reminder
reminderSchema.methods.cancel = function() {
  this.status = 'cancelled';
  this.isActive = false;
};

// Virtual for checking if reminder is overdue
reminderSchema.virtual('isOverdue').get(function() {
  return this.scheduledTime < new Date() && this.status === 'pending';
});

// Index for better query performance
reminderSchema.index({ user: 1 });
reminderSchema.index({ scheduledTime: 1 });
reminderSchema.index({ status: 1 });
reminderSchema.index({ type: 1 });
reminderSchema.index({ priority: 1 });

// Ensure virtuals are included in JSON
reminderSchema.set('toJSON', { virtuals: true });
reminderSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Reminder', reminderSchema);
