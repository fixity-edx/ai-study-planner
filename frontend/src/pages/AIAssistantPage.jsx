import React, { useState, useEffect } from 'react'
import { apiService } from '../utils/api'
import {
  Bot,
  Send,
  Sparkles,
  Brain,
  Target,
  TrendingUp,
  Clock,
  BookOpen,
  MessageSquare,
  Plus,
  Lightbulb,
  Calendar,
  CheckCircle,
  AlertCircle
} from 'lucide-react'
import LoadingSpinner from '../components/UI/LoadingSpinner'
import toast from 'react-hot-toast'

const AIAssistantPage = () => {
  const [activeTab, setActiveTab] = useState('chat')
  const [chatMessages, setChatMessages] = useState([])
  const [currentMessage, setCurrentMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [loading, setLoading] = useState(false)

  // Data States
  const [studyPlan, setStudyPlan] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [performance, setPerformance] = useState(null)
  const [optimizedSchedule, setOptimizedSchedule] = useState(null)

  // Form States
  const [planForm, setPlanForm] = useState({
    subjects: '',
    goals: '',
    timeAvailable: 60,
    difficulty: 'intermediate'
  })

  const [suggestionForm, setSuggestionForm] = useState({
    subject: '',
    currentTask: '',
    difficulty: 'medium',
    timeAvailable: 30
  })

  const [optimizeForm, setOptimizeForm] = useState({
    focusDays: 'Weekdays',
    priority: 'balanced'
  })

  const quickActions = [
    {
      icon: Target,
      title: 'Generate Study Plan',
      description: 'Get a personalized study schedule',
      action: 'study-plan'
    },
    {
      icon: TrendingUp,
      title: 'Performance Analysis',
      description: 'Analyze your learning progress',
      action: 'performance'
    },
    {
      icon: Lightbulb,
      title: 'Study Suggestions',
      description: 'Get personalized study tips',
      action: 'suggestions'
    },
    {
      icon: Clock,
      title: 'Optimize Schedule',
      description: 'AI-powered schedule optimization',
      action: 'optimize'
    }
  ]

  useEffect(() => {
    // Add welcome message
    setChatMessages([
      {
        id: 1,
        type: 'assistant',
        content: 'Hello! I\'m your AI study assistant. I can help you create study plans, analyze your performance, and provide personalized learning recommendations. How can I assist you today?',
        timestamp: new Date()
      }
    ])
  }, [])

  const handleSendMessage = async () => {
    if (!currentMessage.trim()) return

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: currentMessage,
      timestamp: new Date()
    }

    setChatMessages([...chatMessages, userMessage])
    setCurrentMessage('')
    setIsTyping(true)

    try {
      const response = await apiService.ai.chat({
        message: currentMessage
      })

      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.data.response,
        timestamp: new Date()
      }

      setChatMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      console.error('Error sending message:', error)
      const errorMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      }
      setChatMessages(prev => [...prev, errorMessage])
    } finally {
      setIsTyping(false)
    }
  }

  const handleQuickAction = (action) => {
    setActiveTab(action)
  }

  const generateStudyPlan = async (e) => {
    e.preventDefault()
    if (!planForm.subjects.trim()) {
      toast.error('Please enter at least one subject')
      return
    }

    setLoading(true)
    try {
      const subjectList = planForm.subjects.split(',').map(s => s.trim()).filter(s => s)
      const goalList = planForm.goals.split(',').map(s => s.trim()).filter(s => s)

      const response = await apiService.ai.generateStudyPlan({
        subjects: subjectList,
        goals: goalList,
        timeAvailable: Number(planForm.timeAvailable),
        difficulty: planForm.difficulty
      })

      setStudyPlan(response.data.studyPlan)
      toast.success('Study plan generated!')
    } catch (error) {
      console.error('Error generating plan:', error)
      toast.error('Failed to generate study plan')
    } finally {
      setLoading(false)
    }
  }

  const generateSuggestions = async (e) => {
    e.preventDefault()
    if (!suggestionForm.subject.trim()) {
      toast.error('Please enter a subject')
      return
    }

    setLoading(true)
    try {
      const response = await apiService.ai.getStudySuggestions({
        subject: suggestionForm.subject,
        currentTask: suggestionForm.currentTask,
        difficulty: suggestionForm.difficulty,
        timeAvailable: Number(suggestionForm.timeAvailable)
      })

      setSuggestions([response.data.suggestions])
      toast.success('Suggestions generated!')
    } catch (error) {
      console.error('Error generating suggestions:', error)
      toast.error('Failed to get suggestions')
    } finally {
      setLoading(false)
    }
  }

  const analyzePerformance = async () => {
    setLoading(true)
    try {
      const response = await apiService.ai.getPerformanceAnalysis({
        timeframe: 'month'
      })
      setPerformance(response.data.analysis)
      toast.success('Analysis complete!')
    } catch (error) {
      console.error('Error analyzing performance:', error)
      toast.error('Failed to analyze performance')
    } finally {
      setLoading(false)
    }
  }

  const optimizeSchedule = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      // First, get the current schedule to optimize
      const scheduleRes = await apiService.schedules.getAll({ upcoming: true })

      const response = await apiService.ai.optimizeSchedule({
        currentSchedule: scheduleRes.data.schedules,
        constraints: optimizeForm
      })

      setOptimizedSchedule(response.data.optimizedSchedule)
      toast.success('Schedule optimized!')
    } catch (error) {
      console.error('Error optimizing schedule:', error)
      toast.error('Failed to optimize schedule')
    } finally {
      setLoading(false)
    }
  }

  // Effect to auto-trigger performance analysis when tab is clicked for the first time
  useEffect(() => {
    if (activeTab === 'performance' && !performance) {
      analyzePerformance()
    }
  }, [activeTab])

  return (
    <div className="h-full flex flex-col bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">AI Assistant</h1>
            <p className="text-sm text-gray-500">Your intelligent learning companion</p>
          </div>
          <div className="flex items-center space-x-2 bg-primary-50 px-3 py-1 rounded-full">
            <Sparkles className="h-4 w-4 text-primary-600" />
            <span className="text-xs font-medium text-primary-700">Powered by LLaMA 3.1</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 mt-6 bg-gray-100 p-1 rounded-lg max-w-3xl">
          {[
            { id: 'chat', label: 'Chat', icon: MessageSquare },
            { id: 'study-plan', label: 'Study Plan', icon: Target },
            { id: 'performance', label: 'Performance', icon: TrendingUp },
            { id: 'suggestions', label: 'Suggestions', icon: Lightbulb },
            { id: 'optimize', label: 'Optimize', icon: Clock }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all duration-200 flex items-center justify-center space-x-2 ${activeTab === tab.id
                ? 'bg-white text-primary-600 shadow-sm ring-1 ring-gray-200'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50'
                }`}
            >
              <tab.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 max-w-7xl mx-auto w-full">

        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-[600px] flex flex-col">
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {chatMessages.length === 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
                  {quickActions.map((action, index) => (
                    <button
                      key={index}
                      onClick={() => handleQuickAction(action.action)}
                      className="p-4 border border-gray-200 rounded-xl hover:border-primary-300 hover:bg-primary-50 transition-all text-left group"
                    >
                      <div className="flex items-center space-x-3 mb-2">
                        <div className="p-2 bg-primary-100 rounded-lg text-primary-600 group-hover:bg-white">
                          <action.icon className="h-5 w-5" />
                        </div>
                        <h3 className="font-semibold text-gray-900">{action.title}</h3>
                      </div>
                      <p className="text-sm text-gray-500 pl-[52px]">{action.description}</p>
                    </button>
                  ))}
                </div>
              )}

              {chatMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] px-5 py-3 rounded-2xl ${message.type === 'user'
                      ? 'bg-primary-600 text-white rounded-tr-none'
                      : 'bg-gray-100 text-gray-900 rounded-tl-none'
                      }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    <p className={`text-[10px] mt-1 text-right ${message.type === 'user' ? 'text-primary-200' : 'text-gray-500'
                      }`}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 px-4 py-3 rounded-2xl rounded-tl-none flex items-center space-x-2">
                    <LoadingSpinner size="sm" />
                    <span className="text-sm text-gray-500">AI is thinking...</span>
                  </div>
                </div>
              )}
            </div>
            <div className="border-t border-gray-200 p-4">
              <div className="flex items-center space-x-3">
                <input
                  type="text"
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Ask me anything..."
                  className="flex-1 input bg-gray-50 border-gray-200 focus:bg-white"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!currentMessage.trim() || isTyping}
                  className="btn-primary p-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Study Plan Tab */}
        {activeTab === 'study-plan' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Input Form */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:col-span-1 h-fit">
              <div className="flex items-center space-x-2 mb-6">
                <Target className="h-5 w-5 text-primary-600" />
                <h3 className="text-lg font-bold text-gray-900">Configure Plan</h3>
              </div>

              <form onSubmit={generateStudyPlan} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Subjects</label>
                  <input
                    type="text"
                    value={planForm.subjects}
                    onChange={(e) => setPlanForm({ ...planForm, subjects: e.target.value })}
                    placeholder="Math, Physics, History..."
                    className="input w-full"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Comma separated</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Goals</label>
                  <textarea
                    value={planForm.goals}
                    onChange={(e) => setPlanForm({ ...planForm, goals: e.target.value })}
                    placeholder="Prepare for finals, complete chapter 5..."
                    className="input w-full h-24 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Time (min)</label>
                    <input
                      type="number"
                      value={planForm.timeAvailable}
                      onChange={(e) => setPlanForm({ ...planForm, timeAvailable: e.target.value })}
                      className="input w-full"
                      min="15"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                    <select
                      value={planForm.difficulty}
                      onChange={(e) => setPlanForm({ ...planForm, difficulty: e.target.value })}
                      className="input w-full"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center space-x-2 py-2.5"
                >
                  {loading ? (
                    <LoadingSpinner size="sm" className="text-white" />
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate Plan</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Results Display */}
            <div className="lg:col-span-2 space-y-6">
              {studyPlan ? (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">{studyPlan.title}</h2>
                      <p className="text-gray-600">{studyPlan.description}</p>
                    </div>
                    <button
                      onClick={() => {
                        const planText = `${studyPlan.title}\n\n${studyPlan.description}\n\nWeekly Schedule:\n${studyPlan.weeklySchedule?.map(d => `${d.day}:\n${d.sessions?.map(s => `- ${s.time}: ${s.subject} (${s.activity})`).join('\n')}`).join('\n\n')}`
                        navigator.clipboard.writeText(planText)
                        toast.success('Plan copied to clipboard!')
                      }}
                      className="btn-ghost btn-sm text-primary-600 flex items-center space-x-1"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Copy Plan</span>
                    </button>
                  </div>

                  {/* Weekly Schedule */}
                  <div className="mb-8">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                      <Calendar className="h-5 w-5 mr-2 text-primary-600" />
                      Weekly Schedule
                    </h3>
                    <div className="grid gap-4">
                      {studyPlan.weeklySchedule?.map((day, index) => (
                        <div key={index} className="bg-gray-50 rounded-lg p-4 border border-gray-100">
                          <h4 className="font-semibold text-primary-700 mb-3">{day.day}</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                            {day.sessions?.map((session, idx) => (
                              <div key={idx} className="bg-white p-3 rounded-md shadow-sm border border-gray-100 flex flex-col justify-between gap-2 h-full hover:shadow-md transition-shadow">
                                <div className="flex items-center space-x-3">
                                  <span className="text-xs font-mono bg-primary-50 px-2 py-1 rounded text-primary-700 font-bold shrink-0">
                                    {session.time}
                                  </span>
                                  <span className="font-semibold text-gray-900 truncate">{session.subject}</span>
                                </div>
                                <div className="text-sm text-gray-600 font-medium">
                                  {session.activity}
                                </div>
                                {session.technique && (
                                  <div className="flex items-center text-[10px] uppercase tracking-wider font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full w-fit">
                                    <Bot className="h-3 w-3 mr-1" />
                                    {session.technique}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Milestones */}
                  {studyPlan.milestones && studyPlan.milestones.length > 0 && (
                    <div className="mb-8">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                        <Target className="h-5 w-5 mr-2 text-primary-600" />
                        Milestones
                      </h3>
                      <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 divide-y divide-gray-200">
                        {studyPlan.milestones.map((milestone, idx) => (
                          <div key={idx} className="py-3 first:pt-0 last:pb-0">
                            <div className="flex items-center justify-between mb-1">
                              <h4 className="font-bold text-gray-900">{milestone.title}</h4>
                              <span className="text-xs font-medium text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full">
                                {milestone.targetDate}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600">{milestone.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tips & Recommendations */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-amber-50 rounded-xl p-5 border border-amber-100">
                      <h4 className="font-semibold text-amber-900 mb-3 flex items-center">
                        <Lightbulb className="h-4 w-4 mr-2" />
                        Study Tips
                      </h4>
                      <ul className="space-y-2">
                        {studyPlan.tips?.map((tip, idx) => (
                          <li key={idx} className="text-sm text-amber-800 flex items-start">
                            <span className="mr-2 text-amber-500 font-bold">•</span>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-blue-50 rounded-xl p-5 border border-blue-100">
                      <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Recommendations
                      </h4>
                      <ul className="space-y-2">
                        {studyPlan.recommendations?.map((rec, idx) => (
                          <li key={idx} className="text-sm text-blue-800 flex items-start">
                            <span className="mr-2 text-blue-500 font-bold">•</span>
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center h-full flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center mb-4">
                    <Brain className="h-8 w-8 text-primary-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Ready to plan?</h3>
                  <p className="text-gray-500 max-w-sm">
                    Enter your subjects and goals on the left to generate a personalized AI study plan tailored just for you.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Performance Tab */}
        {activeTab === 'performance' && (
          <div className="max-w-4xl mx-auto">
            {loading && !performance ? (
              <div className="text-center py-12">
                <LoadingSpinner size="lg" />
                <p className="mt-4 text-gray-500">Analyzing your performance data...</p>
              </div>
            ) : performance ? (
              <div className="space-y-6">
                {/* Summary Card */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2 bg-purple-100 rounded-lg">
                      <TrendingUp className="h-6 w-6 text-purple-600" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">Performance Check-in</h2>
                  </div>
                  <p className="text-gray-700 bg-purple-50 p-4 rounded-lg leading-relaxed border border-purple-100">
                    {performance.summary}
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  {/* Strengths */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center text-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Key Strengths
                    </h3>
                    <ul className="space-y-3">
                      {performance.strengths?.map((str, idx) => (
                        <li key={idx} className="flex items-start text-gray-700 bg-green-50/50 p-3 rounded-lg">
                          <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 mr-2 shrink-0" />
                          <span className="text-sm">{str}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Areas for Improvement */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center text-lg">
                      <div className="w-2 h-2 bg-amber-500 rounded-full mr-2"></div>
                      Areas for Growth
                    </h3>
                    <ul className="space-y-3">
                      {performance.improvements?.map((imp, idx) => (
                        <li key={idx} className="flex items-start text-gray-700 bg-amber-50/50 p-3 rounded-lg">
                          <TrendingUp className="h-4 w-4 text-amber-600 mt-0.5 mr-2 shrink-0" />
                          <span className="text-sm">{imp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-primary-600 to-indigo-700 rounded-xl shadow-lg p-6 text-white">
                  <h3 className="font-bold text-lg mb-2 flex items-center">
                    <Sparkles className="h-5 w-5 mr-2" />
                    Assistant Insights
                  </h3>
                  <p className="text-primary-100 mb-6 italic">"{performance.motivationalMessage}"</p>

                  <div className="bg-white/10 rounded-lg p-4 backdrop-blur-sm">
                    <h4 className="font-semibold text-white mb-2 text-sm uppercase tracking-wider opacity-80">Recommended Actions</h4>
                    <ul className="space-y-1">
                      {performance.nextSteps?.map((step, idx) => (
                        <li key={idx} className="text-sm text-white flex items-center">
                          <span className="mr-2">→</span> {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-xl shadow-sm">
                <TrendingUp className="mx-auto h-16 w-16 text-gray-300" />
                <h3 className="mt-4 text-lg font-medium text-gray-900">No Analysis Yet</h3>
                <p className="text-gray-500 mb-6">Analyze your data to uncover insights.</p>
                <button onClick={analyzePerformance} className="btn-primary">
                  Start Analysis
                </button>
              </div>
            )}
          </div>
        )}

        {/* Suggestions Tab */}
        {activeTab === 'suggestions' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:col-span-1 h-fit">
              <div className="flex items-center space-x-2 mb-6">
                <Lightbulb className="h-5 w-5 text-primary-600" />
                <h3 className="text-lg font-bold text-gray-900">Get Advice</h3>
              </div>

              <form onSubmit={generateSuggestions} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={suggestionForm.subject}
                    onChange={(e) => setSuggestionForm({ ...suggestionForm, subject: e.target.value })}
                    placeholder="e.g. Calculus"
                    className="input w-full"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Current Task</label>
                  <input
                    type="text"
                    value={suggestionForm.currentTask}
                    onChange={(e) => setSuggestionForm({ ...suggestionForm, currentTask: e.target.value })}
                    placeholder="e.g. Solving integrals"
                    className="input w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Time (min)</label>
                    <input
                      type="number"
                      value={suggestionForm.timeAvailable}
                      onChange={(e) => setSuggestionForm({ ...suggestionForm, timeAvailable: e.target.value })}
                      className="input w-full"
                      min="10"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                    <select
                      value={suggestionForm.difficulty}
                      onChange={(e) => setSuggestionForm({ ...suggestionForm, difficulty: e.target.value })}
                      className="input w-full"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center space-x-2 py-2.5"
                >
                  {loading ? (
                    <LoadingSpinner size="sm" className="text-white" />
                  ) : (
                    <>
                      <Lightbulb className="h-4 w-4" />
                      <span>Get Tips</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-6">
              {suggestions.length > 0 ? (
                <div className="space-y-6">
                  {suggestions.map((suggestion, index) => (
                    <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                      <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-center justify-between">
                        <h4 className="font-bold text-amber-900 flex items-center">
                          <Sparkles className="h-4 w-4 mr-2" />
                          {suggestion.studyTechnique}
                        </h4>
                      </div>
                      <div className="p-6 space-y-6">
                        {/* Time Breakdown */}
                        <div>
                          <h5 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">Suggested Flow</h5>
                          <div className="space-y-3">
                            {suggestion.timeBreakdown?.map((item, idx) => (
                              <div key={idx} className="flex items-start">
                                <div className="bg-gray-100 rounded px-2 py-1 text-xs font-mono text-gray-600 mr-3 mt-0.5 w-16 text-center shrink-0">
                                  {item.duration}m
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{item.activity}</p>
                                  <p className="text-xs text-gray-500">{item.description}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                          <div>
                            <h5 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">Focus Tips</h5>
                            <ul className="space-y-2">
                              {suggestion.focusTips?.map((tip, idx) => (
                                <li key={idx} className="text-sm text-gray-600 flex items-start">
                                  <span className="text-amber-500 mr-2">•</span> {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h5 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">Resources</h5>
                            <ul className="space-y-2">
                              {suggestion.resources?.map((res, idx) => (
                                <li key={idx} className="text-sm text-gray-600 flex items-start">
                                  <BookOpen className="h-3 w-3 mt-1 mr-2 text-primary-500 shrink-0" />
                                  <span>{res.title} <span className="text-xs text-gray-400">({res.type})</span></span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-100">
                          <p className="text-sm text-gray-600 italic">"{suggestion.motivation}"</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center h-full flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4">
                    <Lightbulb className="h-8 w-8 text-amber-500" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Need advice?</h3>
                  <p className="text-gray-500 max-w-sm">
                    Tell us what you're working on, and get instant, personalized study strategies and resource recommendations.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Optimize Tab */}
        {activeTab === 'optimize' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:col-span-1 h-fit">
              <div className="flex items-center space-x-2 mb-6">
                <Clock className="h-5 w-5 text-primary-600" />
                <h3 className="text-lg font-bold text-gray-900">Optimization Settings</h3>
              </div>

              <form onSubmit={optimizeSchedule} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Focus Days</label>
                  <select
                    value={optimizeForm.focusDays}
                    onChange={(e) => setOptimizeForm({ ...optimizeForm, focusDays: e.target.value })}
                    className="input w-full"
                  >
                    <option value="Weekdays">Weekdays Only</option>
                    <option value="Weekends">Weekends Only</option>
                    <option value="All">All Week</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Optimization Priority</label>
                  <select
                    value={optimizeForm.priority}
                    onChange={(e) => setOptimizeForm({ ...optimizeForm, priority: e.target.value })}
                    className="input w-full"
                  >
                    <option value="balanced">Balanced</option>
                    <option value="academic">Academic (Heavy Study)</option>
                    <option value="wellness">Wellness (More Breaks)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center space-x-2 py-2.5"
                >
                  {loading ? (
                    <LoadingSpinner size="sm" className="text-white" />
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Optimize Now</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-6">
              {optimizedSchedule ? (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex justify-between items-start mb-6">
                    <h3 className="text-xl font-bold text-gray-900">Optimized Result</h3>
                    <div className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-xs font-bold border border-green-100">
                      {optimizedSchedule.productivityGain || "+15% Efficiency"}
                    </div>
                  </div>

                  <div className="space-y-6">
                    {/* Schedule Grid */}
                    <div className="grid gap-4">
                      {optimizedSchedule.optimizedSchedule?.map((day, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-4 border border-gray-100">
                          <h4 className="font-bold text-gray-900 mb-3">{day.day}</h4>
                          <div className="space-y-2">
                            {day.sessions?.map((session, sIdx) => (
                              <div key={sIdx} className="bg-white p-3 rounded-lg border border-gray-100 flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <div className="text-xs font-mono text-gray-500 bg-gray-50 px-2 py-1 rounded">
                                    {session.startTime} - {session.endTime}
                                  </div>
                                  <span className="font-medium text-gray-900">{session.subject}</span>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${session.priority === 'high' ? 'bg-red-50 text-red-600' :
                                    session.priority === 'medium' ? 'bg-amber-50 text-amber-600' :
                                      'bg-blue-50 text-blue-600'
                                  }`}>
                                  {session.priority}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Improvements */}
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="p-4 bg-primary-50 rounded-xl border border-primary-100">
                        <h4 className="text-sm font-bold text-primary-900 mb-2 uppercase tracking-wide">Key Changes</h4>
                        <ul className="space-y-1">
                          {optimizedSchedule.improvements?.map((imp, i) => (
                            <li key={i} className="text-xs text-primary-800 flex items-start">
                              <span className="mr-2">✓</span> {imp}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
                        <h4 className="text-sm font-bold text-purple-900 mb-2 uppercase tracking-wide">AI Recommendation</h4>
                        <ul className="space-y-1">
                          {optimizedSchedule.recommendations?.map((rec, i) => (
                            <li key={i} className="text-xs text-purple-800 flex items-start">
                              <span className="mr-2">💡</span> {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center h-full flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center mb-4">
                    <Clock className="h-8 w-8 text-primary-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Optimize your time</h3>
                  <p className="text-gray-500 max-w-sm">
                    Let AI analyze your current habits and schedule to find the most productive times for you to study.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default AIAssistantPage
