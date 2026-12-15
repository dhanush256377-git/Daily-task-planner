
 // ==========================================
 // DAILY TASK PLANNER
 // ==========================================

 // Get HTML elements
 const taskInput = document.getElementById("taskInput");
 const taskDate = document.getElementById("taskDate");
 const taskTime = document.getElementById("taskTime");
 const addTaskBtn = document.getElementById("addTaskBtn");
 const taskList = document.getElementById("taskList");
 const totalTasks = document.getElementById("totalTasks");
 const completedTasks = document.getElementById("completedTasks");
 const currentDate = document.getElementById("currentDate");

 // ==========================================
 // DISPLAY CURRENT DATE
 // ==========================================

 currentDate.textContent = new Date().toLocaleDateString("en-IN", {
     weekday: "long",
     year: "numeric",
     month: "long",
     day: "numeric"
 });

 // Set today's date as default
 function setTodayDate() {
     const now = new Date();

     taskDate.value =
         `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
 }

 setTodayDate();

 // ==========================================
 // LOAD TASKS FROM LOCAL STORAGE
 // ==========================================

 let tasks = [];

 try {
     const savedTasks = JSON.parse(localStorage.getItem("tasks"));

     tasks = Array.isArray(savedTasks) ? savedTasks : [];
 } catch (error) {
     console.error("Error loading tasks:", error);
     tasks = [];
 }

 // Add missing scheduling properties to old tasks
 tasks = tasks.map(task => ({
     ...task,
     dueDate: task.dueDate || "",
     dueTime: task.dueTime || "",
     reminded: task.reminded || false
 }));

 let currentFilter = "all";
 let editingTaskId = null;

 // ==========================================
 // SAVE TASKS
 // ==========================================

 function saveTasks() {
     try {
         localStorage.setItem("tasks", JSON.stringify(tasks));
         return true;
     } catch (error) {
         console.error("Error saving tasks:", error);
         alert("Unable to save tasks. Check your browser storage.");
         return false;
     }
 }

 // ==========================================
 // GET TASK DATE AND TIME
 // ==========================================

 function dueDateTime(task) {
     if (!task.dueDate || !task.dueTime) {
         return null;
     }

     const date = new Date(`${task.dueDate}T${task.dueTime}`);

     return isNaN(date.getTime()) ? null : date;
 }

 // Format date and time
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

 // ==========================================
 // ADD TASK
 // ==========================================

 function addTask() {
     const title = taskInput.value.trim();

     if (!title) {
         alert("Please enter a task!");
         taskInput.focus();
         return;
     }

     if (editingTaskId !== null) {
         alert("Please save or cancel the task you are editing first.");
         return;
     }

     const task = {
         id: Date.now() + Math.random(),
         title: title,
         completed: false,
         dueDate: taskDate.value,
         dueTime: taskTime.value,
         reminded: false
     };

     tasks.push(task);

     if (!saveTasks()) {
         tasks.pop();
         return;
     }

     taskInput.value = "";
     taskTime.value = "";

     renderTasks();
     askNotificationPermission();
 }

 // ==========================================
 // DISPLAY TASKS
 // ==========================================

 function renderTasks() {
     taskList.innerHTML = "";

     // Filter tasks
     let filteredTasks = tasks.filter(task => {
         if (currentFilter === "pending") {
             return !task.completed;
         }

         if (currentFilter === "completed") {
             return task.completed;
         }

         return true;
     });

     // Sort scheduled tasks
     filteredTasks.sort((a, b) => {
         const dateA = dueDateTime(a);
         const dateB = dueDateTime(b);

         if (!dateA && !dateB) return 0;
         if (!dateA) return 1;
         if (!dateB) return -1;

         return dateA - dateB;
     });

     // Empty message
     if (filteredTasks.length === 0) {
         const emptyMessage = document.createElement("li");

         emptyMessage.className = "list-group-item empty-message";
         emptyMessage.textContent = "No tasks available.";

         taskList.appendChild(emptyMessage);
     }

     // Display each task
     filteredTasks.forEach(task => {
         const li = document.createElement("li");

         li.className = "list-group-item task-item";

         if (task.completed) {
             li.classList.add("completed");
         }

         // ==================================
         // EDIT TASK MODE
         // ==================================

         if (editingTaskId === task.id) {
             const wrap = document.createElement("div");
             wrap.className = "task-details w-100";

             const titleInput = document.createElement("input");
             titleInput.type = "text";
             titleInput.className = "form-control";
             titleInput.value = task.title;
             titleInput.setAttribute("aria-label", "Edit task name");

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

             // Save button
             const saveBtn = document.createElement("button");

             saveBtn.className = "btn btn-success btn-sm";
             saveBtn.textContent = "Save";

             saveBtn.onclick = () => {
                 const updatedTitle = titleInput.value.trim();

                 if (!updatedTitle) {
                     alert("Task cannot be empty!");
                     titleInput.focus();
                     return;
                 }

                 const oldTask = { ...task };

                 task.title = updatedTitle;
                 task.dueDate = dateInput.value;
                 task.dueTime = timeInput.value;
                 task.reminded = false;

                 if (!saveTasks()) {
                     Object.assign(task, oldTask);
                     return;
                 }

                 editingTaskId = null;
                 renderTasks();
             };

             // Cancel button
             const cancelBtn = document.createElement("button");

             cancelBtn.className = "btn btn-secondary btn-sm";
             cancelBtn.textContent = "Cancel";

             cancelBtn.onclick = () => {
                 editingTaskId = null;
                 renderTasks();
             };

             actions.append(saveBtn, cancelBtn);

             wrap.append(titleInput, dateInput, timeInput, actions);

             li.appendChild(wrap);

         } else {

             // ==================================
             // NORMAL TASK DISPLAY
             // ==================================

             const details = document.createElement("div");
             details.className = "task-details";

             const title = document.createElement("span");

             title.className = "task-title";
             title.textContent = task.title;

             const due = document.createElement("span");

             due.className = "task-due";
             due.textContent = "🕒 " + dueLabel(task);

             // Check overdue tasks
             const dueAt = dueDateTime(task);

             if (!task.completed && dueAt && dueAt < new Date()) {
                 due.classList.add("overdue");
             }

             details.append(title, due);

             const actions = document.createElement("div");
             actions.className = "task-actions";

             // Complete / Undo button
             const completeBtn = document.createElement("button");

             completeBtn.className = task.completed
                 ? "btn btn-warning btn-sm"
                 : "btn btn-success btn-sm";

             completeBtn.textContent = task.completed
                 ? "Undo"
                 : "Complete";

             completeBtn.onclick = () => toggleTask(task.id);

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

             deleteBtn.onclick = () => deleteTask(task.id);

             actions.append(completeBtn, editBtn, deleteBtn);

             li.append(details, actions);
         }

         taskList.appendChild(li);
     });

     // ==================================
     // UPDATE TASK STATISTICS
     // ==================================

     totalTasks.textContent = `Total: ${tasks.length}`;

     completedTasks.textContent =
         `Completed: ${tasks.filter(task => task.completed).length}`;
 }

 // ==========================================
 // COMPLETE OR UNDO TASK
 // ==========================================

 function toggleTask(id) {
     const task = tasks.find(task => task.id === id);

     if (!task) return;

     const oldCompleted = task.completed;
     const oldReminded = task.reminded;

     task.completed = !task.completed;

     if (!task.completed) {
         task.reminded = false;
     }

     if (!saveTasks()) {
         task.completed = oldCompleted;
         task.reminded = oldReminded;
         return;
     }

     renderTasks();
 }

 // ==========================================
 // DELETE TASK
 // ==========================================

 function deleteTask(id) {
     if (!confirm("Are you sure you want to delete this task?")) {
         return;
     }

     const oldTasks = [...tasks];

     tasks = tasks.filter(task => task.id !== id);

     if (!saveTasks()) {
         tasks = oldTasks;
         return;
     }

     renderTasks();
 }

 // ==========================================
 // BROWSER NOTIFICATION PERMISSION
 // ==========================================

 function askNotificationPermission() {
     if (!("Notification" in window)) {
         console.log("Notifications are not supported.");
         return;
     }

     if (!window.isSecureContext) {
         console.log("Notifications require HTTPS or localhost.");
         return;
     }

     if (Notification.permission === "default") {
         Notification.requestPermission().catch(error => {
             console.error("Notification permission error:", error);
         });
     }
 }

 // ==========================================
 // CHECK TASK REMINDERS
 // ==========================================

 function checkReminders() {
     if (
         !("Notification" in window) ||
         Notification.permission !== "granted"
     ) {
         return;
     }

     const now = new Date();
     let changed = false;

     tasks.forEach(task => {
         const due = dueDateTime(task);

         if (
             !task.completed &&
             due &&
             due <= now &&
             !task.reminded
         ) {
             try {
                 new Notification("Daily Task Planner", {
                     body: "Task due: " + task.title
                 });

                 task.reminded = true;
                 changed = true;
             } catch (error) {
                 console.error("Unable to show notification:", error);
             }
         }
     });

     if (changed) {
         saveTasks();
     }
 }

 // Check reminders every 30 seconds
 setInterval(checkReminders, 30000);

 // ==========================================
 // ADD TASK BUTTON EVENT
 // ==========================================

 addTaskBtn.addEventListener("click", addTask);

 // Add task using Enter key
 taskInput.addEventListener("keydown", event => {
     if (event.key === "Enter") {
         addTask();
     }
 });

 // ==========================================
 // TASK FILTERS
 // ==========================================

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

 // ==========================================
 // INITIAL DISPLAY
 // ==========================================

 renderTasks();
 checkReminders();
