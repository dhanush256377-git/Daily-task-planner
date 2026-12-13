const taskInput = document.getElementById("taskInput");
const taskDate = document.getElementById("taskDate");
const taskTime = document.getElementById("taskTime");
const addTaskBtn = document.getElementById("addTaskBtn");
const taskList = document.getElementById("taskList");
const totalTasks = document.getElementById("totalTasks");
const completedTasks = document.getElementById("completedTasks");

// Display current date
document.getElementById("currentDate").textContent =
    new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    });

// Set default task date to today
const now = new Date();

taskDate.value =
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

// Load tasks from LocalStorage
let tasks = [];

try {
    tasks = JSON.parse(localStorage.getItem("tasks")) || [];
} catch (error) {
    tasks = [];
}

// Add scheduling fields to existing saved tasks
tasks = tasks.map(task => ({
    ...task,
    dueDate: task.dueDate || "",
    dueTime: task.dueTime || "",
    reminded: task.reminded || false
}));

let currentFilter = "all";
let editingTaskId = null;

// Save tasks
function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

// Get task date and time
function dueDateTime(task) {
    if (!task.dueDate || !task.dueTime) {
        return null;
    }

    return new Date(`${task.dueDate}T${task.dueTime}`);
}

// Format task date and time
function dueLabel(task) {
    if (!task.dueDate && !task.dueTime) {
        return "No scheduled date or time";
    }

    let dateText = task.dueDate
        ? new Date(`${task.dueDate}T00:00:00`).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        })
        : "Date not set";

    return dateText + (task.dueTime ? " • " + task.dueTime : "");
}

// Add task
function addTask() {
    const title = taskInput.value.trim();

    if (!title) {
        alert("Please enter a task!");
        return;
    }

    if (editingTaskId !== null) {
        return;
    }

    const task = {
        id: Date.now(),
        title: title,
        completed: false,
        dueDate: taskDate.value,
        dueTime: taskTime.value,
        reminded: false
    };

    tasks.push(task);

    saveTasks();

    taskInput.value = "";
    taskTime.value = "";

    renderTasks();

    askNotificationPermission();
}

// Display tasks
function renderTasks() {
    taskList.innerHTML = "";

    let filteredTasks = tasks.filter(task => {
        if (currentFilter === "pending") {
            return !task.completed;
        }

        if (currentFilter === "completed") {
            return task.completed;
        }

        return true;
    });

    // Sort scheduled tasks by date and time
    filteredTasks.sort((a, b) => {
        const dateA = dueDateTime(a);
        const dateB = dueDateTime(b);

        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;

        return dateA - dateB;
    });

    if (filteredTasks.length === 0) {
        taskList.innerHTML = `
            <li class="list-group-item empty-message">
                No tasks available.
            </li>
        `;
    }

    filteredTasks.forEach(task => {
        const li = document.createElement("li");

        li.className = "list-group-item task-item";

        if (task.completed) {
            li.classList.add("completed");
        }

        // Edit task
        if (editingTaskId === task.id) {
            const wrap = document.createElement("div");
            wrap.className = "task-details w-100";

            const titleInput = document.createElement("input");
            titleInput.className = "form-control";
            titleInput.value = task.title;

            const dateInput = document.createElement("input");
            dateInput.type = "date";
            dateInput.className = "form-control";
            dateInput.value = task.dueDate;

            const timeInput = document.createElement("input");
            timeInput.type = "time";
            timeInput.className = "form-control";
            timeInput.value = task.dueTime;

            const actions = document.createElement("div");
            actions.className = "task-actions";

            const saveBtn = document.createElement("button");
            saveBtn.className = "btn btn-success btn-sm";
            saveBtn.textContent = "Save";

            saveBtn.onclick = () => {
                if (!titleInput.value.trim()) {
                    alert("Task cannot be empty!");
                    return;
                }

                task.title = titleInput.value.trim();
                task.dueDate = dateInput.value;
                task.dueTime = timeInput.value;
                task.reminded = false;

                editingTaskId = null;

                saveTasks();
                renderTasks();
            };

            const cancelBtn = document.createElement("button");
            cancelBtn.className = "btn btn-secondary btn-sm";
            cancelBtn.textContent = "Cancel";

            cancelBtn.onclick = () => {
                editingTaskId = null;
                renderTasks();
            };

            actions.append(saveBtn, cancelBtn);

            wrap.append(titleInput, dateInput, timeInput, actions);

            li.append(wrap);
        } else {
            const details = document.createElement("div");
            details.className = "task-details";

            const title = document.createElement("span");
            title.className = "task-title";
            title.textContent = task.title;

            const due = document.createElement("span");
            due.className = "task-due";
            due.textContent = "🕒 " + dueLabel(task);

            const dueAt = dueDateTime(task);

            if (!task.completed && dueAt && dueAt < new Date()) {
                due.classList.add("overdue");
            }

            details.append(title, due);

            const actions = document.createElement("div");
            actions.className = "task-actions";

            // Complete or undo
            const completeBtn = document.createElement("button");

            completeBtn.className = task.completed
                ? "btn btn-warning btn-sm"
                : "btn btn-success btn-sm";

            completeBtn.textContent = task.completed
                ? "Undo"
                : "Complete";

            completeBtn.onclick = () => toggleTask(task.id);

            // Edit
            const editBtn = document.createElement("button");
            editBtn.className = "btn btn-primary btn-sm";
            editBtn.textContent = "Edit";

            editBtn.onclick = () => {
                editingTaskId = task.id;
                renderTasks();
            };

            // Delete
            const deleteBtn = document.createElement("button");
            deleteBtn.className = "btn btn-danger btn-sm";
            deleteBtn.textContent = "Delete";

            deleteBtn.onclick = () => deleteTask(task.id);

            actions.append(completeBtn, editBtn, deleteBtn);

            li.append(details, actions);
        }

        taskList.appendChild(li);
    });

    // Update statistics
    totalTasks.textContent = `Total: ${tasks.length}`;

    completedTasks.textContent =
        `Completed: ${tasks.filter(task => task.completed).length}`;
}

// Complete or undo task
function toggleTask(id) {
    tasks = tasks.map(task =>
        task.id === id
            ? { ...task, completed: !task.completed }
            : task
    );

    saveTasks();
    renderTasks();
}

// Delete task
function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) {
        return;
    }

    tasks = tasks.filter(task => task.id !== id);

    saveTasks();
    renderTasks();
}

// Ask browser for notification permission
function askNotificationPermission() {
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
    }
}

// Check task reminders
function checkReminders() {
    if (!("Notification" in window) || Notification.permission !== "granted") {
        return;
    }

    const now = new Date();
    let changed = false;

    tasks.forEach(task => {
        const due = dueDateTime(task);

        if (!task.completed && due && due <= now && !task.reminded) {
            new Notification("Daily Task Planner", {
                body: "Task due: " + task.title
            });

            task.reminded = true;
            changed = true;
        }
    });

    if (changed) {
        saveTasks();
    }
}

// Check reminders every 30 seconds while page is open
setInterval(checkReminders, 30000);

// Add task button
addTaskBtn.addEventListener("click", addTask);

// Enter key to add task
taskInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        addTask();
    }
});

// Task filters
document.querySelectorAll(".filter-btn").forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        document.querySelectorAll(".filter-btn").forEach(btn => {
            btn.classList.remove("active", "btn-primary");
            btn.classList.add("btn-outline-primary");
        });

        button.classList.add("active", "btn-primary");
        button.classList.remove("btn-outline-primary");

        renderTasks();
    });
});

// Initial display
renderTasks();
checkReminders();