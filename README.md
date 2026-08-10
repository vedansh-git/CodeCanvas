# ⌨ CollabCode (CodeCanvas) — Real-Time Collaborative Code Editor & Classroom

A feature-rich, full-stack real-time collaborative coding platform where multiple developers and students can write, edit, run code, draw on whiteboards, interact with AI pair programmers, participate in live instructor-led coding sessions, and persist their work with MongoDB & Google Auth.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔗 **Room System & Guest Mode** | Create or join rooms using a 6-character Room ID instantly as a guest or logged-in user |
| ⚡ **Real-time Sync** | Multi-user code editing with sub-millisecond WebSocket broadcast via Socket.IO |
| 🔐 **User Authentication** | Sign up/log in with Email/Password or 1-Click **Google OAuth 2.0** |
| 🗄️ **MongoDB Persistence** | Persist room code state, chat history, user profiles, and code execution logs automatically |
| 📁 **My Saved Rooms** | Access your saved personal coding rooms and previous collaboration sessions anytime |
| 🎓 **Instructor Classroom Mode** | Live coding classroom with spotlight selection, laser pointer, raise hand, scroll sync, and annotations |
| 🤖 **AI Pair & AI Interviewer** | Gemini AI code completion, fix, optimize, problem evaluation, and PDF analysis |
| 💬 **Live Chat** | In-room chat with full room discussion history |
| 👥 **User Presence & Cursors** | See online users with live colored cursor indicators and role badges |
| ▶ **Dual Execution Engines** | Run batch code via Judge0 API or interactive terminal execution |
| 🎨 **Collaborative Whiteboard** | Real-time multi-user drawing canvas and whiteboard |
| 🎙️ **Voice Chat** | Integrated web voice controls for effortless audio communication |
| 🌐 **Multi-language Support** | JS, TS, Python, Java, C++, C, Go, Rust |

---

## 🏗 Tech Stack

### **Frontend**
- **Core**: React 18
- **Editor**: Monaco Editor (VS Code engine)
- **Real-Time Communication**: Socket.IO Client & WebRTC (Voice Chat)
- **Authentication**: `@react-oauth/google` (Google Identity Services)
- **PDF Generation**: `jspdf`
- **Styling**: CSS Custom Properties & Glassmorphism Design System

### **Backend**
- **Runtime**: Node.js + Express
- **Real-Time Server**: Socket.IO
- **Database & ODM**: MongoDB Atlas + Mongoose
- **Security & Auth**: JSON Web Tokens (JWT), `bcryptjs`, `google-auth-library`
- **AI Integrations**: Google Gemini AI (`@google/genai`)
- **Code Execution**: Judge0 CE API + Node.js ChildProcess Execution Manager

---

## 📁 Project Structure

```
collab-code/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js          ← MongoDB Atlas connection & index sync
│   │   ├── middleware/
│   │   │   └── authMiddleware.js    ← JWT authentication & optional guest middleware
│   │   ├── models/
│   │   │   ├── User.js              ← User Mongoose schema (Local + Google OAuth)
│   │   │   ├── Room.js              ← Room code state Mongoose schema
│   │   │   ├── Message.js           ← Room chat message Mongoose schema
│   │   │   └── Submission.js        ← Code execution history Mongoose schema
│   │   ├── routes/
│   │   │   ├── authRoutes.js        ← REST API for register, login, & Google Auth
│   │   │   └── roomRoutes.js        ← REST API for saved rooms & execution logs
│   │   ├── ExecutionService.js      ← Façade for code execution requests
│   │   ├── executionManager.js      ← Process manager for interactive execution
│   │   ├── codeRunner.js           ← Judge0 API integration
│   │   ├── roomManager.js          ← In-memory & MongoDB auto-sync room state
│   │   ├── aiPair.js               ← Gemini AI pair programmer logic
│   │   ├── aiInterviewer.js        ← Gemini AI placement interviewer & evaluation
│   │   ├── geminiService.js        ← Gemini code explanation & PDF doc generator
│   │   ├── problems.js             ← Curated coding challenge dataset
│   │   └── server.js               ← Express + Socket.IO entry point
│   ├── .env
│   └── package.json
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/
    │   │   ├── Lobby.jsx            ← Create/join room & saved rooms screen
    │   │   ├── EditorRoom.jsx       ← Main collaborative room workspace
    │   │   ├── AuthModal.jsx        ← Email/Password & Google Login modal
    │   │   ├── AuthHeader.jsx       ← User profile badge & header controls
    │   │   ├── UserSavedRoomsModal.jsx ← Saved MongoDB rooms dialog
    │   │   ├── CodeEditor.jsx       ← Monaco editor wrapper
    │   │   ├── ChatPanel.jsx        ← Real-time room chat
    │   │   ├── UserList.jsx         ← Active user list & instructor permissions
    │   │   ├── OutputPanel.jsx      ← Code execution result panel
    │   │   ├── StdinPanel.jsx       ← Custom input STDIN panel
    │   │   ├── Terminal.jsx         ← Interactive execution terminal
    │   │   ├── Whiteboard.jsx       ← Multi-user collaborative drawing canvas
    │   │   ├── ProblemPanel.jsx     ← Coding problem dataset panel
    │   │   ├── AIInterviewPanel.jsx ← AI Placement Interviewer UI
    │   │   ├── AIPairPanel.jsx      ← AI Pair programmer assistant UI
    │   │   ├── VoiceControl.jsx     ← Live voice chat controls
    │   │   ├── InstructorConfirmModal.jsx ← Instructor mode confirm dialog
    │   │   ├── InstructorAnnotations.jsx  ← Live instructor drawing overlay
    │   │   └── CollabCodeLogo.jsx   ← Logo component
    │   ├── context/
    │   │   └── AuthContext.js       ← React context for global auth state
    │   ├── hooks/
    │   │   ├── useSocket.js         ← Socket.IO connection hook
    │   │   └── useVoiceChat.js      ← Voice communication hook
    │   ├── utils/
    │   │   ├── utils.js             ← Language configs & room ID generator
    │   │   └── pdfGenerator.js      ← PDF documentation generator
    │   ├── styles/
    │   │   └── global.css           ← Global design system tokens
    │   ├── App.js
    │   └── index.js
    ├── .env
    └── package.json
```

---

## 🚀 Step-by-Step Setup

### Prerequisites
Make sure you have these installed:
- **Node.js** v16 or higher → https://nodejs.org
- **npm** (comes with Node.js)
- **MongoDB Atlas** database connection string (or local MongoDB)

---

### Step 1 — Navigate to Project Directory

```bash
cd collab-code
```

---

### Step 2 — Set up the Backend

```bash
# Navigate to backend folder
cd backend

# Install dependencies
npm install
```

Configure `backend/.env`:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/collabcode?retryWrites=true&w=majority
JWT_SECRET=collabcode_secret_jwt_key_2026
GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
GEMINI_API_KEY=your_gemini_api_key_here
JUDGE0_API_KEY=your_rapidapi_key_here
```

---

### Step 3 — Start the Backend

```bash
# Inside the backend/ folder
npm run dev
```

You should see:
```
✅ [MongoDB] Atlas Connected Successfully
🚀 Server running on http://localhost:5000
   Accepting connections from: http://localhost:3000
```

---

### Step 4 — Set up the Frontend

Open a **new terminal window/tab** (keep the backend running):

```bash
# Navigate to frontend folder
cd frontend

# Install dependencies
npm install
```

Configure `frontend/.env`:

```env
REACT_APP_SERVER_URL=http://localhost:5000
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
```

---

### Step 5 — Start the Frontend

```bash
# Inside the frontend/ folder
npm start
```

Your browser will automatically open **http://localhost:3000**

---

## 🔌 How It Works (Architecture)

```
Browser A (Client)              Node.js + Express Server           Browser B (Client)
──────────────────              ────────────────────────           ──────────────────
Type Code        ── Socket ──►  Broadcast Edit      ── Socket ──►  Update Monaco Editor
Send Chat        ── Socket ──►  Persist to MongoDB  ── Socket ──►  Render Chat History
Run Code         ── HTTP   ──►  Judge0 API / Process ── HTTP  ──►  Display Output
Sign in Google   ── HTTP   ──►  Google Auth + JWT    ── DB    ──►  Save to MongoDB Atlas
```

---

## 🛠 Supported Languages

| Language | Execution Engine |
|---|---|
| JavaScript | Node.js |
| TypeScript | Node.js / TS-Node |
| Python | Python 3 |
| Java | OpenJDK |
| C++ | GCC |
| C | GCC |
| Go | Go Compiler |
| Rust | Rustc |

---

## 📈 Completed Roadmap & Enhancements

- [x] Add User Authentication (JWT + Email/Password & Google OAuth 2.0)
- [x] Persist Rooms, Code, Chat, and Execution Submissions in MongoDB Atlas
- [x] Implement Instructor Mode (Live Coding Classroom)
- [x] Add Gemini AI Pair Programmer & Placement Interviewer
- [x] Collaborative Multi-user Whiteboard
- [x] Guest Mode for instant frictionless collaboration

---

*Made with ❤ by VR*
