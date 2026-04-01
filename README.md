# AI-Powered Study Planner & Reminder App

A full-stack MERN application that helps students plan, manage, and optimize their study routines through intelligent scheduling, reminders, progress tracking, and AI-driven performance analysis.

## Features

### Key Features
- **Intelligent Study Planning**: AI-generated study plans based on subjects, goals, and availability.
- **Task Management**: Comprehensive task tracking with priorities and deadlines.
- **Performance Analytics**: AI-driven analysis of study habits and productivity trends.
- **Smart Suggestions**: Personalized study techniques and resource recommendations.
- **Schedule Optimization**: AI-powered timetable optimization for maximum efficiency.
- **Interactive Assistant**: Deep-context AI chatbot for real-time study help.
- **Progress Tracking**: Visual charts and streak monitoring.
- **Notification System**: Smart reminders for upcoming tasks and sessions.

## Tech Stack

### Frontend
- React.js
- Tailwind CSS
- Framer Motion
- Chart.js / Recharts
- Responsive UI system

### Backend
- Node.js
- Express.js
- JWT Authentication
- Role-based access control (RBAC)

### Database
- MongoDB
- Mongoose

### AI Integration
- Grok API
- NLP processing
- AI scheduling models
- AI analytics engine

## Installation

1. Clone the repository
2. Install dependencies for both frontend and backend
3. Set up environment variables
4. Start the development servers

## Environment Variables

Create a `.env` file in the backend directory:

```
# Server
PORT=5000

# MongoDB
MONGODB_URI=your_mongodb_uri

# JWT
JWT_SECRET=your_jwt_secret

# AI API (Grok/Llama)
GROK_API_KEY=your_api_key
GROK_API_URL=https://api.groq.com/openai/v1/chat/completions
GROK_MODEL=llama-3.1-8b-instant
```

## Security Model
- **JWT Authentication**: Secure token-based authentication.
- **Resource Ownership**: Users can only access and modify their own study data.
- **Input Validation**: Strict validation for all API endpoints.

## Authentication Roles
- **STUDENT (User)**: Access to all study features, AI assistant, and personal analytics.

## Getting Started

### Backend
```bash
cd backend
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm start
```

The application will be available at `http://localhost:3000` and the backend API at `http://localhost:5000`.

## API Testing Results

All critical API endpoints have been verified for the current student-only version.

| Endpoint | Method | Purpose | Result |
| :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | User Registration | ✅ Success |
| `/api/auth/login` | `POST` | User Authentication | ✅ Success |
| `/api/subjects` | `POST` | Create Study Subject | ✅ Success |
| `/api/tasks` | `POST` | Create Student Task | ✅ Success |
| `/api/ai/chat` | `POST` | AI Assistant Chat | ✅ Success |
| `/api/ai/study-plan` | `POST` | Plan Generation | ✅ Success |
| `/api/ai/study-suggestions` | `POST` | Strategy Generation | ✅ Success |
| `/api/ai/performance-analysis` | `POST` | Progress Insights | ✅ Success |
| `/api/ai/optimize-schedule` | `POST` | Timetable Optimization | ✅ Success |

*Tests performed on: February 9, 2026*

