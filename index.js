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
let weeklyChart;
let weeklyGoal = 50;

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

document.addEventListener('keydown', function (event) {
  // Shift + D → Dark mode
  if (event.shiftKey && event.code === 'KeyD') {
    toggleDarkMode();
  }
});

document.addEventListener('keydown', function(event) {
    // Only trigger if not typing in an input or textarea
    const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
    
    if (event.key === '/' && !isTyping) {
        event.preventDefault(); // Prevent '/' from appearing in the search bar
        document.getElementById('searchTasks').focus();
    }
});

document.addEventListener('keydown', function(event) {
    const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);

    // Search shortcut (/) - only works when not typing
    if (event.key === '/' && !isTyping) {
        event.preventDefault();
        document.getElementById('searchTasks').focus();
    }

    // View shortcuts (Shift + Key) - case-insensitive
    else if (event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const keyPressed = event.key.toLowerCase(); // Normalize to lowercase for case-insensitive check

        switch (keyPressed) {
            case 'l':
                event.preventDefault();
                switchView('list');
                break;
            case 'c':
                event.preventDefault();
                switchView('calendar');
                break;
            case 'g':
                event.preventDefault();
                switchView('analytics');
                break;
        }
    }
});

// Modal functionality
const shortcutModal = document.getElementById('shortcutModal');
const shortcutBtn = document.getElementById('shortcutKeysBtn');
const closeModal = document.querySelector('.close-modal');

// Open modal
shortcutBtn.addEventListener('click', () => {
    shortcutModal.classList.remove('hidden');
});

// Close handlers
closeModal.addEventListener('click', () => shortcutModal.classList.add('hidden'));
window.addEventListener('click', (e) => e.target === shortcutModal && shortcutModal.classList.add('hidden'));
document.addEventListener('keydown', (e) => e.key === 'Escape' && !shortcutModal.classList.contains('hidden') && shortcutModal.classList.add('hidden'));

// Add Shift+? shortcut to open modal
document.addEventListener('keydown', (e) => {
    if (e.shiftKey && e.key === '?') {
        e.preventDefault();
        shortcutModal.classList.remove('hidden');
    }
});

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
                id: `${i}-${subject.subject}`,
                completed: false,
                priority: false,
                notes: ''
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
    <div class="task-item ${task.completed ? 'completed' : ''}">
        <div style="display: flex; align-items: center; gap: 8px;">
            <!-- Checkbox -->
            <input type="checkbox" class="task-checkbox" 
                   ${task.completed ? 'checked' : ''}
                   onchange="toggleTask('${task.id}')" id="${task.id}">
            
            <!-- Task Info -->
            <div class="task-text">
                <strong>${task.subject}</strong> - ${task.chapter}
            </div>
        </div>
        
        <!-- Action Row (Button + Notes) -->
        <div class="action-row">
            <!-- Priority Button -->
            <button class="priority-btn ${task.priority ? 'active' : ''}" 
                    onclick="togglePriority('${task.id}')">
                <span class="star-icon">${task.priority ? '★' : '☆'}</span>
            </button>
            
            <!-- Notes Input -->
            <input class="notes-input" 
                   type="text" 
                   placeholder="Add notes..." 
                   value="${task.notes || ''}" 
                   onchange="updateTaskNote('${task.id}', this.value)">
        </div>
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

// Hamburger button fix
document.querySelector('.hamburger').addEventListener('click', function(e) {
    e.stopPropagation(); // Prevent event bubbling
    toggleSidebar();
});

function toggleUserModal() {
    const modal = document.getElementById('userInfoModal');
    modal.style.display = (modal.style.display === 'block') ? 'none' : 'block';
}

function toggleSidebar() {
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const isOpening = !sidebar.classList.contains('open');
        
        sidebar.classList.toggle('open');
        document.getElementById('overlay').classList.toggle('active');
        document.body.classList.toggle('modal-open', isOpening);
    }
}
// Swipe detection with improved threshold
let touchStartX = 0;
const SWIPE_THRESHOLD = 60; // Increased threshold for better UX

document.addEventListener('touchstart', (e) => {
    if (window.innerWidth > 768) return;
    touchStartX = e.touches[0].clientX;
}, {passive: true});

document.addEventListener('touchmove', (e) => {
    if (window.innerWidth > 768) return;
    const touchX = e.touches[0].clientX;
    const sidebar = document.getElementById('sidebar');
    
    // Prevent scrolling when swiping horizontally
    if (Math.abs(touchX - touchStartX) > 10) {
        e.preventDefault();
    }
}, {passive: false});

document.addEventListener('touchend', (e) => {
    if (window.innerWidth > 768) return;
    const touchEndX = e.changedTouches[0].clientX;
    const swipeDistance = touchEndX - touchStartX;
    const sidebar = document.getElementById('sidebar');
    const isOpen = sidebar.classList.contains('open');

    if (!isOpen && swipeDistance > SWIPE_THRESHOLD) {
        toggleSidebar();
    } else if (isOpen && swipeDistance < -SWIPE_THRESHOLD) {
        toggleSidebar();
    }
}, {passive: true});

function openSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    const content = document.querySelector('.content');
    
    if (window.innerWidth <= 768) {
        sidebar.classList.add('open');
        overlay.classList.add('active');
        document.body.classList.add('modal-open');
    }
}

function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    const content = document.querySelector('.content');
    
    if (window.innerWidth <= 768) {
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

// Close sidebar when clicking overlay
document.getElementById('overlay').addEventListener('click', closeSidebar);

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

    if (weeklyChart) weeklyChart.destroy();
    weeklyChart = new Chart(document.getElementById('weeklyProgressChart'), {
        type: 'line',
        data: {
            labels: weeklyData.map(data => `Week ${data.week}`),
            datasets: [{
                label: 'Weekly Progress',
                data: weeklyData.map(data => data.progress),
                borderColor: '#3182ce',
                backgroundColor: 'rgba(49, 130, 206, 0.2)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true, max: 100, title: { display: true, text: 'Progress (%)' } },
                x: { title: { display: true, text: 'Weeks' } }
            },
            plugins: {
                legend: { display: false },
                title: { display: true, text: 'Weekly Progress' },
                tooltip: { enabled: true }
            },
            animation: { duration: 1000 }
        }
    });

    const insightsContainer = document.getElementById('insights');
    insightsContainer.innerHTML = '';

    const insights = [
        { label: 'Tasks with Notes', value: schedule.flatMap(day => day.tasks).filter(task => task.notes).length }
    ];

    insights.forEach(insight => {
        const card = document.createElement('div');
        card.className = 'insight-card';
        card.innerHTML = `
            <div style="font-weight: 600">${insight.label}</div>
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
                                schedule[index].tasks[taskIndex].notes = savedTask.notes || '';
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
                            schedule[index].tasks[taskIndex].notes = savedTask.notes || '';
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
            task.notes = '';
        });
    });
    weeklyGoal = 50;
    document.getElementById('weeklyGoal').value = weeklyGoal;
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

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    const buttons = document.querySelectorAll('.sidebar-btn');
    const button = buttons[4];  // 5th button

    button.style.opacity = 0;

    setTimeout(() => {
        if (document.body.classList.contains('dark-mode')) {
            metaThemeColor.setAttribute('content', '#212121');
            button.textContent = 'Toggle Light Mode';
        } else {
            metaThemeColor.setAttribute('content', '#FFFFFF');
            button.textContent = 'Toggle Dark Mode';
        }

        button.style.opacity = 1;
    }, 300);

    saveProgress();
}

function openGoalModal() {
    document.getElementById('goalModal').classList.add('active');
    document.body.classList.add('modal-open');
}

function closeGoalModal() {
   document.getElementById('goalModal').classList.remove('active');
    document.body.classList.remove('modal-open');
}

// Close modals when clicking overlay
document.getElementById('overlay').addEventListener('click', function() {
    if (window.innerWidth <= 768) {
        toggleSidebar();
    }
    closeExportModal();
    closeGoalModal();
});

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
    let csvContent = 'Date,Day,Subject,Chapter,Hours,Status,Priority,Notes\n';
    schedule.forEach(day => {
        day.tasks.forEach(task => {
            csvContent += `"${day.formattedDate}",${day.day},"${task.subject}","${task.chapter}",${task.hours},${task.completed ? 'Completed' : 'Pending'},${task.priority ? 'High' : 'Normal'},"${task.notes.replace(/"/g, '""')}"\n`;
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
    document.getElementById('exportModal').classList.add('active');
    document.body.classList.add('modal-open');
}

function closeExportModal() {
     document.getElementById('exportModal').classList.remove('active');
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
