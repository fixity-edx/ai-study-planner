import React from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { 
  LayoutDashboard,
  BookOpen,
  CheckSquare,
  Calendar,
  TrendingUp,
  Bot,
  Menu
} from 'lucide-react'

const MobileNavigation = () => {
  const { user } = useAuth()

  const navigation = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
      roles: ['USER', 'MENTOR', 'ADMIN']
    },
    {
      name: 'Subjects',
      href: '/subjects',
      icon: BookOpen,
      roles: ['USER', 'MENTOR', 'ADMIN']
    },
    {
      name: 'Tasks',
      href: '/tasks',
      icon: CheckSquare,
      roles: ['USER', 'MENTOR', 'ADMIN']
    },
    {
      name: 'Schedule',
      href: '/schedule',
      icon: Calendar,
      roles: ['USER', 'MENTOR', 'ADMIN']
    },
    {
      name: 'Progress',
      href: '/progress',
      icon: TrendingUp,
      roles: ['USER', 'MENTOR', 'ADMIN']
    },
  ]

  const filteredNavigation = navigation.filter(item => 
    item.roles.includes(user?.role)
  )

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="grid grid-cols-5 gap-1 px-2 py-2">
        {filteredNavigation.slice(0, 5).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'text-primary-600 bg-primary-50'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`
              }
            >
              <Icon className="h-5 w-5 mb-1" />
              <span className="text-xs font-medium truncate">{item.name}</span>
            </NavLink>
          )
        })}
        
        {/* More menu button for additional items */}
        {filteredNavigation.length > 5 && (
          <button className="flex flex-col items-center justify-center py-2 px-1 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-all duration-200">
            <Menu className="h-5 w-5 mb-1" />
            <span className="text-xs font-medium">More</span>
          </button>
        )}
      </div>
    </div>
  )
}

export default MobileNavigation
