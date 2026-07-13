# ♻️ StorageHub NAS — Recycled Laptop → DIY Network Storage

> **Turn your old, unused laptop into a fully functional Network Attached Storage server — for almost zero cost.**

Instead of buying expensive NAS hardware or tinkering with ESP32 boards, this project repurposes a retired laptop — motherboard, hard drive, Wi-Fi, battery (built-in UPS!) — into a sleek, self-hosted cloud storage solution with a **custom 3D-printed enclosure** designed in Blender.

![Status](https://img.shields.io/badge/status-active-brightgreen) ![Node.js](https://img.shields.io/badge/node.js-v18+-green) ![License](https://img.shields.io/badge/license-MIT-blue)

---

## Research Poster

![StorageHub NAS Research Poster](poster.png)

---

## 🧠 Why Recycle a Laptop?

| Need | ESP32 / Pi | Old Laptop ✅ |
|---|---|---|
| Storage | External SD card | Built-in HDD/SSD (250GB–1TB+) |
| Networking | Needs extra modules | Wi-Fi + Ethernet built-in |
| Battery / UPS | None | Laptop battery = free UPS |
| Processing power | Very limited | Full x86 CPU |
| Cost | $20–60 + peripherals | **$0** (already have it) |
| Form factor | Bare PCB | Custom 3D-printed enclosure |

---

## 🔧 Hardware Setup

### What You Need
- **1x Old Laptop** — any laptop that still boots (broken screen/keyboard is fine!)
- **Ethernet cable** (optional, for faster transfers)
- **Power adapter** for the laptop
- **3D printer** (optional, for the custom enclosure)

### Salvaged Components Used
| Component | Source | Role |
|---|---|---|
| Motherboard + CPU | Laptop | Runs the NAS server (Node.js) |
| HDD / SSD | Laptop | Primary file storage |
| Wi-Fi Card | Laptop | Network connectivity |
| Battery | Laptop | Built-in UPS for power outages |
| Fan | Laptop | Cooling (reused in the enclosure) |
| RAM | Laptop | System memory |

### 3D-Printed Enclosure
A custom enclosure designed in **Blender** houses the stripped-down laptop internals in a compact, ventilated form factor. All 3D print files (`.stl`) live in the [`3d-print-assets/`](3d-print-assets/) folder.

> **See:** [`3d-print-assets/README.md`](3d-print-assets/README.md) for print settings and part descriptions.

---

## ✨ Software Features

- **🔐 Dual Login System** — Separate admin and pod user authentication
- **📦 Pod Architecture** — Isolated storage containers per user, each pod gets its own sandboxed directory
- **📁 Full File Manager** — Upload, download, delete, create folders — all from the browser
- **🔗 File Sharing** — Generate public shareable links for any file
- **📊 Live System Stats** — Real-time CPU, RAM, and disk usage monitoring (admin panel)
- **🖥️ Admin Dashboard** — Manage all pod accounts, view passwords, delete pods + their storage
- **🌐 Ngrok Tunnel** — Expose your NAS to the internet securely with one click
- **📱 ntfy.sh Push Notifications** — Auto-sends the public NAS URL to your phone
- **↕️ Drag & Drop Upload** — Drag files directly onto the file manager
- **🚀 Autostart** — `start-nas.bat` handles everything: cleanup, ngrok download, server launch, tunneling

---

## 🏗️ Project Structure

```
NAS/
├── server.js              # Express.js backend (routes, auth, file ops)
├── database.js            # SQLite schema + default admin setup
├── package.json           # Node.js dependencies
├── start-nas.bat          # One-click startup (server + ngrok tunnel)
├── .env                   # API keys (ngrok token, ntfy topic)
├── nas.db                 # SQLite database (auto-created)
├── storage/               # File storage root (auto-created)
│   └── pods/              # Per-pod isolated directories
│       ├── family-photos/
│       └── work-docs/
├── public/                # Frontend SPA
│   ├── index.html         # Main page (Tailwind CSS + Font Awesome)
│   ├── app.js             # All frontend logic (auth, files, stats, admin)
│   └── style.css          # Custom scrollbar, animations
└── 3d-print-assets/       # Blender-designed enclosure STL files
    └── README.md          # Print settings and part list
```

---

## 🚀 Installation & Running

### 1. Clone & Install
```bash
git clone https://github.com/Akashhh739/NAS.git
cd NAS
npm install
```

### 2. Configure Environment
Create a `.env` file in the root:
```env
ngrok_api_key="your_ngrok_auth_token_here"
ntfy_topic="your_ntfy_topic_here"
```

### 3. Start the NAS

**Option A — Simple start:**
```bash
npm start
# Server runs at http://localhost:3000
```

**Option B — Full autostart with ngrok (recommended):**
```bash
start-nas.bat
```

The batch script will:
1. Kill any stale processes from a previous run
2. Auto-download `ngrok.exe` if missing
3. Authenticate ngrok with your API key
4. Start the Node.js NAS server in the background
5. Start the ngrok tunnel on port 3000
6. Push the public URL to your phone via ntfy.sh
7. Gracefully cleanup on exit

### 4. Login
- **Default Admin:** `akash` / `akashstores` (change this!)
- **Pod Users:** Create a new pod from the login screen

---

## 📡 API Routes Reference

### Authentication
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/admin/login` | — | Admin login (bcrypt) |
| `POST` | `/api/pods/login` | — | Pod user login |
| `POST` | `/api/pods/create` | — | Create new pod + auto-login |
| `POST` | `/api/logout` | — | Destroy session |
| `GET` | `/api/me` | — | Check current auth status |

### File Operations
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/files?path=` | ✅ | List files and folders |
| `POST` | `/api/folders` | ✅ | Create a new folder |
| `POST` | `/api/files/upload` | ✅ | Upload files (multipart, header: `x-folder-path`) |
| `GET` | `/api/files/download?path=` | ✅ | Download a file |
| `DELETE` | `/api/items?path=` | ✅ | Delete a file or folder |

### Sharing
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/share` | ✅ | Generate a shareable link |
| `GET` | `/s/:hash` | — | Access shared file (public, no login needed) |

### System & Admin
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/stats` | ✅ | CPU, RAM, disk stats |
| `GET` | `/api/admin/pods` | Admin | List all pods |
| `DELETE` | `/api/admin/pods/:name` | Admin | Delete pod + storage |

---

## 📦 Pod System — How It Works

Pods provide **isolated, sandboxed storage** for different users (family members, friends, etc.):

```
storage/
├── pods/
│   ├── mom/          ← Mom can only see her files
│   ├── brother/      ← Brother's private storage
│   └── work/         ← Work files, separate from personal
```

- **Anyone** can create a pod from the login screen (no admin needed)
- Each pod gets its own directory under `storage/pods/<name>/`
- Pod users **cannot** see other pods' files or system stats
- **Admins** can see everything, manage all pods, and delete pods + their data
- Pod passwords are stored separately from admin passwords

---

## ⚙️ Autostart & Headless Operation

For a true NAS experience, you want the server to start automatically when the laptop boots:

### Windows (Task Scheduler)
1. Open **Task Scheduler** → Create Basic Task
2. Trigger: **At startup**
3. Action: **Start a program** → Browse to `start-nas.bat`
4. Check **"Run whether user is logged on or not"**

### Alternative: Startup Folder
1. Press `Win + R` → type `shell:startup`
2. Create a shortcut to `start-nas.bat` in that folder

> The batch script handles everything: process cleanup, ngrok setup, server launch, and tunneling — no manual steps needed.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express.js |
| Database | SQLite3 |
| Frontend | HTML + Tailwind CSS + Vanilla JS |
| Icons | Font Awesome 6 |
| File Upload | Multer |
| System Stats | systeminformation |
| Password Hashing | bcrypt (admin accounts) |
| Tunneling | ngrok |
| Push Notifications | ntfy.sh |

---

## 🔒 Security Notes

> [!WARNING]  
> - Change the default admin password immediately after first login
> - Pod passwords are stored in plaintext — admin accounts use bcrypt hashing
> - The session secret in `server.js` is hardcoded — change it for production
> - Keep your `.env` file safe and never commit it to version control

---

## 📄 License

MIT — Do whatever you want with it. Recycle more laptops. 🌱
