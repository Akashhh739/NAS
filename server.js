const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const si = require('systeminformation');
const crypto = require('crypto');
const { get, run, all } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const STORAGE_DIR = path.join(__dirname, 'storage');

if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'nas-super-secret-key-change-in-prod',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

// Path Helper for Pod isolation
const getSafeBaseDir = (req) => {
  if (req.session.isAdmin) return STORAGE_DIR; 
  if (req.session.podName) {
    const podDir = path.join(STORAGE_DIR, 'pods', req.session.podName);
    if (!fs.existsSync(podDir)) fs.mkdirSync(podDir, { recursive: true });
    return podDir;
  }
  return STORAGE_DIR;
};

const getSafePath = (req, relPath) => {
  const baseDir = getSafeBaseDir(req);
  if (!relPath) return baseDir;
  const resolved = path.resolve(baseDir, relPath);
  if (!resolved.startsWith(baseDir)) return baseDir;
  return resolved;
};

// File upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const relPath = req.headers['x-folder-path'] || '';
    const uploadPath = getSafePath(req, relPath);
    if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Middlewares
const requireAuth = (req, res, next) => {
  if (req.session.userId || req.session.podId) next();
  else res.status(401).json({ error: 'Unauthorized' });
};

const requireAdmin = (req, res, next) => {
  if (req.session.isAdmin) next();
  else res.status(403).json({ error: 'Forbidden. Admin access required.' });
};

// --- AUTH ROUTES ---
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await get('SELECT * FROM users WHERE username = ?', [username]);
    if (user && await bcrypt.compare(password, user.password)) {
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.isAdmin = true;
      res.json({ message: 'Logged in as admin', username: user.username, isAdmin: true });
    } else {
      res.status(401).json({ error: 'Invalid administrative credentials' });
    }
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

app.post('/api/pods/login', async (req, res) => {
  const { podName, password } = req.body;
  try {
    const pod = await get('SELECT * FROM pods WHERE pod_name = ?', [podName]);
    if (pod && pod.password === password) {
      req.session.podId = pod.id;
      req.session.podName = pod.pod_name;
      req.session.isAdmin = false;
      res.json({ message: 'Logged in', username: pod.pod_name, isAdmin: false });
    } else {
      res.status(401).json({ error: 'Invalid pod credentials' });
    }
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

app.post('/api/pods/create', async (req, res) => {
  const { podName, password } = req.body;
  if (!podName || !password) return res.status(400).json({ error: 'Name and password required' });
  try {
    await run('INSERT INTO pods (pod_name, password) VALUES (?, ?)', [podName, password]);
    const pod = await get('SELECT * FROM pods WHERE pod_name = ?', [podName]);
    req.session.podId = pod.id;
    req.session.podName = pod.pod_name;
    req.session.isAdmin = false;
    res.json({ message: 'Pod created', username: pod.pod_name, isAdmin: false });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create pod. Name might exist.' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out' });
});

app.get('/api/me', (req, res) => {
  if (req.session.isAdmin) res.json({ loggedIn: true, username: req.session.username, isAdmin: true });
  else if (req.session.podId) res.json({ loggedIn: true, username: req.session.podName, isAdmin: false });
  else res.json({ loggedIn: false });
});

// --- ADMIN API ---
app.get('/api/admin/pods', requireAdmin, async (req, res) => {
  try {
    const pods = await all('SELECT id, pod_name, password, created_at FROM pods');
    res.json(pods);
  } catch (err) { res.status(500).json({ error: 'Cannot fetch pods' }); }
});

app.delete('/api/admin/pods/:name', requireAdmin, async (req, res) => {
  const podName = req.params.name;
  try {
    await run('DELETE FROM pods WHERE pod_name = ?', [podName]);
    const podDir = path.join(STORAGE_DIR, 'pods', podName);
    if (fs.existsSync(podDir)) fs.rmSync(podDir, { recursive: true, force: true });
    res.json({ message: 'Pod deleted' });
  } catch (err) { res.status(500).json({ error: 'Cannot delete pod' }); }
});

// --- STATS ROUTES ---
app.get('/api/stats', requireAuth, async (req, res) => {
  try {
    const [cpu, mem, fsSize, osInfo] = await Promise.all([
      si.currentLoad(), si.mem(), si.fsSize(), si.osInfo()
    ]);
    res.json({
      cpu: cpu.currentLoad.toFixed(1),
      memory: { total: mem.total, used: mem.used, free: mem.free },
      disks: fsSize.map(disk => ({
        fs: disk.fs, type: disk.type, size: disk.size, used: disk.used, use: disk.use, mount: disk.mount
      })),
      os: osInfo.distro
    });
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});

// --- FILE ROUTES ---
app.get('/api/files', requireAuth, (req, res) => {
  const relPath = req.query.path || '';
  const dirPath = getSafePath(req, relPath);
  
  if (!fs.existsSync(dirPath)) return res.status(404).json({ error: 'Directory not found' });
  
  fs.readdir(dirPath, (err, items) => {
    if (err) return res.status(500).json({ error: 'Scan error' });
    const details = items.map(item => {
      try {
        const stats = fs.statSync(path.join(dirPath, item));
        return { name: item, isDirectory: stats.isDirectory(), size: stats.size, createdAt: stats.birthtime };
      } catch (e) { return null; }
    }).filter(Boolean);
    
    details.sort((a, b) => {
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      return b.createdAt - a.createdAt;
    });
    res.json(details);
  });
});

app.post('/api/folders', requireAuth, (req, res) => {
  const folderName = req.body.name;
  if (!folderName) return res.status(400).json({ error: 'Folder name needed' });
  const pPath = getSafePath(req, req.body.path || '');
  const newPath = path.join(pPath, folderName);
  
  if (!newPath.startsWith(getSafeBaseDir(req))) return res.status(403).json({ error: 'Invalid path' });
  if (fs.existsSync(newPath)) return res.status(400).json({ error: 'Exists' });
  
  try { fs.mkdirSync(newPath); res.json({ message: 'Created' }); }
  catch (e) { res.status(500).json({ error: 'Failed' }); }
});

app.post('/api/files/upload', requireAuth, upload.array('files'), (req, res) => {
  if (!req.files) return res.status(400).json({ error: 'No files' });
  res.json({ message: 'Uploaded' });
});

app.get('/api/files/download', requireAuth, (req, res) => {
  const safePath = getSafePath(req, req.query.path || '');
  if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
    const fn = path.basename(safePath);
    res.download(safePath, fn.includes('-') ? fn.substring(fn.indexOf('-')+1) : fn);
  } else res.status(404).json({ error: 'Not found' });
});

app.delete('/api/items', requireAuth, (req, res) => {
  const rel = req.query.path || '';
  const item = getSafePath(req, rel);
  if (item === getSafeBaseDir(req) || !rel) return res.status(403).json({ error: 'Cannot delete root' });
  
  if (fs.existsSync(item)) {
    try { fs.rmSync(item, { recursive: true, force: true }); res.json({ message: 'Deleted' }); }
    catch (e) { res.status(500).json({ error: 'Fail' }); }
  } else res.status(404).json({ error: 'Not found' });
});

// --- SHARING ---
app.post('/api/share', requireAuth, async (req, res) => {
  const fn = req.body.filename;
  if (!fn) return res.status(400).json({ error: 'Need filename' });
  const fPath = path.join(req.body.path || '', fn);
  const sPath = getSafePath(req, fPath);
  
  if (!fs.existsSync(sPath) || !fs.statSync(sPath).isFile()) return res.status(404).json({ error: 'Not found' });
  
  const hash = crypto.randomBytes(16).toString('hex');
  try {
    await run('INSERT INTO shared_links (id, filepath) VALUES (?, ?)', [hash, sPath]);
    res.json({ link: `/s/${hash}` });
  } catch (err) { res.status(500).json({ error: 'Fail' }); }
});

app.get('/s/:hash', async (req, res) => {
  try {
    const link = await get('SELECT * FROM shared_links WHERE id = ?', [req.params.hash]);
    if (!link || !fs.existsSync(link.filepath)) return res.status(404).json({ error: 'Not found' });
    const fn = path.basename(link.filepath);
    const dn = fn.includes('-') ? fn.substring(fn.indexOf('-')+1) : fn;
    
    const ext = path.extname(link.filepath).toLowerCase();
    const prev = ['.png', '.jpg', '.jpeg', '.gif', '.pdf', '.mp4', '.mp3', '.txt'].includes(ext);
    
    if (prev && req.query.download !== '1') res.sendFile(link.filepath);
    else res.download(link.filepath, dn);
  } catch (err) { res.status(500).json({ error: 'Error' }); }
});

const publishNgrokUrl = () => {
  let topic = '';
  const envPath = path.join(__dirname, '.env.txt');
  
  try {
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('ntfy_topic=')) {
          topic = trimmed.replace('ntfy_topic=', '').replace(/"/g, '').trim();
        }
      }
    }
    
    if (!topic) {
      topic = 'nas-' + crypto.randomBytes(4).toString('hex');
      fs.appendFileSync(envPath, `\nntfy_topic="${topic}"\n`);
    }
  } catch (e) {
    topic = 'storage-hub-nas';
  }

  console.log(`[INFO] Your NAS URL will be sent to: https://ntfy.sh/${topic}`);
  console.log(`[INFO] Waiting 10s for ngrok tunnel to establish...`);

  // Wait 10 seconds before starting to poll (ngrok needs time to connect)
  setTimeout(() => {
    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      console.log(`[INFO] Checking ngrok tunnel... attempt ${attempts}/30`);
      if (attempts > 30) { console.log('[WARN] Gave up waiting for ngrok.'); return clearInterval(timer); }
      
      fetch('http://127.0.0.1:4040/api/tunnels')
        .then(res => res.json())
        .then(data => {
          if (data && data.tunnels && data.tunnels.length > 0) {
            const tunnel = data.tunnels.find(t => t.public_url.startsWith('https'));
            if (tunnel) {
              clearInterval(timer);
              const url = tunnel.public_url;
              console.log(`[INFO] Tunnel found: ${url}`);
              console.log(`[INFO] Publishing to ntfy.sh/${topic}...`);
              
              fetch('https://ntfy.sh', {
                method: 'POST',
                body: JSON.stringify({
                  topic: topic,
                  message: url,
                  title: 'NAS server is Online!',
                  tags: ['computer', 'rocket'],
                  click: url
                }),
                headers: { 'Content-Type': 'application/json' }
              })
              .then(res => console.log(`[INFO] ntfy.sh ping sent! Status: ${res.status}`))
              .catch(err => console.error(`[ERROR] ntfy.sh failed:`, err.message));
            }
          }
        })
        .catch(() => {}); // ngrok not ready yet, will retry
    }, 5000);
  }, 10000);
};

app.listen(PORT, '0.0.0.0', () => {
  console.log(`NAS listening on ${PORT}`);
  publishNgrokUrl();
});
