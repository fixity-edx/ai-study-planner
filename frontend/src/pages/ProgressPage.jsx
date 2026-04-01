import React, { useState, useEffect } from 'react'
import { apiService } from '../utils/api'
import { 
  TrendingUp, 
  Calendar,
  Clock,
  Target,
  Brain,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react'
import { formatDuration, formatPercentage } from '../utils/helpers'
import LoadingSpinner from '../components/UI/LoadingSpinner'

const ProgressPage = () => {
  const [analytics, setAnalytics] = useState(null)
  const [trends, setTrends] = useState([])
  const [subjectAnalytics, setSubjectAnalytics] = useState([])
  const [loading, setLoading] = useState(true)
  const [timeframe, setTimeframe] = useState('month')

  useEffect(() => {
    fetchProgressData()
  }, [timeframe])

  const fetchProgressData = async () => {
    try {
      const [analyticsRes, trendsRes, subjectRes] = await Promise.all([
        apiService.progress.getAnalytics({ timeframe }),
        apiService.progress.getTrends({ timeframe }),
        apiService.progress.getSubjectAnalytics({ timeframe })
      ])

      setAnalytics(analyticsRes.data.analytics)
      setTrends(trendsRes.data.trends)
      setSubjectAnalytics(subjectRes.data.subjectAnalytics)
    } catch (error) {
      console.error('Error fetching progress data:', error)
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Progress & Analytics</h1>
          <p className="text-gray-600">Track your learning journey and performance</p>
        </div>
        <select
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value)}
          className="input"
        >
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="quarter">This Quarter</option>
          <option value="year">This Year</option>
        </select>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Study Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatDuration(analytics?.totalStudyTime || 0)}
              </p>
              <p className="text-xs text-gray-500">{timeframe}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Clock className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Productivity</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round(analytics?.averageProductivity || 0)}%
              </p>
              <p className="text-xs text-gray-500">Focus score</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <Target className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Study Sessions</p>
              <p className="text-2xl font-bold text-gray-900">
                {analytics?.studySessions || 0}
              </p>
              <p className="text-xs text-gray-500">Total sessions</p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <Calendar className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Current Streak</p>
              <p className="text-2xl font-bold text-gray-900">
                {analytics?.currentStreak || 0}
              </p>
              <p className="text-xs text-gray-500">Days in a row</p>
            </div>
            <div className="p-3 bg-orange-100 rounded-lg">
              <Activity className="h-6 w-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Study Trends */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900">Study Trends</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
              <div className="text-center">
                <BarChart3 className="mx-auto h-12 w-12 text-gray-400" />
                <p className="mt-2 text-sm text-gray-600">Study time visualization</p>
                <p className="text-xs text-gray-500">
                  {trends.length} data points
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Subject Distribution */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <PieChart className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900">Subject Distribution</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              {subjectAnalytics.length > 0 ? (
                subjectAnalytics.map((subject, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div 
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: subject.subject?.color }}
                      />
                      <span className="text-sm font-medium text-gray-900">
                        {subject.subject?.name}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {formatDuration(subject.totalStudyTime)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {subject.sessions} sessions
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <PieChart className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-600">No subject data available</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="card">
        <div className="card-header">
          <div className="flex items-center space-x-2">
            <Brain className="h-5 w-5 text-primary-600" />
            <h3 className="text-lg font-semibold text-gray-900">Performance Metrics</h3>
          </div>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 relative">
                <svg className="transform -rotate-90 w-20 h-20">
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#e5e7eb"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#3b82f6"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${(analytics?.averageProductivity || 0) * 2.26} 226`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-gray-900">
                    {Math.round(analytics?.averageProductivity || 0)}%
                  </span>
                </div>
              </div>
              <h4 className="font-medium text-gray-900">Productivity</h4>
              <p className="text-sm text-gray-600">Average focus score</p>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 relative">
                <svg className="transform -rotate-90 w-20 h-20">
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#e5e7eb"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#10b981"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${(analytics?.averageFocus || 0) * 2.26} 226`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-gray-900">
                    {Math.round(analytics?.averageFocus || 0)}%
                  </span>
                </div>
              </div>
              <h4 className="font-medium text-gray-900">Focus</h4>
              <p className="text-sm text-gray-600">Concentration level</p>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 relative">
                <svg className="transform -rotate-90 w-20 h-20">
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#e5e7eb"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="#f59e0b"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${(analytics?.averageEnergy || 0) * 2.26} 226`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-gray-900">
                    {Math.round(analytics?.averageEnergy || 0)}%
                  </span>
                </div>
              </div>
              <h4 className="font-medium text-gray-900">Energy</h4>
              <p className="text-sm text-gray-600">Energy level</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Progress */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">Recent Progress</h3>
        </div>
        <div className="card-body">
          <div className="space-y-4">
            {trends.slice(-5).reverse().map((trend, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500"></div>
                  <div>
                    <p className="font-medium text-gray-900">
                      {formatDuration(trend.totalStudyTime)} studied
                    </p>
                    <p className="text-sm text-gray-500">
                      {trend.sessions} sessions • {Math.round(trend.avgProductivity)}% productivity
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">{trend.date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProgressPage
