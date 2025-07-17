// Firebase Integration
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";
import { getDatabase, ref, set, get, onValue } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyBuuerQP9EobQFaL0lOr4Pk_l_1duF9L4Q",
    authDomain: "analysis-82e03.firebaseapp.com",
    databaseURL: "https://analysis-82e03-default-rtdb.firebaseio.com",
    projectId: "analysis-82e03",
    storageBucket: "analysis-82e03.firebasestorage.app",
    messagingSenderId: "471858799087",
    appId: "1:471858799087:web:a3b6adda8d782c00c5161a",
    measurementId: "G-XK8RDVT4N1"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const database = getDatabase(app);

const subjects = [
    { subject: "Accounting", chapters: ["Theoretical Framework", "Accounting Process", "BRS & Inventories", "Depreciation", "Bills of Exchange", "Final Accounts", "NPO Accounts", "Incomplete Records", "Partnership Accounts", "Company Accounts"] },
    { subject: "Business Law", chapters: ["Indian Contract Act", "Sale of Goods Act", "Indian Partnership Act", "LLP Act", "Companies Act", "Negotiable Instruments Act"] },
    { subject: "Quantitative Aptitude", chapters: ["Ratios & Proportions", "Equations", "Math of Finance", "Permutations & Combinations", "Sequences & Series", "Limits & Continuity", "Statistics - Central Tendency", "Dispersion", "Probability", "Correlation & Regression", "Index Numbers", "Logical Reasoning"] },
    { subject: "Economics", chapters: ["Introduction to Economics", "Demand & Supply", "Theory of Production", "Price Determination", "National Income", "Business Cycles", "Public Finance", "Money Market", "International Trade", "Indian Economy"] }
];

let schedule = [];
let currentView = 'list';
let weeklyChart, subjectChart, distributionChart;
let weeklyGoal = 50;
let timers = {};

function formatDate(date) {
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(date) {
    return `${formatDate(date)}, ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
}

function updateDateTime() {
    const now = new Date();
    document.getElementById('dateTime').textContent = formatDateTime(now);
}

function generateSchedule() {
    schedule = [];
    // Fixed start date - this should never change
    const startDate = new Date('2025-07-16T00:00:00+05:30'); // Updated to 16 July 2025
    const targetDate = new Date('2026-01-15T00:00:00+05:30'); // Target date as specified
    const totalDays = Math.ceil((targetDate - startDate) / (1000 * 60 * 60 * 24));

    for (let i = 0; i < totalDays; i++) {
        const currentDate = new Date(startDate);
        currentDate.setDate(startDate.getDate() + i);

        let dailyTasks = [];
        subjects.forEach(subject => {
            const totalChapters = subject.chapters.length;
            const daysPerChapter = Math.ceil(totalDays / totalChapters);
            const chapterIndex = Math.floor(i / daysPerChapter) % totalChapters;
            const chapter = subject.chapters[chapterIndex];

            dailyTasks.push({
                subject: subject.subject,
                chapter: chapter,
                hours: 2,
                id: `${i}-${subject.subject}`,
                completed: false,
                priority: false,
                reminder: false,
                notes: '',
                timeSpent: 0
            });
        });

        schedule.push({
            date: currentDate,
            formattedDate: formatDate(currentDate),
            day: i + 1, // Day number starts at 1 for 16 July 2025
            tasks: dailyTasks
        });
    }

    loadProgress();
    renderSchedule();
    updateProgress();
    renderSubjectProgress();
    renderMilestones();
    if (currentView === 'analytics') {
        renderAnalytics();
    }
}

function renderSchedule() {
    const container = document.getElementById('schedule');
    const searchTerm = document.getElementById('searchTasks').value.toLowerCase();
    const subjectFilter = document.getElementById('subjectFilter').value;
    const monthFilter = document.getElementById('monthFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const today = new Date();

    container.innerHTML = '';

    // Modified sorting: current and future dates first, then past dates at bottom
    const sortedSchedule = [...schedule].sort((a, b) => {
        const aIsPast = a.date < today.setHours(0, 0, 0, 0);
        const bIsPast = b.date < today.setHours(0, 0, 0, 0);
        
        // If one is past and other is not, put past dates at bottom
        if (aIsPast && !bIsPast) return 1;
        if (!aIsPast && bIsPast) return -1;
        
        // Within same category (past or current/future), sort by date
        return a.date - b.date;
    });

    sortedSchedule.forEach((day, index) => {
        if (monthFilter) {
            const [filterYear, filterMonth] = monthFilter.split('-').map(Number);
            // Correct month comparison - JavaScript months are 0-indexed
            if (day.date.getFullYear() !== filterYear || day.date.getMonth() !== filterMonth) {
                return; // Skip days that don't match the filter
            }
        }

        const filteredTasks = day.tasks.filter(task =>
            (task.subject.toLowerCase().includes(searchTerm) ||
             task.chapter.toLowerCase().includes(searchTerm)) &&
            (!subjectFilter || task.subject === subjectFilter) &&
            (!priorityFilter || (priorityFilter === 'high' && task.priority) || (priorityFilter === 'normal' && !task.priority)) &&
            (!statusFilter || (statusFilter === 'completed' && task.completed) || (statusFilter === 'pending' && !task.completed))
        );

        if (filteredTasks.length === 0) return;

        const completedTasks = day.tasks.filter(task => task.completed).length;
        const totalTasks = day.tasks.length;
        const dayProgress = Math.round((completedTasks / totalTasks) * 100);
        const isToday = day.date.toDateString() === today.toDateString();
        const isPast = day.date < today.setHours(0, 0, 0, 0);

        const block = document.createElement('div');
        block.className = `day-block ${completedTasks === totalTasks ? 'completed' : ''} ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}`;

        const formattedDate = `Day ${day.day} - ${day.date.getDate()} ${day.date.toLocaleString('en-US', { month: 'short' })} ${day.date.getFullYear()}${isPast ? ' (Passed)' : ''}`;
        const dateStyle = isPast ? 'color: red;' : '';

        const tasksHTML = filteredTasks.map(task => `
            <div class="task-item ${task.completed ? 'completed' : ''} ${task.priority ? 'priority' : ''} ${task.reminder ? 'reminder' : ''}">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} 
                       onchange="toggleTask('${task.id}')" id="${task.id}">
                <div class="task-text">
                    <strong>${task.subject}</strong>: ${task.chapter} (${task.hours}h)
                    ${task.priority ? '<span style="color: #e53e3e; margin-left: 8px;">★ Priority</span>' : ''}
                    <div style="font-size: 0.75rem; color: #718096;">Time Spent: ${formatTime(task.timeSpent)}</div>
                </div>
                <div>
                    <button class="priority-toggle" onclick="togglePriority('${task.id}')">
                        ${task.priority ? 'Remove Priority' : 'Mark Priority'}
                    </button>
                    <button class="reminder-toggle" onclick="toggleReminder('${task.id}')">
                        ${task.reminder ? 'Remove Reminder' : 'Set Reminder'}
                    </button>
                    <button class="timer-btn" onclick="toggleTimer('${task.id}')">
                        ${timers[task.id] ? 'Stop Timer' : 'Start Timer'}
                    </button>
                </div>
                <textarea class="task-note" placeholder="Add notes..." onchange="updateTaskNote('${task.id}', this.value)">${task.notes}</textarea>
            </div>
        `).join('');

        block.innerHTML = `
            <div class="day-header">
                <div class="day-title" style="${dateStyle}">${formattedDate}</div>
                <div class="day-progress">${dayProgress}% Complete</div>
            </div>
            <div class="task-list">
                ${tasksHTML}
            </div>
        `;

        container.appendChild(block);
    });
}

function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
}

function toggleTimer(taskId) {
    if (timers[taskId]) {
        clearInterval(timers[taskId]);
        delete timers[taskId];
    } else {
        timers[taskId] = setInterval(() => {
            const [dayIndex, subject] = taskId.split('-');
            const day = schedule[parseInt(dayIndex)];
            const task = day.tasks.find(t => t.subject === subject);
            if (task) {
                task.timeSpent += 1;
                saveProgress();
                renderSchedule();
                if (currentView === 'analytics') {
                    renderAnalytics();
                }
            }
        }, 1000);
    }
    renderSchedule();
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
    
    // Toggle body scroll based on sidebar state
    if (sidebar.classList.contains('open')) {
        document.body.classList.add('modal-open');
    } else {
        document.body.classList.remove('modal-open');
    }
}

function renderCalendar() {
    const calendar = document.getElementById('calendar');
    calendar.innerHTML = '';

    const monthFilter = document.getElementById('monthFilter').value;
    const today = new Date();

    schedule.forEach((day, index) => {
        if (monthFilter) {
            const [filterYear, filterMonth] = monthFilter.split('-').map(Number);
            if (day.date.getFullYear() !== filterYear || day.date.getMonth() !== filterMonth) {
                return; // Skip days that don't match the filter
            }
        }

        const completedTasks = day.tasks.filter(task => task.completed).length;
        const totalTasks = day.tasks.length;
        const progress = completedTasks / totalTasks;

        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';

        if (progress === 1) {
            dayElement.classList.add('completed');
        } else if (progress > 0) {
            dayElement.classList.add('partial');
        }

        dayElement.innerHTML = `
            <div style="font-size: 0.75rem; font-weight: 600;">${day.day}</div>
            <div style="font-size: 0.7rem; margin-top: 4px;">${Math.round(progress * 100)}%</div>
        `;

        dayElement.onclick = () => scrollToDay(index);
        calendar.appendChild(dayElement);
    });
}

function scrollToDay(dayIndex) {
    switchView('list');
    const dayBlocks = document.querySelectorAll('.day-block');
    if (dayBlocks[dayIndex]) {
        dayBlocks[dayIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function toggleTask(taskId) {
    const [dayIndex, subject] = taskId.split('-');
    const day = schedule[parseInt(dayIndex)];
    const task = day.tasks.find(t => t.subject === subject);

    if (task) {
        task.completed = !task.completed;
        saveProgress();
        updateProgress();
        renderSubjectProgress();
        renderMilestones();
        checkWeeklyGoal();
        if (currentView === 'list') {
            renderSchedule();
        } else if (currentView === 'calendar') {
            renderCalendar();
        } else if (currentView === 'analytics') {
            renderAnalytics();
        }
    }
}

function togglePriority(taskId) {
    const [dayIndex, subject] = taskId.split('-');
    const day = schedule[parseInt(dayIndex)];
    const task = day.tasks.find(t => t.subject === subject);

    if (task) {
        task.priority = !task.priority;
        saveProgress();
        renderSchedule();
    }
}

function toggleReminder(taskId) {
    const [dayIndex, subject] = taskId.split('-');
    const day = schedule[parseInt(dayIndex)];
    const task = day.tasks.find(t => t.subject === subject);

    if (task) {
        task.reminder = !task.reminder;
        saveProgress();
        renderSchedule();
    }
}

function updateTaskNote(taskId, note) {
    const [dayIndex, subject] = taskId.split('-');
    const day = schedule[parseInt(dayIndex)];
    const task = day.tasks.find(t => t.subject === subject);

    if (task) {
        task.notes = note;
        saveProgress();
    }
}

function updateProgress() {
    const totalTasks = schedule.reduce((sum, day) => sum + day.tasks.length, 0);
    const completedTasks = schedule.reduce((sum, day) =>
        sum + day.tasks.filter(task => task.completed).length, 0);

    const progressPercent = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0;

    const progressBar = document.getElementById('progress');
    const updateProgressBar = (start, end) => {
        progressBar.style.width = `${start}%`;
        if (start < end) {
            requestAnimationFrame(() => updateProgressBar(start + 0.5, end));
        }
    };
    updateProgressBar(parseFloat(progressBar.style.width) || 0, progressPercent);

    document.getElementById('totalProgress').textContent = progressPercent + '%';
    document.getElementById('completedTasks').textContent = completedTasks;

    const currentStreak = calculateStreak();
    document.getElementById('currentStreak').textContent = currentStreak;

    const today = new Date();
    const targetDate = new Date('2026-01-15T00:00:00+05:30');
    const daysRemaining = Math.max(0, Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24)));
    document.getElementById('daysRemaining').textContent = daysRemaining;
}

function calculateStreak() {
    let streak = 0;
    const today = new Date();
    const startDate = new Date(schedule[0].date);

    for (let i = schedule.length - 1; i >= 0; i--) {
        const day = schedule[i];
        const dayDate = new Date(startDate);
        dayDate.setDate(startDate.getDate() + i);

        if (dayDate > today) continue;

        const completedTasks = day.tasks.filter(task => task.completed).length;
        const totalTasks = day.tasks.length;

        if (completedTasks === totalTasks) {
            streak++;
        } else {
            break;
        }
    }

    return streak;
}

function renderSubjectProgress() {
    const container = document.getElementById('subjectProgress');
    container.innerHTML = '';

    // Define color classes for subjects
    const borderColors = ['border-blue', 'border-green', 'border-red', 'border-yellow'];

    subjects.forEach((subject, index) => {
        const subjectTasks = schedule.flatMap(day =>
            day.tasks.filter(task => task.subject === subject.subject)
        );
        const completedSubjectTasks = subjectTasks.filter(task => task.completed).length;
        const totalSubjectTasks = subjectTasks.length;
        const subjectProgress = totalSubjectTasks > 0 ?
            ((completedSubjectTasks / totalSubjectTasks) * 100).toFixed(1) : 0;

        const card = document.createElement('div');

        // Assign subject-card + a border color class based on index
        const colorClass = borderColors[index % borderColors.length];
        card.className = `subject-card ${colorClass}`;

        card.innerHTML = `
            <div class="subject-name">${subject.subject}</div>
            <div class="subject-bar">
                <div class="subject-progress-fill" style="width: ${subjectProgress}%"></div>
            </div>
            <div style="font-size: 0.75rem; color: #718096; margin-top: 4px;">
                ${completedSubjectTasks}/${totalSubjectTasks} tasks (${subjectProgress}%)
            </div>
        `;

        container.appendChild(card);
    });
}


function renderMilestones() {
    const container = document.getElementById('milestones');
    container.innerHTML = '';

    const totalTasks = schedule.reduce((sum, day) => sum + day.tasks.length, 0);
    const completedTasks = schedule.reduce((sum, day) =>
        sum + day.tasks.filter(task => task.completed).length, 0);
    const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    const milestones = [
        { threshold: 25, label: '25% Complete' },
        { threshold: 50, label: '50% Complete' },
        { threshold: 75, label: '75% Complete' },
        { threshold: 100, label: '100% Complete' }
    ];

    milestones.forEach(milestone => {
        const milestoneElement = document.createElement('div');
        milestoneElement.className = `milestone ${progressPercent >= milestone.threshold ? 'achieved' : ''}`;
        milestoneElement.textContent = milestone.label;
        container.appendChild(milestoneElement);
    });
}

function checkWeeklyGoal() {
    const weeklyData = [];
    for (let week = 0; week < Math.ceil(schedule.length / 7); week++) {
        const weekStart = week * 7;
        const weekEnd = Math.min(weekStart + 7, schedule.length);
        let weekCompleted = 0;
        let weekTotal = 0;

        for (let day = weekStart; day < weekEnd; day++) {
            if (schedule[day]) {
                const dayTasks = schedule[day].tasks;
                weekTotal += dayTasks.length;
                weekCompleted += dayTasks.filter(task => task.completed).length;
            }
        }

        weeklyData.push({
            week: week + 1,
            progress: weekTotal > 0 ? (weekCompleted / weekTotal) * 100 : 0
        });
    }

    const currentWeek = weeklyData[Math.floor((new Date() - new Date(schedule[0].date)) / (1000 * 60 * 60 * 24 * 7))];
    if (currentWeek && currentWeek.progress >= weeklyGoal) {
        alert(`Congratulations! You've achieved your weekly goal of ${weeklyGoal}% completion for Week ${currentWeek.week}!`);
    }
}

function switchView(view) {
    currentView = view;

    document.querySelectorAll('.sidebar-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[onclick="switchView('${view}')"]`)?.classList.add('active');

    document.getElementById('listView').classList.toggle('hidden', view !== 'list');
    document.getElementById('calendarView').classList.toggle('hidden', view !== 'calendar');
    document.getElementById('analyticsView').classList.toggle('hidden', view !== 'analytics');

    if (view === 'calendar') {
        renderCalendar();
    } else if (view === 'analytics') {
        renderAnalytics();
    }

    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('overlay');
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
        document.body.classList.remove('modal-open'); // Add this line to ensure body scroll is enabled
    }
}

function renderAnalytics() {
    // Weekly Progress Chart
    const weeklyData = calculateWeeklyProgress();
    renderWeeklyChart(weeklyData);

    // Subject Progress Chart
    const subjectData = calculateSubjectProgress();
    renderSubjectChart(subjectData);

    // Subject Distribution Chart
    const distributionData = calculateSubjectDistribution();
    renderDistributionChart(distributionData);

    // Insights
    renderInsights();
}

function calculateWeeklyProgress() {
    const weeklyData = [];
    const today = new Date();
    const startDate = new Date(schedule[0].date);
    
    for (let week = 0; week < Math.ceil(schedule.length / 7); week++) {
        const weekStart = week * 7;
        const weekEnd = Math.min(weekStart + 7, schedule.length);
        let weekCompleted = 0;
        let weekTotal = 0;
        let weekTimeSpent = 0;

        for (let day = weekStart; day < weekEnd; day++) {
            if (schedule[day]) {
                const dayTasks = schedule[day].tasks;
                weekTotal += dayTasks.length;
                weekCompleted += dayTasks.filter(task => task.completed).length;
                weekTimeSpent += dayTasks.reduce((sum, task) => sum + task.timeSpent, 0);
            }
        }

        weeklyData.push({
            week: week + 1,
            progress: weekTotal > 0 ? (weekCompleted / weekTotal) * 100 : 0,
            timeSpent: weekTimeSpent,
            efficiency: weekCompleted > 0 ? (weekTimeSpent / (weekCompleted * 3600)).toFixed(2) : 0, // hours per task
            isCurrent: today >= new Date(startDate.getTime() + week * 7 * 24 * 60 * 60 * 1000) && 
                      today < new Date(startDate.getTime() + (week + 1) * 7 * 24 * 60 * 60 * 1000)
        });
    }
    return weeklyData;
}

function renderWeeklyChart(weeklyData) {
    const ctx = document.getElementById('weeklyProgressChart').getContext('2d');
    
    if (weeklyChart) weeklyChart.destroy();
    
    weeklyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: weeklyData.map(data => `Week ${data.week}`),
            datasets: [
                {
                    label: 'Completion %',
                    data: weeklyData.map(data => data.progress),
                    backgroundColor: weeklyData.map(data => 
                        data.isCurrent ? 'rgba(231, 76, 60, 0.7)' : 'rgba(52, 152, 219, 0.7)'),
                    borderColor: weeklyData.map(data => 
                        data.isCurrent ? 'rgba(231, 76, 60, 1)' : 'rgba(52, 152, 219, 1)'),
                    borderWidth: 1,
                    yAxisID: 'y'
                },
                {
                    label: 'Time Spent (hours)',
                    data: weeklyData.map(data => data.timeSpent / 3600),
                    backgroundColor: 'rgba(46, 204, 113, 0.2)',
                    borderColor: 'rgba(46, 204, 113, 1)',
                    borderWidth: 1,
                    type: 'line',
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    display: true,
                    position: 'top'
                },
                title: { 
                    display: true, 
                    text: 'Weekly Progress & Time Investment',
                    font: { size: 16 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const data = weeklyData[context.dataIndex];
                            if (context.datasetIndex === 0) {
                                return `${context.parsed.y.toFixed(1)}% completion`;
                            } else {
                                return `${context.parsed.y.toFixed(1)} hours spent`;
                            }
                        },
                        afterLabel: function(context) {
                            const data = weeklyData[context.dataIndex];
                            return `Efficiency: ${data.efficiency} hours per task`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: { 
                        display: true, 
                        text: 'Completion %',
                        font: { weight: 'bold' }
                    },
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                },
                y1: {
                    beginAtZero: true,
                    position: 'right',
                    title: { 
                        display: true, 
                        text: 'Time Spent (hours)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    }
                },
                x: {
                    title: { 
                        display: true, 
                        text: 'Week Number',
                        font: { weight: 'bold' }
                    }
                }
            }
        }
    });
}

function calculateSubjectProgress() {
    return subjects.map(subject => {
        const subjectTasks = schedule.flatMap(day =>
            day.tasks.filter(task => task.subject === subject.subject)
        );
        const completedSubjectTasks = subjectTasks.filter(task => task.completed).length;
        const totalSubjectTasks = subjectTasks.length;
        const avgTimePerTask = completedSubjectTasks > 0 ? 
            subjectTasks.filter(t => t.completed).reduce((sum, task) => sum + task.timeSpent, 0) / 
            (completedSubjectTasks * 3600) : 0; // in hours
        
        // Calculate chapter-wise progress
        const chapterProgress = subject.chapters.map(chapter => {
            const chapterTasks = subjectTasks.filter(task => task.chapter === chapter);
            const completed = chapterTasks.filter(task => task.completed).length;
            const total = chapterTasks.length;
            return {
                chapter,
                progress: total > 0 ? (completed / total) * 100 : 0,
                avgTime: completed > 0 ? 
                    chapterTasks.filter(t => t.completed).reduce((sum, task) => sum + task.timeSpent, 0) / 
                    (completed * 3600) : 0
            };
        });

        return {
            subject: subject.subject,
            progress: totalSubjectTasks > 0 ? (completedSubjectTasks / totalSubjectTasks) * 100 : 0,
            completed: completedSubjectTasks,
            total: totalSubjectTasks,
            avgTimePerTask: avgTimePerTask,
            chapterProgress: chapterProgress
        };
    });
}

function renderSubjectChart(subjectData) {
    const ctx = document.getElementById('subjectProgressChart').getContext('2d');
    
    if (subjectChart) subjectChart.destroy();
    
    // Sort by completion percentage (descending)
    subjectData.sort((a, b) => b.progress - a.progress);
    
    subjectChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: subjectData.map(data => data.subject),
            datasets: [
                {
                    label: 'Completion %',
                    data: subjectData.map(data => data.progress),
                    backgroundColor: 'rgba(52, 152, 219, 0.7)',
                    borderColor: 'rgba(52, 152, 219, 1)',
                    borderWidth: 1,
                    yAxisID: 'y'
                },
                {
                    label: 'Avg Time per Task (hours)',
                    data: subjectData.map(data => data.avgTimePerTask),
                    backgroundColor: 'rgba(46, 204, 113, 0.7)',
                    borderColor: 'rgba(46, 204, 113, 1)',
                    borderWidth: 1,
                    type: 'line',
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    display: true,
                    position: 'top'
                },
                title: { 
                    display: true, 
                    text: 'Subject-wise Progress & Time Investment',
                    font: { size: 16 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const data = subjectData[context.dataIndex];
                            if (context.datasetIndex === 0) {
                                return `${data.subject}: ${data.completed}/${data.total} tasks (${context.parsed.y.toFixed(1)}%)`;
                            } else {
                                return `Avg time: ${context.parsed.y.toFixed(2)} hours per task`;
                            }
                        },
                        afterLabel: function(context) {
                            const data = subjectData[context.dataIndex];
                            let chapterInfo = 'Chapter Progress:\n';
                            data.chapterProgress.forEach(chapter => {
                                chapterInfo += `${chapter.chapter}: ${chapter.progress.toFixed(1)}% (${chapter.avgTime.toFixed(2)}h avg)\n`;
                            });
                            return chapterInfo;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: { 
                        display: true, 
                        text: 'Completion %',
                        font: { weight: 'bold' }
                    },
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                },
                y1: {
                    beginAtZero: true,
                    position: 'right',
                    title: { 
                        display: true, 
                        text: 'Avg Time per Task (hours)',
                        font: { weight: 'bold' }
                    },
                    grid: {
                        drawOnChartArea: false
                    }
                },
                x: {
                    title: { 
                        display: true, 
                        text: 'Subjects',
                        font: { weight: 'bold' }
                    }
                }
            }
        }
    });
}

function calculateSubjectDistribution() {
    const subjectTasks = subjects.map(subject => {
        const tasks = schedule.flatMap(day => 
            day.tasks.filter(task => task.subject === subject.subject)
        );
        return {
            subject: subject.subject,
            totalTasks: tasks.length,
            completedTasks: tasks.filter(task => task.completed).length,
            timeSpent: tasks.reduce((sum, task) => sum + task.timeSpent, 0) / 3600, // in hours
            priorityTasks: tasks.filter(task => task.priority).length
        };
    });

    // Sort by time spent (descending)
    subjectTasks.sort((a, b) => b.timeSpent - a.timeSpent);

    return subjectTasks;
}

function renderDistributionChart(distributionData) {
    const ctx = document.getElementById('subjectDistributionChart').getContext('2d');
    
    if (distributionChart) distributionChart.destroy();
    
    distributionChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: distributionData.map(data => data.subject),
            datasets: [
                {
                    label: 'Total Tasks',
                    data: distributionData.map(data => data.totalTasks),
                    backgroundColor: [
                        'rgba(52, 152, 219, 0.7)',
                        'rgba(155, 89, 182, 0.7)',
                        'rgba(46, 204, 113, 0.7)',
                        'rgba(241, 196, 15, 0.7)'
                    ],
                    borderColor: [
                        'rgba(52, 152, 219, 1)',
                        'rgba(155, 89, 182, 1)',
                        'rgba(46, 204, 113, 1)',
                        'rgba(241, 196, 15, 1)'
                    ],
                    borderWidth: 1
                },
                {
                    label: 'Time Spent (hours)',
                    data: distributionData.map(data => data.timeSpent),
                    backgroundColor: [
                        'rgba(52, 152, 219, 0.5)',
                        'rgba(155, 89, 182, 0.5)',
                        'rgba(46, 204, 113, 0.5)',
                        'rgba(241, 196, 15, 0.5)'
                    ],
                    borderColor: [
                        'rgba(52, 152, 219, 1)',
                        'rgba(155, 89, 182, 1)',
                        'rgba(46, 204, 113, 1)',
                        'rgba(241, 196, 15, 1)'
                    ],
                    borderWidth: 1,
                    hidden: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    position: 'right',
                    labels: {
                        font: {
                            size: 12
                        }
                    }
                },
                title: { 
                    display: true, 
                    text: 'Task Distribution & Time Allocation',
                    font: { size: 16 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const data = distributionData[context.dataIndex];
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const value = context.raw;
                            const percentage = Math.round((value / total) * 100);
                            
                            if (context.datasetIndex === 0) {
                                return [
                                    `${context.label}: ${value} tasks (${percentage}%)`,
                                    `Completed: ${data.completedTasks} (${Math.round((data.completedTasks/value)*100)}%)`,
                                    `Priority: ${data.priorityTasks}`
                                ];
                            } else {
                                return `${context.label}: ${value} hours spent`;
                            }
                        }
                    }
                }
            }
        }
    });
}

function renderInsights() {
    const insightsContainer = document.getElementById('insights');
    insightsContainer.innerHTML = '';

    // Calculate overall stats
    const totalTasks = schedule.flatMap(day => day.tasks).length;
    const completedTasks = schedule.flatMap(day => day.tasks).filter(task => task.completed).length;
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // Time statistics
    const totalTimeSpent = schedule.flatMap(day => day.tasks)
        .reduce((sum, task) => sum + task.timeSpent, 0) / 3600; // in hours
    const avgCompletionTime = completedTasks > 0 ? 
        (totalTimeSpent / completedTasks).toFixed(2) : 0;
    
    // Subject difficulty analysis
    const subjectDifficulty = calculateSubjectProgress()
        .map(subject => ({
            subject: subject.subject,
            difficulty: subject.avgTimePerTask,
            completion: subject.progress
        }))
        .sort((a, b) => b.difficulty - a.difficulty);
    
    const mostDifficultSubject = subjectDifficulty[0];
    const easiestSubject = subjectDifficulty[subjectDifficulty.length - 1];
    
    // Weekly performance
    const weeklyData = calculateWeeklyProgress();
    const currentWeek = weeklyData.find(week => week.isCurrent) || weeklyData[weeklyData.length - 1];
    const bestWeek = [...weeklyData].sort((a, b) => b.progress - a.progress)[0];
    
    // Task patterns
    const priorityTasks = schedule.flatMap(day => day.tasks).filter(task => task.priority).length;
    const tasksWithNotes = schedule.flatMap(day => day.tasks).filter(task => task.notes).length;
    const remindersSet = schedule.flatMap(day => day.tasks).filter(task => task.reminder).length;
    
    // Create insights
    const insights = [
        { 
            label: 'Overall Completion', 
            value: `${completionRate.toFixed(1)}% (${completedTasks}/${totalTasks} tasks)`,
            icon: '📊'
        },
        { 
            label: 'Total Time Invested', 
            value: `${totalTimeSpent.toFixed(1)} hours (${(totalTimeSpent/24).toFixed(1)} days)`,
            icon: '⏱️'
        },
        { 
            label: 'Average Time per Task', 
            value: `${avgCompletionTime} hours`,
            icon: '⏳'
        },
        { 
            label: 'Most Challenging Subject', 
            value: `${mostDifficultSubject.subject} (${mostDifficultSubject.difficulty.toFixed(2)}h/task)`,
            icon: '🔥'
        },
        { 
            label: 'Best Performing Week', 
            value: `Week ${bestWeek.week}: ${bestWeek.progress.toFixed(1)}% completion`,
            icon: '🏆'
        },
        { 
            label: 'Current Week Status', 
            value: `${currentWeek.progress.toFixed(1)}% complete, ${currentWeek.timeSpent/3600}h spent`,
            icon: '📅'
        },
        { 
            label: 'Priority Tasks', 
            value: `${priorityTasks} (${((priorityTasks/totalTasks)*100).toFixed(1)}%)`,
            icon: '⚠️'
        },
        { 
            label: 'Tasks with Notes', 
            value: `${tasksWithNotes} (${((tasksWithNotes/totalTasks)*100).toFixed(1)}%)`,
            icon: '📝'
        }
    ];

    insights.forEach(insight => {
        const card = document.createElement('div');
        card.className = 'insight-card';
        card.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="font-size: 1.2rem;">${insight.icon}</span>
                <div style="font-weight: 600">${insight.label}</div>
            </div>
            <div style="font-size: 0.875rem; color: #718096;">${insight.value}</div>
        `;
        insightsContainer.appendChild(card);
    });
}
function saveProgress() {
    const progressData = {
        schedule: schedule,
        weeklyGoal: weeklyGoal
    };
    set(ref(database, 'users/himanshu/progress'), progressData)
        .catch((error) => console.error('Error saving progress:', error));
}

function loadProgress() {
    const progressRef = ref(database, 'users/himanshu/progress');
    get(progressRef).then((snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.val();
            if (data.schedule) {
                data.schedule.forEach((savedDay, index) => {
                    if (schedule[index]) {
                        savedDay.tasks.forEach((savedTask, taskIndex) => {
                            if (schedule[index].tasks[taskIndex]) {
                                schedule[index].tasks[taskIndex].completed = savedTask.completed || false;
                                schedule[index].tasks[taskIndex].priority = savedTask.priority || false;
                                schedule[index].tasks[taskIndex].reminder = savedTask.reminder || false;
                                schedule[index].tasks[taskIndex].notes = savedTask.notes || '';
                                schedule[index].tasks[taskIndex].timeSpent = savedTask.timeSpent || 0;
                            }
                        });
                    }
                });
                weeklyGoal = data.weeklyGoal || 50;
                document.getElementById('weeklyGoal').value = weeklyGoal;
                renderSchedule();
                updateProgress();
                renderSubjectProgress();
                renderMilestones();
                if (currentView === 'analytics') {
                    renderAnalytics();
                }
            }
        }
    }).catch((error) => console.error('Error loading progress:', error));
}

onValue(ref(database, 'users/himanshu/progress'), (snapshot) => {
    if (snapshot.exists()) {
        const data = snapshot.val();
        if (data.schedule) {
            data.schedule.forEach((savedDay, index) => {
                if (schedule[index]) {
                    savedDay.tasks.forEach((savedTask, taskIndex) => {
                        if (schedule[index].tasks[taskIndex]) {
                            schedule[index].tasks[taskIndex].completed = savedTask.completed || false;
                            schedule[index].tasks[taskIndex].priority = savedTask.priority || false;
                            schedule[index].tasks[taskIndex].reminder = savedTask.reminder || false;
                            schedule[index].tasks[taskIndex].notes = savedTask.notes || '';
                            schedule[index].tasks[taskIndex].timeSpent = savedTask.timeSpent || 0;
                        }
                    });
                }
            });
            weeklyGoal = data.weeklyGoal || 50;
            document.getElementById('weeklyGoal').value = weeklyGoal;
            renderSchedule();
            updateProgress();
            renderSubjectProgress();
            renderMilestones();
            if (currentView === 'analytics') {
                renderAnalytics();
            }
        }
    }
});

function resetProgress() {
    schedule.forEach(day => {
        day.tasks.forEach(task => {
            task.completed = false;
            task.priority = false;
            task.reminder = false;
            task.notes = '';
            task.timeSpent = 0;
        });
    });
    weeklyGoal = 50;
    document.getElementById('weeklyGoal').value = weeklyGoal;
    Object.keys(timers).forEach(taskId => clearInterval(timers[taskId]));
    timers = {};
    saveProgress();
    renderSchedule();
    updateProgress();
    renderSubjectProgress();
    renderMilestones();
    if (currentView === 'analytics') {
        renderAnalytics();
    }
}

function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    saveProgress();
}

function openGoalModal() {
    document.getElementById('goalModal').style.display = 'flex';
    document.body.classList.add('modal-open');
}

function closeGoalModal() {
    document.getElementById('goalModal').style.display = 'none';
    document.body.classList.remove('modal-open');
}

function setWeeklyGoal() {
    weeklyGoal = parseInt(document.getElementById('weeklyGoal').value) || 50;
    saveProgress();
    checkWeeklyGoal();
    closeGoalModal();
}

function exportSummary() {
    const totalTasks = schedule.reduce((sum, day) => sum + day.tasks.length, 0);
    const completedTasks = schedule.reduce((sum, day) =>
        sum + day.tasks.filter(task => task.completed).length, 0);
    const progressPercent = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0;

    let summary = `Mastery Tracker Summary - Himanshu\n\n`;
    summary += `Generated on: ${new Date().toLocaleDateString()}\n`;
    summary += `Overall Progress: ${progressPercent}%\n`;
    summary += `Tasks Completed: ${completedTasks}/${totalTasks}\n`;
    summary += `Current Streak: ${calculateStreak()} days\n`;
    summary += `Days Remaining: ${document.getElementById('daysRemaining').textContent}\n`;
    summary += `Weekly Goal: ${weeklyGoal}%\n\n`;
    summary += `Subject-wise Progress:\n`;
    subjects.forEach(subject => {
        const subjectTasks = schedule.flatMap(day =>
            day.tasks.filter(task => task.subject === subject.subject)
        );
        const completedSubjectTasks = subjectTasks.filter(task => task.completed).length;
        const totalSubjectTasks = subjectTasks.length;
        const subjectProgress = totalSubjectTasks > 0 ?
            ((completedSubjectTasks / totalSubjectTasks) * 100).toFixed(1) : 0;
        summary += `- ${subject.subject}: ${completedSubjectTasks}/${totalSubjectTasks} tasks (${subjectProgress}%)\n`;
    });

    const blob = new Blob([summary], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Mastery_Summary_${new Date().toISOString().split('T')[0]}.txt`;
    link.click();
    URL.revokeObjectURL(url);
}

function exportToPDF() {
    const totalTasks = schedule.reduce((sum, day) => sum + day.tasks.length, 0);
    const completedTasks = schedule.reduce((sum, day) =>
        sum + day.tasks.filter(task => task.completed).length, 0);
    const progressPercent = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0;

    let subjectStats = '';
    subjects.forEach(subject => {
        const subjectTasks = schedule.flatMap(day =>
            day.tasks.filter(task => task.subject === subject.subject)
        );
        const completedSubjectTasks = subjectTasks.filter(task => task.completed).length;
        const totalSubjectTasks = subjectTasks.length;
        const subjectProgress = totalSubjectTasks > 0 ?
            ((completedSubjectTasks / totalSubjectTasks) * 100).toFixed(1) : 0;

        subjectStats += `
            <div style="margin: 10px 0; padding: 10px; border-left: 4px solid #3182ce;">
                <strong>${subject.subject}</strong>: ${completedSubjectTasks}/${totalSubjectTasks} tasks (${subjectProgress}%)
            </div>
        `;
    });

    const milestones = [
        { threshold: 25, label: '25% Complete' },
        { threshold: 50, label: '50% Complete' },
        { threshold: 75, label: '75% Complete' },
        { threshold: 100, label: '100% Complete' }
    ].filter(m => progressPercent >= m.threshold).map(m => `<li>${m.label}</li>`).join('');

    const notesSummary = schedule.flatMap(day => day.tasks)
        .filter(task => task.notes)
        .map(task => `<li><strong>${task.subject} - ${task.chapter}</strong>: ${task.notes}</li>`)
        .slice(0, 5).join('');

    const content = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Mastery Tracker Report - Himanshu</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; color: #2d3748; }
                .header { text-align: center; margin-bottom: 20px; }
                .stats { display: flex; justify-content: space-around; margin: 20px 0; }
                .stat { text-align: center; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; }
                .progress-bar { width: 100%; height: 12px; background: #e2e8f0; border-radius: 6px; margin: 20px 0; }
                .progress { height: 100%; background: #3182ce; border-radius: 6px; }
                @media print { body { margin: 0; } }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Mastery Tracker Report - Himanshu</h1>
                <p>Generated on ${new Date().toLocaleDateString()}</p>
            </div>
            <div class="stats">
                <div class="stat">
                    <h3>${progressPercent}%</h3>
                    <p>Overall Progress</p>
                </div>
                <div class="stat">
                    <h3>${completedTasks}</h3>
                    <p>Tasks Completed</p>
                </div>
                <div class="stat">
                    <h3>${calculateStreak()}</h3>
                    <p>Current Streak</p>
                </div>
                <div class="stat">
                    <h3>${document.getElementById('daysRemaining').textContent}</h3>
                    <p>Days Remaining</p>
                </div>
            </div>
            <div class="progress-bar">
                <div class="progress" style="width: ${progressPercent}%"></div>
            </div>
            <h2>Subject-wise Progress</h2>
            ${subjectStats}
            <h2>Achievements</h2>
            <ul>${milestones || '<li>No milestones achieved yet.</li>'}</ul>
            <h2>Key Task Notes</h2>
            <ul>${notesSummary || '<li>No notes added yet.</li>'}</ul>
            <h2>Weekly Goal</h2>
            <p>${weeklyGoal}% completion per week</p>
        </body>
        </html>
    `;

    const blob = new Blob([content], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const printWindow = window.open(url, '_blank');
    printWindow.onload = function () {
        printWindow.print();
        setTimeout(() => {
            printWindow.close();
            URL.revokeObjectURL(url);
        }, 1000);
    };

    closeExportModal();
}

function exportToCSV() {
    let csvContent = 'Date,Day,Subject,Chapter,Hours,Status,Priority,Reminder,Notes,TimeSpent\n';
    schedule.forEach(day => {
        day.tasks.forEach(task => {
            csvContent += `"${day.formattedDate}",${day.day},"${task.subject}","${task.chapter}",${task.hours},${task.completed ? 'Completed' : 'Pending'},${task.priority ? 'High' : 'Normal'},${task.reminder ? 'Yes' : 'No'},"${task.notes.replace(/"/g, '""')}",${formatTime(task.timeSpent)}\n`;
        });
    });

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Mastery_Schedule_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    closeExportModal();
}

