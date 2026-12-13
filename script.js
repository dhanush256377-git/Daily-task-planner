
// Get HTML elements
const taskInput = document.getElementById("taskInput");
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

// Load tasks from LocalStorage
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];

let currentFilter = "all";
let editingTaskId = null;

// Save tasks
function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

// Add task
function addTask() {

    const title = taskInput.value.trim();

    if (title === "") {
        alert("Please enter a task!");
        return;
    }

    if (editingTaskId !== null) {
        return;
    }

    const task = {
        id: Date.now(),
        title: title,
        completed: false
    };

    tasks.push(task);

    saveTasks();

    taskInput.value = "";

    renderTasks();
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

        if (editingTaskId === task.id) {

            const editInput = document.createElement("input");
            editInput.type = "text";
            editInput.className = "form-control task-title";
            editInput.value = task.title;

            const saveBtn = document.createElement("button");
            saveBtn.className = "btn btn-success btn-sm";
            saveBtn.textContent = "Save";

            const cancelBtn = document.createElement("button");
            cancelBtn.className = "btn btn-secondary btn-sm";
            cancelBtn.textContent = "Cancel";

            const actions = document.createElement("div");
            actions.className = "task-actions";

            saveBtn.onclick = () => {

                const newTitle = editInput.value.trim();

                if (newTitle === "") {
                    alert("Task cannot be empty!");
                    return;
                }

                task.title = newTitle;
                editingTaskId = null;

                saveTasks();
                renderTasks();
            };

            cancelBtn.onclick = () => {
                editingTaskId = null;
                renderTasks();
            };

            actions.append(saveBtn, cancelBtn);
            li.append(editInput, actions);

        } else {

            const title = document.createElement("span");
            title.className = "task-title";
            title.textContent = task.title;

            const actions = document.createElement("div");
            actions.className = "task-actions";

            // Complete button
            const completeBtn = document.createElement("button");

            completeBtn.className = task.completed
                ? "btn btn-warning btn-sm"
                : "btn btn-success btn-sm";

            completeBtn.textContent = task.completed
                ? "Undo"
                : "Complete";

            completeBtn.onclick = () => {
                toggleTask(task.id);
            };

            // Edit button
            const editBtn = document.createElement("button");

            editBtn.className = "btn btn-primary btn-sm";
            editBtn.textContent = "Edit";

            editBtn.onclick = () => {
                editingTaskId = task.id;
                renderTasks();
            };

            // Delete button
            const deleteBtn = document.createElement("button");

            deleteBtn.className = "btn btn-danger btn-sm";
            deleteBtn.textContent = "Delete";

            deleteBtn.onclick = () => {
                deleteTask(task.id);
            };

            actions.append(completeBtn, editBtn, deleteBtn);

            li.append(title, actions);

        }

        taskList.appendChild(li);

    });

    // Update statistics
    totalTasks.textContent = `Total: ${tasks.length}`;

    const completedCount = tasks.filter(
        task => task.completed
    ).length;

    completedTasks.textContent =
        `Completed: ${completedCount}`;
}

// Complete or undo task
function toggleTask(id) {

    tasks = tasks.map(task => {

        if (task.id === id) {
            task.completed = !task.completed;
        }

        return task;
    });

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

// Add button event
addTaskBtn.addEventListener("click", addTask);

// Enter key event
taskInput.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        addTask();
    }

});

// Filter buttons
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
