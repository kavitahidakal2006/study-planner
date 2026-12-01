# Study Planner

A modern, responsive college Study Planner web application built with **HTML**, **CSS**, **JavaScript**, and **Browser Local Storage**. Designed with a clean blue-and-white academic interface to help students organize assignments, track subjects, prioritize deadlines, and monitor semester progress.

## Features

- **Dashboard Overview**
  - Displays the **Study Planner** workspace with the current date.
  - Real-time summary statistics for **Total Tasks**, **Completed Tasks**, and **Pending Tasks**, plus overall completion progress.
- **Create Tasks (Add)**
  - Add tasks with a **Title**, **Subject Name** (with smart autocomplete suggestions), **Due Date**, and **Priority** (`High`, `Medium`, `Low`).
  - Client-side form validation with clear inline error feedback.
- **View & Organize Tasks**
  - Clean task cards displaying task title, subject, formatted due date (including overdue and due-today indicators), priority, and status.
  - Sort tasks by **Due Date**, **Priority**, or **Recently Added**.
- **Update Tasks (Edit & Status Toggle)**
  - Toggle any task between **Pending** and **Completed** with one click.
  - Edit existing task details (title, subject, due date, priority, status) in an accessible modal dialog.
- **Delete Tasks**
  - Delete tasks with a custom confirmation dialog before removal.
- **Search & Filter**
  - Live search by **task title** or **subject name**.
  - Filter by **All**, **Pending**, or **Completed**, and filter directly by **Subject** from the sidebar.
- **Local Storage Persistence**
  - All tasks are automatically saved to `localStorage` so your planner state remains intact across browser refreshes.
- **Responsive Design**
  - Adapts cleanly across desktop, tablet, and mobile viewports with an accessible slide-over navigation drawer on smaller screens.

## Technologies Used

- **HTML5**: Semantic structure (`header`, `aside`, `main`, `section`, accessible dialogs, and ARIA attributes).
- **CSS3**: Custom properties, CSS Grid, Flexbox, responsive media queries, and `tabular-nums` alignment.
- **JavaScript (ES6+)**: Modular state management, DOM rendering, event delegation, form validation, and `localStorage` persistence.
- **Browser Local Storage**: Persistent client-side data storage without requiring a backend server.

## Project Structure

```text
├── index.html   # Main HTML document and modal markup
├── style.css    # Responsive blue-and-white dashboard styles
├── app.js       # CRUD operations, filtering, validation, and Local Storage
└── README.md    # Project documentation and setup instructions
```

## How to Run Locally

### Option 1: Using the Project Dev Server (Vite)

1. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open the local URL shown in the terminal (by default `http://localhost:3000`).

### Option 2: Using Any Static HTTP Server

Because this application uses pure HTML, CSS, and ES modules (`<script type="module" src="/app.js"></script>`), you can serve the root directory with any static web server:

```bash
npx serve .
```

or with Python:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