function openExportModal() {
    document.getElementById('exportModal').style.display = 'flex';
    document.body.classList.add('modal-open');
}

function closeExportModal() {
    document.getElementById('exportModal').style.display = 'none';
    document.body.classList.remove('modal-open');
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function confirmResetProgress() {
    if (confirm('Are you sure you want to reset all progress? This action cannot be undone.')) {
        resetProgress();
    }
}

// Expose functions to global scope for inline event handlers
window.toggleSidebar = toggleSidebar;
window.switchView = switchView;
window.toggleTask = toggleTask;
window.togglePriority = togglePriority;
window.toggleReminder = toggleReminder;
window.updateTaskNote = updateTaskNote;
window.toggleDarkMode = toggleDarkMode;
window.openGoalModal = openGoalModal;
window.closeGoalModal = closeGoalModal;
window.setWeeklyGoal = setWeeklyGoal;
window.openExportModal = openExportModal;
window.closeExportModal = closeExportModal;
window.exportSummary = exportSummary;
window.exportToPDF = exportToPDF;
window.exportToCSV = exportToCSV;
window.confirmResetProgress = confirmResetProgress;

// Initialize event listeners
document.getElementById('searchTasks').addEventListener('input', debounce(() => {
    renderSchedule();
    if (currentView === 'calendar') renderCalendar();
}, 300));

document.getElementById('subjectFilter').addEventListener('change', () => {
    renderSchedule();
    if (currentView === 'calendar') renderCalendar();
});

document.getElementById('monthFilter').addEventListener('change', () => {
    renderSchedule();
    if (currentView === 'calendar') renderCalendar();
});

document.getElementById('priorityFilter').addEventListener('change', () => {
    renderSchedule();
    if (currentView === 'calendar') renderCalendar();
});

document.getElementById('statusFilter').addEventListener('change', () => {
    renderSchedule();
    if (currentView === 'calendar') renderCalendar();
});

// Initialize the application
generateSchedule();
switchView('list');
loadProgress();
updateProgress();
renderSubjectProgress();
renderMilestones();
updateDateTime();
setInterval(updateDateTime, 1000);

// Reset filters to default
document.getElementById('monthFilter').value = '';
document.getElementById('subjectFilter').value = '';
document.getElementById('priorityFilter').value = '';
document.getElementById('statusFilter').value = '';

window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        document.getElementById('sidebar').classList.add('open');
    } else if (!document.getElementById('sidebar').classList.contains('open')) {
        document.getElementById('sidebar').classList.remove('open');
    }
});
