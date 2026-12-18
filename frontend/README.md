## Tech Stack

- React
- Vite
- React Router
- Tailwind CSS
- Recharts

---

## Prerequisites

Before running the frontend, make sure the following are installed:

- Node.js
- npm (included with Node.js)

You can check whether they are installed using:

```bash
node --version
npm --version
```

If Node.js is not installed, download and install it before continuing.

---

## Frontend Setup

### 1. Navigate to the frontend folder

From the project root:

```bash
cd frontend
```

### 2. Install dependencies

```bash
npm install
```

This will install all required frontend dependencies listed in `package.json`.

### 3. Start the development server

```bash
npm run dev
```

Vite will display the local development URL in the terminal, usually:

```text
http://localhost:5173
```

Open the URL in your browser to access the application.

---

## Current Pages

The frontend currently contains the following pages:

- Login
- Sign Up
- Dashboard
- Transactions
- Budget
- Forecast
- Scenarios

---


## Backend Integration

The frontend is currently being integrated with the backend API.

To run the backend, open a separate terminal from the **project root directory** and run:

```bash
uvicorn backend.main:app --reload
```

The backend runs locally at:

```text
http://127.0.0.1:8000
```