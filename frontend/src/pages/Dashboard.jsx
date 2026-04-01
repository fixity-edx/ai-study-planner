import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { apiService } from '../utils/api'
import {
  BookOpen,
  CheckSquare,
  Calendar,
  TrendingUp,
  Clock,
  Target,
  Brain,
  AlertCircle,
  Plus,
  ArrowRight
} from 'lucide-react'
import { formatDuration, formatRelativeTime, getStatusColor, getPriorityColor } from '../utils/helpers'
import LoadingSpinner from '../components/UI/LoadingSpinner'

const Dashboard = () => {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [recentTasks, setRecentTasks] = useState([])
  const [upcomingSchedule, setUpcomingSchedule] = useState([])
  const [recentProgress, setRecentProgress] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [statsRes, tasksRes, scheduleRes, progressRes] = await Promise.all([
        apiService.progress.getAnalytics({ timeframe: 'week' }),
        apiService.tasks.getAll({ limit: 5, sort: 'createdAt', order: 'desc' }),
        apiService.schedules.getAll({ limit: 5, upcoming: true }),
        apiService.progress.getAll({ limit: 5, sort: 'date', order: 'desc' })
      ])

      setStats(statsRes.data.analytics)
      setRecentTasks(tasksRes.data.tasks)
      setUpcomingSchedule(scheduleRes.data.schedules)
      setRecentProgress(progressRes.data.progress)
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-2xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">
          Welcome back, {user?.name}! 👋
        </h1>
        <p className="text-primary-100">
          Ready to continue your learning journey? Here's what's happening today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Study Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatDuration(stats?.totalStudyTime || 0)}
              </p>
              <p className="text-xs text-gray-500">This week</p>
            </div>
            <div className="p-3 bg-primary-100 rounded-lg">
              <Clock className="h-6 w-6 text-primary-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Tasks</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.tasksCompleted || 0}/{stats?.totalTasks || 0}
              </p>
              <p className="text-xs text-gray-500">Completed</p>
            </div>
            <div className="p-3 bg-success-100 rounded-lg">
              <CheckSquare className="h-6 w-6 text-success-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Subjects</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.activeSubjects || 0}
              </p>
              <p className="text-xs text-gray-500">Active</p>
            </div>
            <div className="p-3 bg-warning-100 rounded-lg">
              <BookOpen className="h-6 w-6 text-warning-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Productivity</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round(stats?.averageProductivity || 0)}%
              </p>
              <p className="text-xs text-gray-500">Average</p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Tasks */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="card-header">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Recent Tasks</h3>
                <Link to="/tasks" className="btn-ghost btn-sm flex items-center">
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="card-body">
              {recentTasks.length > 0 ? (
                <div className="space-y-4">
                  {recentTasks.map((task) => (
                    <div key={task._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className={`w-2 h-2 rounded-full bg-${getPriorityColor(task.priority)}-500`} />
                        <div>
                          <p className="font-medium text-gray-900">{task.title}</p>
                          <p className="text-sm text-gray-500">{task.subject?.name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`badge badge-${getStatusColor(task.status)}`}>
                          {task.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckSquare className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-600">No tasks yet</p>
                  <Link to="/tasks" className="btn-primary btn-sm mt-4 inline-flex items-center">
                    <Plus className="h-4 w-4 mr-2" />
                    Create your first task
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* AI Insights */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <Brain className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900">AI Insights</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="flex items-start space-x-2">
                  <Target className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-900">Focus Recommendation</p>
                    <p className="text-sm text-blue-700 mt-1">
                      Your most productive hours are 9-11 AM. Schedule important study sessions during this time.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-green-50 rounded-lg">
                <div className="flex items-start space-x-2">
                  <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-900">Progress Alert</p>
                    <p className="text-sm text-green-700 mt-1">
                      Great progress! You're 15% ahead of your weekly study goal.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-lg">
                <div className="flex items-start space-x-2">
                  <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-900">Burnout Risk</p>
                    <p className="text-sm text-amber-700 mt-1">
                      Consider taking a break. You've studied for 4 hours straight today.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <Link to="/ai-assistant" className="btn-primary w-full mt-4 flex items-center justify-center">
              <Brain className="h-4 w-4 mr-2" />
              Get AI Analysis
            </Link>
          </div>
        </div>
      </div>

      {/* Upcoming Schedule */}
      <div className="card">
        <div className="card-header">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Upcoming Schedule</h3>
            <Link to="/schedule" className="btn-ghost btn-sm flex items-center">
              View calendar
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="card-body">
          {upcomingSchedule.length > 0 ? (
            <div className="space-y-4">
              {upcomingSchedule.map((schedule) => (
                <div key={schedule._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className={`w-2 h-2 rounded-full bg-${getTypeColor(schedule.type)}-500`} />
                    <div>
                      <p className="font-medium text-gray-900">{schedule.title}</p>
                      <p className="text-sm text-gray-500">
                        {formatRelativeTime(schedule.startTime)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`badge badge-${getTypeColor(schedule.type)}`}>
                      {schedule.type}
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      {formatDuration(schedule.getDuration?.() || 0)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Calendar className="mx-auto h-12 w-12 text-gray-400" />
              <p className="mt-2 text-sm text-gray-600">No upcoming events</p>
              <Link to="/schedule" className="btn-primary btn-sm mt-4 inline-flex items-center">
                <Plus className="h-4 w-4 mr-2" />
                Schedule something
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const getTypeColor = (type) => {
  const colors = {
    study: 'primary',
    break: 'success',
    exam: 'error',
    assignment: 'warning',
    project: 'primary',
    reading: 'secondary',
    review: 'warning',
    other: 'secondary',
    leisure: 'success',
  }
  return colors[type] || 'secondary'
}

export default Dashboard
