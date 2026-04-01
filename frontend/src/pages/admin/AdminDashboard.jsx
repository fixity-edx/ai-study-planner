import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { apiService } from '../../utils/api'
import { 
  Users, 
  TrendingUp, 
  BookOpen, 
  Activity,
  Server,
  AlertTriangle,
  Eye,
  Settings,
  BarChart3,
  Clock,
  CheckCircle
} from 'lucide-react'
import { formatDuration, formatRelativeTime } from '../../utils/helpers'
import LoadingSpinner from '../../components/UI/LoadingSpinner'

const AdminDashboard = () => {
  const { user } = useAuth()
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const response = await apiService.admin.getDashboard()
      setDashboardData(response.data.dashboard)
    } catch (error) {
      console.error('Error fetching admin dashboard data:', error)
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

  const { users, content, activity, systemHealth, userGrowth } = dashboardData || {}

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-red-600 to-orange-600 rounded-2xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">
          Admin Dashboard
        </h1>
        <p className="text-red-100">
          System overview and management controls
        </p>
      </div>

      {/* System Status */}
      <div className="card">
        <div className="card-header">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Server className="h-5 w-5 text-green-600" />
              <h3 className="text-lg font-semibold text-gray-900">System Status</h3>
            </div>
            <span className="badge badge-success">All Systems Operational</span>
          </div>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <div>
                <p className="font-medium text-gray-900">API Server</p>
                <p className="text-sm text-gray-500">Uptime: 99.9%</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <div>
                <p className="font-medium text-gray-900">Database</p>
                <p className="text-sm text-gray-500">Connected</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <div>
                <p className="font-medium text-gray-900">AI Service</p>
                <p className="text-sm text-gray-500">Operational</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {users?.total || 0}
              </p>
              <p className="text-xs text-green-600">+{users?.recentRegistrations || 0} this month</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Active Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {users?.active || 0}
              </p>
              <p className="text-xs text-gray-500">{users?.activationRate || 0}% activation rate</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Content Items</p>
              <p className="text-2xl font-bold text-gray-900">
                {(content?.subjects || 0) + (content?.tasks || 0) + (content?.progress || 0)}
              </p>
              <p className="text-xs text-gray-500">Across all modules</p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <BookOpen className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Study Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatDuration(content?.progress?.totalStudyTime || 0)}
              </p>
              <p className="text-xs text-gray-500">This week</p>
            </div>
            <div className="p-3 bg-orange-100 rounded-lg">
              <Clock className="h-6 w-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Growth Chart */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">User Growth</h3>
              <button className="btn-ghost btn-sm">
                <BarChart3 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
              <div className="text-center">
                <BarChart3 className="mx-auto h-12 w-12 text-gray-400" />
                <p className="mt-2 text-sm text-gray-600">Growth chart visualization</p>
                <p className="text-xs text-gray-500">
                  {userGrowth?.length || 0} months of data
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Recent Activity</h3>
              <button className="btn-ghost btn-sm">
                <Activity className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500"></div>
                  <div>
                    <p className="font-medium text-gray-900">New user registration</p>
                    <p className="text-sm text-gray-500">Student account created</p>
                  </div>
                </div>
                <p className="text-sm text-gray-500">2 min ago</p>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  <div>
                    <p className="font-medium text-gray-900">Study session completed</p>
                    <p className="text-sm text-gray-500">2 hours of mathematics</p>
                  </div>
                </div>
                <p className="text-sm text-gray-500">15 min ago</p>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                  <div>
                    <p className="font-medium text-gray-900">AI plan generated</p>
                    <p className="text-sm text-gray-500">Personalized study schedule</p>
                  </div>
                </div>
                <p className="text-sm text-gray-500">1 hour ago</p>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                  <div>
                    <p className="font-medium text-gray-900">Task completed</p>
                    <p className="text-sm text-gray-500">Physics assignment</p>
                  </div>
                </div>
                <p className="text-sm text-gray-500">2 hours ago</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
          </div>
          <div className="card-body space-y-3">
            <button className="btn-primary w-full justify-start">
              <Users className="h-4 w-4 mr-2" />
              Manage Users
            </button>
            <button className="btn-secondary w-full justify-start">
              <Settings className="h-4 w-4 mr-2" />
              System Settings
            </button>
            <button className="btn-secondary w-full justify-start">
              <BarChart3 className="h-4 w-4 mr-2" />
              View Analytics
            </button>
            <button className="btn-secondary w-full justify-start">
              <AlertTriangle className="h-4 w-4 mr-2" />
              System Logs
            </button>
          </div>
        </div>

        {/* System Metrics */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900">System Metrics</h3>
          </div>
          <div className="card-body space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">CPU Usage</span>
              <span className="text-sm font-medium text-gray-900">23%</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Memory Usage</span>
              <span className="text-sm font-medium text-gray-900">1.2GB</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Database Size</span>
              <span className="text-sm font-medium text-gray-900">245MB</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">API Requests</span>
              <span className="text-sm font-medium text-gray-900">1,247/hr</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Response Time</span>
              <span className="text-sm font-medium text-gray-900">45ms</span>
            </div>
          </div>
        </div>

        {/* Alerts */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h3 className="text-lg font-semibold text-gray-900">System Alerts</h3>
            </div>
          </div>
          <div className="card-body">
            <div className="space-y-3">
              <div className="p-3 bg-green-50 rounded-lg">
                <div className="flex items-start space-x-2">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-900">All Systems Normal</p>
                    <p className="text-sm text-green-700 mt-1">
                      No critical issues detected
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-lg">
                <div className="flex items-start space-x-2">
                  <AlertTriangle className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-900">Scheduled Maintenance</p>
                    <p className="text-sm text-blue-700 mt-1">
                      Server update planned for Sunday 2AM
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard
