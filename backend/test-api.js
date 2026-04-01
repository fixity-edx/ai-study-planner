const axios = require('axios');

const API_URL = 'http://localhost:5000/api';
let token = '';

const testEmail = `test_${Date.now()}@example.com`;
const testPassword = 'password123';

async function runTests() {
    console.log('🚀 Starting API Link Testing...\n');

    try {
        // 1. Auth: Register
        console.log('--- Testing Auth: Register ---');
        const registerRes = await axios.post(`${API_URL}/auth/register`, {
            name: 'Test Student',
            email: testEmail,
            password: testPassword,
            role: 'USER'
        });
        console.log('✅ Register Success:', registerRes.data.success);
        token = registerRes.data.token;

        // 2. Auth: Login
        console.log('\n--- Testing Auth: Login ---');
        const loginRes = await axios.post(`${API_URL}/auth/login`, {
            email: testEmail,
            password: testPassword
        });
        console.log('✅ Login Success:', loginRes.data.success);
        token = loginRes.data.token;

        const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

        // 3. Subjects: Create
        console.log('\n--- Testing Subjects: Create ---');
        const subjectRes = await axios.post(`${API_URL}/subjects`, {
            name: 'Mathematics',
            description: 'Calculus and Algebra',
            color: '#FF5733',
            icon: 'Book'
        }, authHeaders);
        console.log('✅ Subject Created:', subjectRes.data.subject.name);
        const subjectId = subjectRes.data.subject._id;

        // 4. Tasks: Create
        console.log('\n--- Testing Tasks: Create ---');
        const taskRes = await axios.post(`${API_URL}/tasks`, {
            title: 'Finish Assignment 1',
            subject: subjectId,
            priority: 'high',
            dueDate: new Date(Date.now() + 86400000),
            estimatedDuration: 60
        }, authHeaders);
        console.log('✅ Task Created:', taskRes.data.task.title);

        // 5. AI: Chat
        console.log('\n--- Testing AI: Chat ---');
        const chatRes = await axios.post(`${API_URL}/ai/chat`, {
            message: 'Write a short study tip for math.'
        }, authHeaders);
        console.log('✅ AI Chat Response Received');
        console.log('AI:', chatRes.data.response.substring(0, 100) + '...');

        // 6. AI: Study Plan
        console.log('\n--- Testing AI: Study Plan ---');
        const planRes = await axios.post(`${API_URL}/ai/study-plan`, {
            subjects: ['Mathematics'],
            timeAvailable: 120,
            difficulty: 'intermediate'
        }, authHeaders);
        console.log('✅ AI Study Plan Generated:', planRes.data.studyPlan.title);

        // 7. AI: Suggestions
        console.log('\n--- Testing AI: Suggestions ---');
        const suggestionsRes = await axios.post(`${API_URL}/ai/study-suggestions`, {
            subject: 'Mathematics',
            difficulty: 'medium'
        }, authHeaders);
        console.log('✅ AI Suggestions Received:', suggestionsRes.data.suggestions.studyTechnique);

        // 8. AI: Performance Analysis
        console.log('\n--- Testing AI: Performance Analysis ---');
        const analysisRes = await axios.post(`${API_URL}/ai/performance-analysis`, {
            timeframe: 'week'
        }, authHeaders);
        console.log('✅ AI Performance Analysis Received:', analysisRes.data.analysis.summary.substring(0, 100) + '...');

        // 9. AI: Optimize Schedule
        console.log('\n--- Testing AI: Optimize Schedule ---');
        const optimizeRes = await axios.post(`${API_URL}/ai/optimize-schedule`, {
            currentSchedule: [],
            constraints: { focusDays: 'All', priority: 'balanced' }
        }, authHeaders);
        console.log('✅ AI Schedule Optimization Received');

        console.log('\n✨ All critical API links tested successfully!');
    } catch (error) {
        console.error('\n❌ API Test Failed!');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('Error:', error.message);
        }
        process.exit(1);
    }
}

runTests();
