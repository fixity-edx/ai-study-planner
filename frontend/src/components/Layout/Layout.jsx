import React from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import Sidebar from './Sidebar'
import Header from './Header'
import MobileNavigation from './MobileNavigation'

const Layout = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Don't show layout for auth pages
  const isAuthPage = ['/login', '/register', '/admin-login'].includes(location.pathname)
  
  if (isAuthPage) {
    return <Outlet />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop Sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <Sidebar />
      </div>

      {/* Main Content */}
      <div className="lg:pl-64">
        <Header />
        
        <main className="flex-1">
          <div className="py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <Outlet />
            </div>
          </div>
        </main>

        {/* Mobile Navigation */}
        <MobileNavigation />
      </div>
    </div>
  )
}

export default Layout
