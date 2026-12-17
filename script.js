
/* =========================================
   DAILY TASK PLANNER - TASKFLOW
   Existing localStorage key: "tasks"
========================================= */

const $ = id => document.getElementById(id);

const taskInput = $("taskInput");
const taskDate = $("taskDate");
const taskTime = $("taskTime");
const taskList = $("taskList");

let tasks = [];
let currentFilter = "all";
let calendarDate = new Date();
let selectedDate = dateKey(new Date());
let timerInterval = null;
let timerSeconds = 25 * 60;
let timerRunning = false;
let timerMode = "Focus";
let focusSessions = Number(localStorage.getItem("focusSessions")) || 0;
let toastTimeout;

/* ---------- DATE HELPERS ---------- */

function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function parseDate(value) {
    if (!value) return null;
    const parts = value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(value, amount) {
    const date = parseDate(value);
    if (!date) return "";
    date.setDate(date.getDate() + amount);
    return dateKey(date);
}

function addMonths(value, amount) {
    const date = parseDate(value);
    if (!date) return "";

    const originalDay = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + amount);

    const lastDay = new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        0
    ).getDate();

    date.setDate(Math.min(originalDay, lastDay));
    return dateKey(date);
}

function dueDateTime(task) {
    if (!task.dueDate || !task.dueTime) return null;
    const date = new Date(`${task.dueDate}T${task.dueTime}`);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
    const date = parseDate(value);
    return date
        ? date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        })
        : "No date set";
}

function formatDue(task) {
    if (!task.dueDate && !task.dueTime) return "No schedule";
    return `${formatDate(task.dueDate)}${task.dueTime ? " · " + task.dueTime : ""}`;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

/* ---------- LOAD AND MIGRATE OLD TASKS ---------- */

function normalizeTask(task) {
    return {
        ...task,
        id: task.id ?? (Date.now() + Math.random()),
        title: String(task.title ?? "Untitled task"),
        completed: Boolean(task.completed),
        dueDate: task.dueDate || "",
        dueTime: task.dueTime || "",
        reminded: Boolean(task.reminded),
        priority: ["high", "medium", "low"].includes(task.priority)
            ? task.priority : "medium",
        category: task.category || "Personal",
        recurrence: ["daily", "weekly", "monthly"].includes(task.recurrence)
            ? task.recurrence : "none",
        reminderMinutes: Number(task.reminderMinutes) || 0,
        subtasks: Array.isArray(task.subtasks)
            ? task.subtasks.map(item => ({
                id: item.id ?? (Date.now() + Math.random()),
                title: String(item.title ?? ""),
                completed: Boolean(item.completed)
            }))
            : []
    };
}

try {
    const savedTasks = JSON.parse(localStorage.getItem("tasks"));
    tasks = Array.isArray(savedTasks)
        ? savedTasks.map(normalizeTask)
        : [];
} catch (error) {
    console.error("Could not load saved tasks:", error);
    tasks = [];
}

function saveTasks() {
    try {
        localStorage.setItem("tasks", JSON.stringify(tasks));
        return true;
    } catch (error) {
        console.error("Could not save tasks:", error);
        showToast("Unable to save tasks. Check browser storage.");
        return false;
    }
}

// Save migrated task properties without changing the existing key.
saveTasks();

/* ---------- GENERAL UI ---------- */

function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

function showSection(sectionId) {
    const validSections = [
        "dashboard", "tasks", "calendar", "focus", "analytics"
    ];

    if (!validSections.includes(sectionId)) return;

    document.querySelectorAll(".app-section").forEach(section => {
        section.classList.toggle("hidden", section.id !== sectionId);
    });

    document.querySelectorAll(".side-nav .nav-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.section === sectionId
        );
    });

    const titles = {
        dashboard: "Dashboard",
        tasks: "My Tasks",
        calendar: "Calendar",
        focus: "Focus Timer",
        analytics: "Analytics"
    };

    $("pageTitle").textContent = titles[sectionId];
    history.replaceState(null, "", `#${sectionId}`);

    if (sectionId === "calendar") renderCalendar();
    if (sectionId === "analytics") renderAnalytics();
    if (sectionId === "dashboard") renderDashboard();
}

document.querySelectorAll(".side-nav .nav-link").forEach(link => {
    link.addEventListener("click", () => {
        showSection(link.dataset.section);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showSection(button.dataset.go);
    });
});

/* ---------- DATE HEADER ---------- */

function updateDateHeader() {
    const now = new Date();

    $("currentDate").textContent = now.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    $("bannerDate").textContent = now.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    const hour = now.getHours();
    $("greeting").textContent =
        hour < 12 ? "Good morning!" :
        hour < 17 ? "Good afternoon!" :
        "Good evening!";

    $("copyrightYear").textContent = now.getFullYear();
}

updateDateHeader();

/* ---------- TASK FORM ---------- */

function openTaskForm(task = null) {
    $("taskFormPanel").classList.add("open");

    $("taskForm").reset();
    $("editingId").value = "";

    if (task) {
        $("formHeading").textContent = "Edit task";
        $("editingId").value = String(task.id);
        taskInput.value = task.title;
        taskDate.value = task.dueDate;
        taskTime.value = task.dueTime;
        $("taskPriority").value = task.priority;
        $("taskCategory").value = task.category;
        $("taskRecurrence").value = task.recurrence;
        $("taskReminder").value = String(task.reminderMinutes);
        $("subtasksInput").value = task.subtasks
            .map(item => item.title).join("\n");
        $("saveTaskBtn").textContent = "Update task";
    } else {
        $("formHeading").textContent = "Create a task";
        $("taskDate").value = dateKey(new Date());
        $("taskPriority").value = "medium";
        $("taskCategory").value = "Personal";
        $("taskRecurrence").value = "none";
        $("taskReminder").value = "0";
        $("saveTaskBtn").textContent = "Save task";
    }

    $("taskFormPanel").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    setTimeout(() => taskInput.focus(), 150);
}

function closeTaskForm() {
    $("taskFormPanel").classList.remove("open");
    $("taskForm").reset();
    $("editingId").value = "";
}

$("addTaskOpenBtn").addEventListener("click", () => openTaskForm());
$("quickAddBtn").addEventListener("click", () => {
    showSection("tasks");
    openTaskForm();
});
$("calendarAddBtn").addEventListener("click", () => {
    showSection("tasks");
    openTaskForm();
    taskDate.value = selectedDate;
});
$("closeFormBtn").addEventListener("click", closeTaskForm);
$("cancelFormBtn").addEventListener("click", closeTaskForm);

$("taskForm").addEventListener("submit", event => {
    event.preventDefault();

    const title = taskInput.value.trim();
    if (!title) {
        showToast("Please enter a task name.");
        taskInput.focus();
        return;
    }

    const editingId = $("editingId").value;
    const oldTask = editingId
        ? tasks.find(task => String(task.id) === editingId)
        : null;

    const subtasks = $("subtasksInput").value
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean)
        .map((subtaskTitle, index) => {
            const existing = oldTask?.subtasks?.[index];

            return {
                id: existing?.id ?? (Date.now() + Math.random()),
                title: subtaskTitle,
                completed: existing?.title === subtaskTitle
                    ? existing.completed
                    : false
            };
        });

    const taskData = {
        title,
        dueDate: taskDate.value,
        dueTime: taskTime.value,
        priority: $("taskPriority").value,
        category: $("taskCategory").value,
        recurrence: $("taskRecurrence").value,
        reminderMinutes: Number($("taskReminder").value),
        subtasks,
        reminded: false
    };

    const previousTasks = tasks.map(task => ({
        ...task,
        subtasks: [...task.subtasks]
    }));

    if (oldTask) {
        Object.assign(oldTask, taskData);
        showToast("Task updated successfully.");
    } else {
        tasks.push({
            id: Date.now() + Math.random(),
            ...taskData,
            completed: false
        });
        showToast("Task added successfully.");
    }

    if (!saveTasks()) {
        tasks = previousTasks;
        return;
    }

    closeTaskForm();
    renderAll();
    askNotificationPermission();
});

/* ---------- TASK RENDERING ---------- */

function isOverdue(task) {
    const due = dueDateTime(task);
    return !task.completed && due && due < new Date();
}

function taskCardHTML(task) {
    const totalSubtasks = task.subtasks.length;
    const doneSubtasks = task.subtasks.filter(item => item.completed).length;
    const percent = totalSubtasks
        ? Math.round(doneSubtasks / totalSubtasks * 100)
        : 0;

    const subtasksHTML = totalSubtasks ? `
        <div class="subtask-area">
            <div class="task-meta">
                <strong>Checklist: ${doneSubtasks}/${totalSubtasks}</strong>
            </div>
            <div class="subtask-progress">
                <span style="width:${percent}%"></span>
            </div>
            ${task.subtasks.map(item => `
                <label class="subtask-line">
                    <input type="checkbox"
                        data-subtask="${escapeHTML(task.id)}"
                        data-item="${escapeHTML(item.id)}"
                        ${item.completed ? "checked" : ""}>
                    <span>${escapeHTML(item.title)}</span>
                </label>
            `).join("")}
        </div>
    ` : "";

    const overdueHTML = isOverdue(task)
        ? `<span class="pill overdue-pill">Overdue</span>`
        : "";

    return `
        <article class="task-card ${task.completed ? "completed" : ""}">
            <div class="task-main">
                <input class="task-check" type="checkbox"
                    data-complete="${escapeHTML(task.id)}"
                    ${task.completed ? "checked" : ""}
                    aria-label="Complete task">

                <div class="task-info">
                    <div class="task-title">${escapeHTML(task.title)}</div>
                    <div class="task-meta">
                        <span>${escapeHTML(formatDue(task))}</span>
                        <span class="pill priority-${task.priority}">
                            ${task.priority.toUpperCase()}
                        </span>
                        <span class="pill category-pill">
                            ${escapeHTML(task.category)}
                        </span>
                        ${task.recurrence !== "none"
                            ? `<span>↻ ${escapeHTML(task.recurrence)}</span>`
                            : ""}
                        ${overdueHTML}
                    </div>
                    ${subtasksHTML}
                </div>
            </div>

            <div class="task-actions">
                <button data-edit="${escapeHTML(task.id)}">Edit</button>
                <button data-delete="${escapeHTML(task.id)}">Delete</button>
            </div>
        </article>
    `;
}

function renderTaskContainer(container, items) {
    if (!items.length) {
        container.innerHTML = `<div class="empty-state">No tasks found. Add a task to get started!</div>`;
        return;
    }

    container.innerHTML = items.map(taskCardHTML).join("");
}

function renderTasks() {
    const search = $("searchTasks").value.trim().toLowerCase();
    const category = $("categoryFilter").value;
    const priority = $("priorityFilter").value;
    const status = $("statusFilter").value;

    let filtered = tasks.filter(task => {
        const matchesSearch =
            task.title.toLowerCase().includes(search) ||
            task.category.toLowerCase().includes(search);

        const matchesCategory =
            category === "all" || task.category === category;

        const matchesPriority =
            priority === "all" || task.priority === priority;

        const matchesStatus =
            status === "all" ||
            (status === "pending" && !task.completed) ||
            (status === "completed" && task.completed);

        const matchesTab =
            currentFilter === "all" ||
            (currentFilter === "today" && task.dueDate === dateKey(new Date())) ||
            (currentFilter === "pending" && !task.completed) ||
            (currentFilter === "completed" && task.completed);

        return matchesSearch && matchesCategory &&
            matchesPriority && matchesStatus && matchesTab;
    });

    filtered.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;

        const da = dueDateTime(a);
        const db = dueDateTime(b);

        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;

        return da - db;
    });

    renderTaskContainer(taskList, filtered);
}

["searchTasks", "categoryFilter", "priorityFilter", "statusFilter"]
    .forEach(id => {
        $(id).addEventListener(
            id === "searchTasks" ? "input" : "change",
            renderTasks
        );
    });

document.querySelectorAll(".filter-btn").forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        document.querySelectorAll(".filter-btn").forEach(btn => {
            btn.classList.toggle("active", btn === button);
        });

        renderTasks();
    });
});

/* ---------- TASK ACTIONS ---------- */


function createNextRecurringTask(task) {
    if (
        !task.dueDate ||
        task.recurrence === "none" ||
        task.recurrenceGenerated
    ) {
        return null;
    }

    let nextDate = "";

    if (task.recurrence === "daily") {
        nextDate = addDays(task.dueDate, 1);
    } else if (task.recurrence === "weekly") {
        nextDate = addDays(task.dueDate, 7);
    } else if (task.recurrence === "monthly") {
        nextDate = addMonths(task.dueDate, 1);
    }

    if (!nextDate) return null;

    task.recurrenceGenerated = true;

    const nextTask = {
        ...task,
        id: Date.now() + Math.random(),
        dueDate: nextDate,
        completed: false,
        reminded: false,
        recurrenceGenerated: false,
        subtasks: task.subtasks.map(item => ({
            ...item,
            id: Date.now() + Math.random(),
            completed: false
        }))
    };

    delete nextTask.completedAt;

    return nextTask;
}


function toggleTask(id) {
    const task = tasks.find(item => String(item.id) === String(id));
    if (!task) return;

    const previousTasks = [...tasks];
    task.completed = !task.completed;

    if (!task.completed) {
        task.reminded = false;
    } else {
        const nextTask = createNextRecurringTask(task);
        if (nextTask) {
            tasks.push(nextTask);
            showToast("Next recurring task scheduled.");
        }
    }

    if (!saveTasks()) {
        tasks = previousTasks;
        return;
    }

    renderAll();
}

function deleteTask(id) {
    const previousTasks = [...tasks];

    tasks = tasks.filter(task => String(task.id) !== String(id));

    if (!saveTasks()) {
        tasks = previousTasks;
        return;
    }

    if ($("editingId").value === String(id)) closeTaskForm();

    showToast("Task deleted.");
    renderAll();
}

/* ---------- EVENT DELEGATION ---------- */

document.addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");

    if (editButton) {
        const task = tasks.find(item =>
            String(item.id) === editButton.dataset.edit
        );
        if (task) openTaskForm(task);
    }

    if (deleteButton) {
        if (confirm("Are you sure you want to delete this task?")) {
            deleteTask(deleteButton.dataset.delete);
        }
    }
});

document.addEventListener("change", event => {
    const completeId = event.target.dataset.complete;

    if (completeId !== undefined) {
        toggleTask(completeId);
    }

    const subtaskId = event.target.dataset.subtask;
    const itemId = event.target.dataset.item;

    if (subtaskId !== undefined && itemId !== undefined) {
        const task = tasks.find(item =>
            String(item.id) === String(subtaskId)
        );

        const subtask = task?.subtasks.find(item =>
            String(item.id) === String(itemId)
        );

        if (!subtask) return;

        const oldValue = subtask.completed;
        subtask.completed = event.target.checked;

        if (!saveTasks()) {
            subtask.completed = oldValue;
            return;
        }

        renderAll();
    }
});

/* ---------- DASHBOARD ---------- */

function renderDashboard() {
    const today = dateKey(new Date());
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter(isOverdue).length;

    const todayTasks = tasks.filter(task => task.dueDate === today);
    const todayCompleted = todayTasks.filter(task => task.completed).length;

    const percent = todayTasks.length
        ? Math.round(todayCompleted / todayTasks.length * 100)
        : 0;

    $("statTotal").textContent = total;
    $("statPending").textContent = pending;
    $("statCompleted").textContent = completed;
    $("statOverdue").textContent = overdue;

    $("progressPercent").textContent = percent + "%";
    $("progressBar").style.width = percent + "%";
    $("progressCompleted").textContent = `${todayCompleted} completed`;
    $("progressRemaining").textContent =
        `${todayTasks.length - todayCompleted} remaining`;

    $("highCount").textContent =
        tasks.filter(task => !task.completed && task.priority === "high").length;

    $("todayCount").textContent = todayTasks.length;

    $("upcomingCount").textContent = tasks.filter(task =>
        !task.completed && task.dueDate && task.dueDate > today
    ).length;

    const visibleToday = [...todayTasks].sort((a, b) => {
        const da = dueDateTime(a);
        const db = dueDateTime(b);
        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da - db;
    });

    renderTaskContainer($("todayTasks"), visibleToday);
}

/* ---------- CALENDAR ---------- */

function renderCalendar() {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    $("calendarMonth").textContent =
        calendarDate.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = dateKey(new Date());

    let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        .map(day => `<div class="calendar-weekday">${day}</div>`)
        .join("");

    const previousMonthDays = new Date(year, month, 0).getDate();

    for (let i = 0; i < 42; i++) {
        let dayNumber;
        let date;
        let muted = false;

        if (i < firstDay) {
            dayNumber = previousMonthDays - firstDay + i + 1;
            date = dateKey(new Date(year, month - 1, dayNumber));
            muted = true;
        } else if (i >= firstDay + daysInMonth) {
            dayNumber = i - firstDay - daysInMonth + 1;
            date = dateKey(new Date(year, month + 1, dayNumber));
            muted = true;
        } else {
            dayNumber = i - firstDay + 1;
            date = dateKey(new Date(year, month, dayNumber));
        }

        const dayTasks = tasks.filter(task => task.dueDate === date);
        const classes = [
            "calendar-day",
            muted ? "muted-day" : "",
            date === today ? "today" : "",
            date === selectedDate ? "selected" : ""
        ].filter(Boolean).join(" ");

        html += `
            <button class="${classes}" data-calendar-date="${date}">
                <span class="day-number">${dayNumber}</span>
                ${dayTasks.length ? `
                    <div class="day-dots">
                        ${dayTasks.slice(0, 4).map(() =>
                            `<span class="day-dot"></span>`
                        ).join("")}
                    </div>
                    <div class="day-count">${dayTasks.length} task${dayTasks.length > 1 ? "s" : ""}</div>
                ` : ""}
            </button>
        `;
    }

    $("calendarGrid").innerHTML = html;

    $("selectedDateTitle").textContent = formatDate(selectedDate);

    renderTaskContainer(
        $("selectedDateTasks"),
        tasks.filter(task => task.dueDate === selectedDate)
    );
}

$("prevMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    renderCalendar();
});

$("nextMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    renderCalendar();
});

$("todayMonth").addEventListener("click", () => {
    calendarDate = new Date();
    selectedDate = dateKey(new Date());
    renderCalendar();
});

$("calendarGrid").addEventListener("click", event => {
    const day = event.target.closest("[data-calendar-date]");
    if (!day) return;

    selectedDate = day.dataset.calendarDate;
    calendarDate = parseDate(selectedDate);
    renderCalendar();
});

/* ---------- SMART NOTIFICATIONS ---------- */

function askNotificationPermission() {
    if (!("Notification" in window)) {
        showToast("This browser does not support notifications.");
        return;
    }

    if (!window.isSecureContext) {
        showToast("Notifications require HTTPS or localhost.");
        return;
    }

    if (Notification.permission === "default") {
        Notification.requestPermission().then(permission => {
            showToast(
                permission === "granted"
                    ? "Notifications enabled."
                    : "Notifications not enabled."
            );
        }).catch(console.error);
    } else if (Notification.permission === "denied") {
        showToast("Allow notifications in your browser settings.");
    }
}

function checkReminders() {
    if (!("Notification" in window) ||
        Notification.permission !== "granted") return;

    const now = new Date();
    let changed = false;

    tasks.forEach(task => {
        if (task.completed || task.reminded) return;

        const due = dueDateTime(task);
        if (!due) return;

        const reminderTime = new Date(
            due.getTime() - task.reminderMinutes * 60 * 1000
        );

        if (now >= reminderTime) {
            try {
                new Notification("Daily Task Planner", {
                    body: `Reminder: ${task.title}`,
                    tag: `task-${task.id}`
                });

                task.reminded = true;
                changed = true;
            } catch (error) {
                console.error("Notification failed:", error);
            }
        }
    });

    if (changed) saveTasks();
}

setInterval(checkReminders, 15000);

/* ---------- POMODORO TIMER ---------- */

function updateTimerDisplay() {
    const minutes = Math.floor(timerSeconds / 60);
    const seconds = timerSeconds % 60;

    $("timerDisplay").textContent =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    $("focusSessions").textContent = focusSessions;
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerRunning = false;
    $("startTimer").textContent = "Start";
}

function startTimer() {
    if (timerRunning) {
        stopTimer();
        $("timerStatus").textContent = "Timer paused.";
        return;
    }

    timerRunning = true;
    $("startTimer").textContent = "Pause";
    $("timerStatus").textContent = `${timerMode} in progress...`;

    timerInterval = setInterval(() => {
        timerSeconds--;
        updateTimerDisplay();

        if (timerSeconds <= 0) {
            stopTimer();

            if (timerMode === "Focus") {
                focusSessions++;
                localStorage.setItem("focusSessions", focusSessions);
            }

            updateTimerDisplay();
            $("timerStatus").textContent = `${timerMode} completed!`;

            if ("Notification" in window &&
                Notification.permission === "granted") {
                new Notification("Focus timer", {
                    body: `${timerMode} session completed!`
                });
            }

            showToast(`${timerMode} completed!`);
        }
    }, 1000);
}

$("startTimer").addEventListener("click", startTimer);

$("resetTimer").addEventListener("click", () => {
    stopTimer();
    timerSeconds = timerMode === "Focus" ? 25 * 60 :
        timerMode === "Short break" ? 5 * 60 : 15 * 60;
    $("timerStatus").textContent = "Timer reset.";
    updateTimerDisplay();
});

document.querySelectorAll(".preset-btn").forEach(button => {
    button.addEventListener("click", () => {
        stopTimer();

        document.querySelectorAll(".preset-btn").forEach(btn => {
            btn.classList.toggle("active", btn === button);
        });

        timerMode = button.dataset.mode;
        timerSeconds = Number(button.dataset.minutes) * 60;

        $("focusModeLabel").textContent = timerMode.toUpperCase();
        $("timerStatus").textContent = "Ready when you are.";

        updateTimerDisplay();
    });
});

/* ---------- ANALYTICS ---------- */

function renderAnalytics() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;
    const rate = total ? Math.round(completed / total * 100) : 0;

    $("analyticsRate").textContent = rate + "%";
    $("analyticsCompleted").textContent = completed;
    $("analyticsPending").textContent = pending;
    $("analyticsFocus").textContent = focusSessions;

    const pendingRate = total ? 100 - rate : 0;

    $("completedBar").style.width = rate + "%";
    $("pendingBar").style.width = pendingRate + "%";
    $("completedBarText").textContent = rate + "%";
    $("pendingBarText").textContent = pendingRate + "%";

    const categories = [...new Set(tasks.map(task => task.category))];

    $("categoryAnalytics").innerHTML = categories.length
        ? categories.map(category => {
            const count = tasks.filter(task =>
                task.category === category
            ).length;

            const percent = total ? Math.round(count / total * 100) : 0;

            return `
                <div class="category-stat">
                    <div class="category-stat-head">
                        <span>${escapeHTML(category)}</span>
                        <strong>${count}</strong>
                    </div>
                    <div class="category-track">
                        <span style="width:${percent}%"></span>
                    </div>
                </div>
            `;
        }).join("")
        : `<div class="empty-state">No category data yet.</div>`;

    const lastSevenDays = [];

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        const key = dateKey(date);
        const count = tasks.filter(task =>
            task.completed && task.completedAt &&
            dateKey(new Date(task.completedAt)) === key
        ).length;

        lastSevenDays.push({
            label: date.toLocaleDateString("en-IN", { weekday: "short" }),
            count
        });
    }

    const max = Math.max(1, ...lastSevenDays.map(day => day.count));

    $("weeklyAnalytics").innerHTML = lastSevenDays.map(day => `
        <div class="weekly-column">
            <strong>${day.count}</strong>
            <div class="weekly-bar-wrap">
                <div class="weekly-bar" style="height:${Math.max(3, day.count / max * 100)}px"></div>
            </div>
            <small>${day.label}</small>
        </div>
    `).join("");
}

/* Store completion timestamps for accurate weekly analytics. */
const originalToggleTask = toggleTask;
toggleTask = function(id) {
    const task = tasks.find(item => String(item.id) === String(id));
    if (!task) return;

    const wasCompleted = task.completed;
    const oldCompletedAt = task.completedAt;

    originalToggleTask(id);

    const updated = tasks.find(item => String(item.id) === String(id));

    if (updated && !wasCompleted && updated.completed) {
        updated.completedAt = new Date().toISOString();
        saveTasks();
    } else if (updated && wasCompleted) {
        delete updated.completedAt;
        saveTasks();
    }

    renderAll();
};

/* ---------- DARK MODE ---------- */

function applyTheme() {
    const dark = localStorage.getItem("theme") === "dark";
    document.body.classList.toggle("dark", dark);
}

function toggleTheme() {
    const isDark = !document.body.classList.contains("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
    applyTheme();
}

$("themeBtn").addEventListener("click", toggleTheme);
$("headerThemeBtn").addEventListener("click", toggleTheme);
applyTheme();

/* ---------- BACKUP AND RESTORE ---------- */

function backupTasks() {
    const backup = {
        app: "Daily Task Planner",
        version: 5,
        exportedAt: new Date().toISOString(),
        tasks,
        focusSessions
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `daily-task-backup-${dateKey(new Date())}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    showToast("Backup downloaded.");
}

$("backupBtn").addEventListener("click", backupTasks);

$("restoreFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
        const content = JSON.parse(await file.text());

        const restoredTasks = Array.isArray(content)
            ? content
            : content.tasks;

        if (!Array.isArray(restoredTasks) ||
            !restoredTasks.every(task =>
                task && typeof task === "object" &&
                typeof task.title === "string"
            )) {
            throw new Error("Invalid backup format.");
        }

        if (!confirm(
            "Restore this backup? Your current task list will be replaced."
        )) return;

        const oldTasks = tasks;
        tasks = restoredTasks.map(normalizeTask);

        if (!saveTasks()) {
            tasks = oldTasks;
            return;
        }

        if (content && !Array.isArray(content) &&
            Number.isFinite(Number(content.focusSessions))) {
            focusSessions = Math.max(0, Number(content.focusSessions));
            localStorage.setItem("focusSessions", focusSessions);
        }

        renderAll();
        showToast("Backup restored successfully.");

    } catch (error) {
        console.error(error);
        showToast("Invalid backup file. Please select a valid JSON backup.");
    } finally {
        event.target.value = "";
    }
});

$("backupBtn").addEventListener("contextmenu", event => {
    event.preventDefault();
    $("restoreFile").click();
});

// Click the backup button normally to download.
// Use the browser's file picker through this separate restore shortcut.
const backupButton = $("backupBtn");
backupButton.title = "Click to download backup. Use the restore option below to restore.";

const restoreButton = document.createElement("button");
restoreButton.type = "button";
restoreButton.className = "nav-link";
restoreButton.innerHTML = '↥ <span>Restore backup</span>';
restoreButton.addEventListener("click", () => $("restoreFile").click());
backupButton.parentElement.insertBefore(restoreButton, $("sidebar-note"));

/* ---------- RENDER EVERYTHING ---------- */

function renderAll() {
    renderTasks();
    renderDashboard();
    renderCalendar();

    if (!$("analytics").classList.contains("hidden")) {
        renderAnalytics();
    }
}

function initializeApp() {
    updateDateHeader();
    updateTimerDisplay();
    renderAll();

    const startingSection = location.hash.replace("#", "");
    showSection(startingSection || "dashboard");

    checkReminders();
}

initializeApp();

// Refresh date, overdue status and dashboard information periodically.
setInterval(() => {
    updateDateHeader();
    renderDashboard();
    renderTasks();
}, 60000);
