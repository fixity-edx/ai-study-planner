import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { apiService } from '../../utils/api'
import { 
  Users, 
  TrendingUp, 
  BookOpen, 
  Target,
  Clock,
  Award,
  AlertCircle,
  Eye,
  MessageSquare,
  Calendar
} from 'lucide-react'
import { formatDuration, formatRelativeTime } from '../../utils/helpers'
import LoadingSpinner from '../../components/UI/LoadingSpinner'

const MentorDashboard = () => {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [students, setStudents] = useState([])
  const [recentActivity, setRecentActivity] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMentorData()
  }, [])

  const fetchMentorData = async () => {
    try {
      const [statsRes, studentsRes, activityRes] = await Promise.all([
        apiService.users.getStats(),
        apiService.users.getAll({ limit: 5, role: 'USER' }),
        // This would be a custom endpoint for mentor-specific activity
        apiService.progress.getAll({ limit: 5 })
      ])

      setStats(statsRes.data.stats)
      setStudents(studentsRes.data.users)
      setRecentActivity(activityRes.data.progress)
    } catch (error) {
      console.error('Error fetching mentor dashboard data:', error)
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
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">
          Mentor Dashboard
        </h1>
        <p className="text-purple-100">
          Monitor and guide your students' learning journey
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Students</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.students || 0}
              </p>
              <p className="text-xs text-gray-500">Active learners</p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <Users className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Progress</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round(stats?.avgProductivity || 0)}%
              </p>
              <p className="text-xs text-gray-500">Productivity</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Study Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatDuration(stats?.totalStudyTime || 0)}
              </p>
              <p className="text-xs text-gray-500">This week</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Clock className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Achievements</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.completedTasks || 0}
              </p>
              <p className="text-xs text-gray-500">Tasks completed</p>
            </div>
            <div className="p-3 bg-yellow-100 rounded-lg">
              <Award className="h-6 w-6 text-yellow-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Students List */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="card-header">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Your Students</h3>
                <button className="btn-ghost btn-sm">
                  View all
                  <Eye className="ml-1 h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="card-body">
              {students.length > 0 ? (
                <div className="space-y-4">
                  {students.map((student) => (
                    <div key={student._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                          <Users className="h-5 w-5 text-purple-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-sm text-gray-500">{student.email}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center space-x-2">
                          <span className="badge badge-success">
                            Active
                          </span>
                          <button className="btn-ghost btn-sm">
                            <MessageSquare className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Last seen: {formatRelativeTime(student.lastLogin)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Users className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-600">No students assigned yet</p>
                  <button className="btn-primary btn-sm mt-4">
                    <Users className="h-4 w-4 mr-2" />
                    Invite students
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-6">
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
            </div>
            <div className="card-body space-y-3">
              <button className="btn-primary w-full justify-start">
                <MessageSquare className="h-4 w-4 mr-2" />
                Send Message
              </button>
              <button className="btn-secondary w-full justify-start">
                <Calendar className="h-4 w-4 mr-2" />
                Schedule Session
              </button>
              <button className="btn-secondary w-full justify-start">
                <Target className="h-4 w-4 mr-2" />
                Set Goals
              </button>
              <button className="btn-secondary w-full justify-start">
                <BookOpen className="h-4 w-4 mr-2" />
                Review Progress
              </button>
            </div>
          </div>

          {/* Mentor Insights */}
          <div className="card">
            <div className="card-header">
              <div className="flex items-center space-x-2">
                <AlertCircle className="h-5 w-5 text-amber-600" />
                <h3 className="text-lg font-semibold text-gray-900">Insights</h3>
              </div>
            </div>
            <div className="card-body">
              <div className="space-y-4">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <TrendingUp className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-blue-900">Performance Trend</p>
                      <p className="text-sm text-blue-700 mt-1">
                        Student productivity increased by 12% this week
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-green-50 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Target className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-green-900">Goal Achievement</p>
                      <p className="text-sm text-green-700 mt-1">
                        3 students completed their weekly goals
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-amber-900">Attention Needed</p>
                      <p className="text-sm text-amber-700 mt-1">
                        2 students haven't studied in 3 days
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">Recent Student Activity</h3>
        </div>
        <div className="card-body">
          {recentActivity.length > 0 ? (
            <div className="space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <div>
                      <p className="font-medium text-gray-900">
                        {activity.user?.name} studied {activity.subject?.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatDuration(activity.studyTime)} • Productivity: {activity.productivity?.score}/10
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">
                      {formatRelativeTime(activity.date)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Clock className="mx-auto h-12 w-12 text-gray-400" />
              <p className="mt-2 text-sm text-gray-600">No recent activity</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MentorDashboard
