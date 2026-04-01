const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'admin123';

let studentToken = null;
let adminToken = null;
let currentStudentId = null;
let createdSubjectId = null;

// Helper function to handle requests
async function makeRequest(method, url, data = null, token = null) {
    try {
        const config = {
            method,
            url: `${BASE_URL}${url}`,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            data
        };
        const response = await axios(config);
        return { success: true, status: response.status, data: response.data };
    } catch (error) {
        return {
            success: false,
            status: error.response ? error.response.status : 500,
            message: error.response?.data?.message || error.message,
            data: error.response?.data
        };
    }
}

async function runTests() {
    console.log('🚀 Starting API Tests...');
    let passCount = 0;
    let failCount = 0;

    const assert = (condition, message) => {
        if (condition) {
            console.log(`✅ PASS: ${message}`);
            passCount++;
        } else {
            console.error(`❌ FAIL: ${message}`);
            failCount++;
        }
    };

    // 1. Check Server Health
    // Note: The health check is at root `/`, not `/api/`
    try {
        const res = await axios.get('http://localhost:5000/');
        assert(res.status === 200 && res.data.status === 'healthy', 'Server Health Check');
    } catch (e) {
        assert(false, `Server Health Check failed: ${e.message}`);
    }

    // 2. Register Student
    const studentEmail = `student_${Date.now()}@test.com`;
    const studentPassword = 'password123';
    const registerRes = await makeRequest('POST', '/auth/register', {
        name: 'Test Student',
        email: studentEmail,
        password: studentPassword,
        role: 'USER'
    });

    assert(registerRes.success && registerRes.status === 201, 'Register Student');
    if (registerRes.success) {
        studentToken = registerRes.data.token;
        currentStudentId = registerRes.data.user._id;
    }

    // 3. Login Student
    const loginRes = await makeRequest('POST', '/auth/login', {
        email: studentEmail,
        password: studentPassword
    });
    assert(loginRes.success && loginRes.status === 200, 'Login Student');
    if (loginRes.success) {
        // confirm token works
        const meRes = await makeRequest('GET', '/auth/me', null, loginRes.data.token);
        assert(meRes.success, 'Get Student Profile (Protected Route)');
    }

    // 4. Admin Login
    const adminLoginRes = await makeRequest('POST', '/auth/admin-login', {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD
    });
    assert(adminLoginRes.success && adminLoginRes.status === 200, 'Admin Login');

    if (adminLoginRes.success) {
        adminToken = adminLoginRes.data.token;
        // 5. Test Admin Protected Route
        // EXPECTED FAIL: If my hypothesis is correct, this will fail because admin user is not in DB
        const adminMeRes = await makeRequest('GET', '/auth/me', null, adminToken);
        if (!adminMeRes.success && adminMeRes.message === 'Invalid token. User not found.') {
            console.log('⚠️  Confirmed Issue: Admin token valid but user not found in DB (Middleware issue)');
            failCount++;
        } else if (adminMeRes.success) {
            assert(true, 'Get Admin Profile (Protected Route) - Unexpected Success if bug exists');
        } else {
            assert(false, `Get Admin Profile (Protected Route) failed with: ${adminMeRes.message}`);
        }
    }

    if (studentToken) {
        // 6. Create Subject
        const subjectData = {
            name: 'Mathematics',
            code: 'MATH101',
            color: '#FF5733',
            goals: { targetGrade: 'A', weeklyStudyHours: 10 }
        };
        const createSubRes = await makeRequest('POST', '/subjects', subjectData, studentToken);
        assert(createSubRes.success && createSubRes.status === 201, 'Create Subject');
        if (createSubRes.success) {
            createdSubjectId = createSubRes.data.subject._id;
        }

        // 7. Get Subjects
        const getSubRes = await makeRequest('GET', '/subjects', null, studentToken);
        assert(getSubRes.success && Array.isArray(getSubRes.data.subjects), 'Get All Subjects');

        if (createdSubjectId) {
            // 8. Update Subject
            const updateSubRes = await makeRequest('PUT', `/subjects/${createdSubjectId}`, {
                name: 'Advanced Mathematics'
            }, studentToken);
            assert(updateSubRes.success, 'Update Subject');

            // 9. Get Single Subject (verify update)
            const getSingleSubRes = await makeRequest('GET', `/subjects/${createdSubjectId}`, null, studentToken);
            assert(getSingleSubRes.success && getSingleSubRes.data.subject.name === 'Advanced Mathematics', 'Get Single Subject & Verify Update');

            // 10. Delete Subject
            const deleteSubRes = await makeRequest('DELETE', `/subjects/${createdSubjectId}`, null, studentToken);
            assert(deleteSubRes.success, 'Delete Subject');

        }

        // 11. Create Task
        const taskData = {
            title: 'Complete Algebra Assignment',
            description: 'Chapter 5 exercises 1-10',
            dueDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
            priority: 'high', // Lowercase to be safe, though validated via isIn which might be case sensitive? Check model/validator. Validator says isIn(['low', ...]) so needs to be lowercase.
            status: 'pending',
            estimatedDuration: 60, // Added required field
            subject: createdSubjectId
        };

        // Re-create subject since I deleted it in step 10
        const recreateSubRes = await makeRequest('POST', '/subjects', {
            name: 'Mathematics (Restored)',
            code: 'MATH101-R',
            color: '#33FF57',
            goals: { targetGrade: 'A', weeklyStudyHours: 10 }
        }, studentToken);

        let subjectIdForTask = null;
        if (recreateSubRes.success) {
            subjectIdForTask = recreateSubRes.data.subject._id;
            taskData.subject = subjectIdForTask;

            const createTaskRes = await makeRequest('POST', '/tasks', taskData, studentToken);
            assert(createTaskRes.success && createTaskRes.status === 201, 'Create Task');

            if (createTaskRes.success) {
                const taskId = createTaskRes.data.task._id;

                // 12. Get Tasks
                const getTasksRes = await makeRequest('GET', '/tasks', null, studentToken);
                assert(getTasksRes.success && getTasksRes.data.tasks.length > 0, 'Get All Tasks');

                // 13. Update Task
                const updateTaskRes = await makeRequest('PUT', `/tasks/${taskId}`, { status: 'completed' }, studentToken);
                assert(updateTaskRes.success, 'Update Task Status');

                // 14. Delete Task
                const deleteTaskRes = await makeRequest('DELETE', `/tasks/${taskId}`, null, studentToken);
                assert(deleteTaskRes.success, 'Delete Task');
            }
        } else {
            assert(false, 'Re-create Subject for Task Testing failed');
        }

        // 15. Create Schedule
        const scheduleData = {
            title: 'Math Study Session',
            type: 'study', // Lowercase
            startTime: new Date(Date.now() + 3600000).toISOString(),
            endTime: new Date(Date.now() + 7200000).toISOString(),
            subject: subjectIdForTask
        };
        const createScheduleRes = await makeRequest('POST', '/schedules', scheduleData, studentToken);
        assert(createScheduleRes.success && createScheduleRes.status === 201, 'Create Schedule');

        if (createScheduleRes.success) {
            const scheduleId = createScheduleRes.data.schedule._id;

            // 16. Get Schedules
            const getSchedulesRes = await makeRequest('GET', '/schedules', null, studentToken);
            assert(getSchedulesRes.success, 'Get Schedules');

            // Clean up schedule
            await makeRequest('DELETE', `/schedules/${scheduleId}`, null, studentToken);
        }

        // 17. Get Progress
        const getProgressRes = await makeRequest('GET', '/progress', null, studentToken);
        assert(getProgressRes.success, 'Get Progress Stats');

        // 18. AI Endpoint (Hit performance-analysis)
        const aiRes = await makeRequest('POST', '/ai/performance-analysis', {}, studentToken);
        if (aiRes.status === 500) {
            console.error(`❌ AI Endpoint Error Details: ${aiRes.message}`);
            // If message is "AI service temporarily unavailable", it's an external dependency issue.
            // We'll mark it as a warning but technically a "test failure" for the endpoint availability.
            assert(false, `AI Endpoint /performance-analysis returned 500: ${aiRes.message}`);
        } else {
            assert(true, `AI Endpoint Reachable (Status: ${aiRes.status})`);
        }
    }

    console.log('\n--- Test Summary ---');
    console.log(`Passed: ${passCount}`);
    console.log(`Failed: ${failCount}`);

    if (failCount > 0) {
        console.log('\n❌ Issues Detected!');
        process.exit(1);
    } else {
        console.log('\n✅ All Tests Passed!');
    }
}

runTests();
