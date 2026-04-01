import React, { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { apiService } from '../utils/api'
import {
  User,
  Mail,
  Calendar,
  MapPin,
  Edit,
  Save,
  X,
  Camera,
  Shield,
  BookOpen,
  Target,
  Clock
} from 'lucide-react'
import { formatDate } from '../utils/helpers'
import LoadingSpinner from '../components/UI/LoadingSpinner'

const ProfilePage = () => {
  const { user, updateUser } = useAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    profile: {
      bio: '',
      education: '',
      experience: '',
      timezone: 'UTC',
      studyPreferences: {
        preferredStudyTime: '',
        studyDuration: 60,
        breakDuration: 15,
        subjects: []
      }
    }
  })

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        profile: {
          bio: user.profile?.bio || '',
          education: user.profile?.education || '',
          experience: user.profile?.experience || '',
          timezone: user.profile?.timezone || 'UTC',
          studyPreferences: {
            preferredStudyTime: user.profile?.studyPreferences?.preferredStudyTime || '',
            studyDuration: user.profile?.studyPreferences?.studyDuration || 60,
            breakDuration: user.profile?.studyPreferences?.breakDuration || 15,
            subjects: user.profile?.studyPreferences?.subjects || []
          }
        }
      })
    }
    fetchUserStats()
  }, [user])

  const fetchUserStats = async () => {
    try {
      // This would be a real API call to get user statistics
      // For now, we'll use mock data
      setStats({
        totalStudyTime: 2450, // minutes
        studyStreak: 7,
        completedTasks: 23,
        totalSubjects: 5,
        joinDate: user?.createdAt || new Date()
      })
    } catch (error) {
      console.error('Error fetching user stats:', error)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    if (name.includes('.')) {
      const [parent, child] = name.split('.')
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      await updateUser(formData)
      setIsEditing(false)
    } catch (error) {
      console.error('Error updating profile:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setIsEditing(false)
    // Reset form data to original user data
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        profile: {
          bio: user.profile?.bio || '',
          education: user.profile?.education || '',
          experience: user.profile?.experience || '',
          timezone: user.profile?.timezone || 'UTC',
          studyPreferences: {
            preferredStudyTime: user.profile?.studyPreferences?.preferredStudyTime || '',
            studyDuration: user.profile?.studyPreferences?.studyDuration || 60,
            breakDuration: user.profile?.studyPreferences?.breakDuration || 15,
            subjects: user.profile?.studyPreferences?.subjects || []
          }
        }
      })
    }
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
          <p className="text-gray-600">Manage your account information</p>
        </div>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`btn ${isEditing ? 'btn-secondary' : 'btn-primary'}`}
        >
          {isEditing ? (
            <>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </>
          ) : (
            <>
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="card">
            <div className="card-body">
              <div className="text-center">
                {/* Avatar */}
                <div className="relative inline-block">
                  <div className="w-24 h-24 bg-primary-100 rounded-full flex items-center justify-center">
                    <User className="h-12 w-12 text-primary-600" />
                  </div>
                  {isEditing && (
                    <button className="absolute bottom-0 right-0 p-2 bg-primary-600 text-white rounded-full hover:bg-primary-700">
                      <Camera className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <h2 className="mt-4 text-xl font-bold text-gray-900">{user.name}</h2>
                <p className="text-gray-600 font-medium">Student</p>

                <div className="mt-4 space-y-2 text-sm text-gray-600">
                  <div className="flex items-center justify-center space-x-2">
                    <Calendar className="h-4 w-4" />
                    <span>Joined {formatDate(user.createdAt)}</span>
                  </div>
                  <div className="flex items-center justify-center space-x-2">
                    <MapPin className="h-4 w-4" />
                    <span>{user.profile?.timezone || 'UTC'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Card */}
          <div className="card mt-6">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">Statistics</h3>
            </div>
            <div className="card-body space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="text-sm text-gray-600">Study Time</span>
                </div>
                <span className="text-sm font-medium text-gray-900">
                  {Math.floor((stats?.totalStudyTime || 0) / 60)}h {((stats?.totalStudyTime || 0) % 60)}m
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Target className="h-4 w-4 text-green-600" />
                  <span className="text-sm text-gray-600">Current Streak</span>
                </div>
                <span className="text-sm font-medium text-gray-900">{stats?.studyStreak || 0} days</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <BookOpen className="h-4 w-4 text-purple-600" />
                  <span className="text-sm text-gray-600">Subjects</span>
                </div>
                <span className="text-sm font-medium text-gray-900">{stats?.totalSubjects || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Target className="h-4 w-4 text-orange-600" />
                  <span className="text-sm text-gray-600">Completed Tasks</span>
                </div>
                <span className="text-sm font-medium text-gray-900">{stats?.completedTasks || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">Profile Information</h3>
            </div>
            <div className="card-body">
              {isEditing ? (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Basic Information */}
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Basic Information</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Full Name
                        </label>
                        <input
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Email Address
                        </label>
                        <input
                          type="email"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          className="input"
                          disabled
                        />
                        <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                      </div>
                    </div>
                  </div>

                  {/* Profile Details */}
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Profile Details</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Bio
                        </label>
                        <textarea
                          name="profile.bio"
                          value={formData.profile.bio}
                          onChange={handleChange}
                          rows={3}
                          className="input"
                          placeholder="Tell us about yourself..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Education
                        </label>
                        <input
                          type="text"
                          name="profile.education"
                          value={formData.profile.education}
                          onChange={handleChange}
                          className="input"
                          placeholder="Your educational background"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Study Level
                        </label>
                        <input
                          type="text"
                          name="profile.experience"
                          value={formData.profile.experience}
                          onChange={handleChange}
                          className="input"
                          placeholder="e.g. Undergraduate, Grade 12"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Timezone
                        </label>
                        <select
                          name="profile.timezone"
                          value={formData.profile.timezone}
                          onChange={handleChange}
                          className="input"
                        >
                          <option value="UTC">UTC</option>
                          <option value="EST">EST</option>
                          <option value="PST">PST</option>
                          <option value="CST">CST</option>
                          <option value="MST">MST</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Study Preferences */}
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Study Preferences</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Preferred Study Time
                        </label>
                        <select
                          name="profile.studyPreferences.preferredStudyTime"
                          value={formData.profile.studyPreferences.preferredStudyTime}
                          onChange={handleChange}
                          className="input"
                        >
                          <option value="">Select preference</option>
                          <option value="morning">Morning (6AM - 12PM)</option>
                          <option value="afternoon">Afternoon (12PM - 6PM)</option>
                          <option value="evening">Evening (6PM - 12AM)</option>
                          <option value="night">Night (12AM - 6AM)</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Study Duration (minutes)
                          </label>
                          <input
                            type="number"
                            name="profile.studyPreferences.studyDuration"
                            value={formData.profile.studyPreferences.studyDuration}
                            onChange={handleChange}
                            className="input"
                            min="15"
                            max="180"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Break Duration (minutes)
                          </label>
                          <input
                            type="number"
                            name="profile.studyPreferences.breakDuration"
                            value={formData.profile.studyPreferences.breakDuration}
                            onChange={handleChange}
                            className="input"
                            min="5"
                            max="30"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-primary"
                    >
                      {loading ? (
                        <>
                          <LoadingSpinner size="sm" className="mr-2" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          Save Changes
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* Basic Information */}
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Basic Information</h4>
                    <div className="space-y-3">
                      <div className="flex items-center space-x-3">
                        <User className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="text-sm text-gray-600">Full Name</p>
                          <p className="font-medium text-gray-900">{user.name}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Mail className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="text-sm text-gray-600">Email Address</p>
                          <p className="font-medium text-gray-900">{user.email}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Profile Details */}
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Profile Details</h4>
                    <div className="space-y-3">
                      {user.profile?.bio && (
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Bio</p>
                          <p className="text-gray-900">{user.profile.bio}</p>
                        </div>
                      )}
                      {user.profile?.education && (
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Education</p>
                          <p className="text-gray-900">{user.profile.education}</p>
                        </div>
                      )}
                      {user.profile?.experience && (
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Study Level</p>
                          <p className="text-gray-900">{user.profile.experience}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Timezone</p>
                        <p className="text-gray-900">{user.profile?.timezone || 'UTC'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Study Preferences */}
                  {user.profile?.studyPreferences && (
                    <div>
                      <h4 className="text-md font-medium text-gray-900 mb-4">Study Preferences</h4>
                      <div className="space-y-3">
                        {user.profile.studyPreferences.preferredStudyTime && (
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Preferred Study Time</p>
                            <p className="text-gray-900 capitalize">
                              {user.profile.studyPreferences.preferredStudyTime}
                            </p>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Study Duration</p>
                            <p className="text-gray-900">
                              {user.profile.studyPreferences.studyDuration} minutes
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Break Duration</p>
                            <p className="text-gray-900">
                              {user.profile.studyPreferences.breakDuration} minutes
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProfilePage
