document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const loginContainer = document.getElementById('login-container');
  const appContainer = document.getElementById('app-container');
  const currentUserSpan = document.getElementById('current-user');
  const userIcon = document.getElementById('user-icon');
  const logoutBtn = document.getElementById('logout-btn');
  const loginError = document.getElementById('login-error');

  // Login Tabs
  const tabPodLogin = document.getElementById('tab-pod-login');
  const tabPodCreate = document.getElementById('tab-pod-create');
  const tabAdmin = document.getElementById('tab-admin');
  
  const formPodLogin = document.getElementById('pod-login-form');
  const formPodCreate = document.getElementById('pod-create-form');
  const formAdmin = document.getElementById('admin-login-form');

  // File Manager Elements
  const newFolderBtn = document.getElementById('new-folder-btn');
  const refreshFilesBtn = document.getElementById('refresh-files-btn');
  const fileInput = document.getElementById('file-input');
  const filesGrid = document.getElementById('files-grid');
  const emptyFilesState = document.getElementById('empty-files-state');
  const uploadContainer = document.getElementById('upload-progress-container');
  const uploadFilename = document.getElementById('upload-filename');
  const uploadPercentage = document.getElementById('upload-percentage');
  const uploadProgressBar = document.getElementById('upload-progress-bar');
  const breadcrumbContainer = document.getElementById('breadcrumb-container');
  
  // Stats Elements
  const storageUsed = document.getElementById('storage-used');
  const storageTotal = document.getElementById('storage-total');
  const storageBar = document.getElementById('storage-bar');
  const storagePercent = document.getElementById('storage-percent');
  const cpuLoad = document.getElementById('cpu-load');
  const cpuBar = document.getElementById('cpu-bar');
  const ramUsed = document.getElementById('ram-used');
  const ramTotal = document.getElementById('ram-total');
  const ramBar = document.getElementById('ram-bar');
  const ramPercent = document.getElementById('ram-percent');
  const disksTableBody = document.getElementById('disks-table-body');
  
  let statsInterval;
  let currentPath = '';

  // Initial Auth Check
  checkAuth();

  async function checkAuth() {
    try {
      const res = await fetch('/api/me');
      const data = await res.json();
      if (data.loggedIn) showApp(data.username, data.isAdmin);
      else showLogin();
    } catch (e) { showLogin(); }
  }

  function showApp(username, isAdmin) {
    loginContainer.classList.add('hidden');
    appContainer.classList.remove('hidden');
    appContainer.classList.add('flex');
    currentUserSpan.textContent = username;
    
    // UI changes depending on if admin or pod user
    const adminBtn = document.getElementById('admin-panel-btn');
    const statsCards = document.getElementById('stats-cards');
    const disksSection = document.getElementById('disks-section');
    
    if (isAdmin) {
      userIcon.className = 'fa-solid fa-user-shield text-red-600';
      if (adminBtn) adminBtn.classList.remove('hidden');
      if (statsCards) statsCards.classList.remove('hidden');
      if (disksSection) disksSection.classList.remove('hidden');
      fetchStats();
      if (statsInterval) clearInterval(statsInterval);
      statsInterval = setInterval(fetchStats, 5000);
    } else {
      userIcon.className = 'fa-solid fa-cube text-brand-600';
      if (adminBtn) adminBtn.classList.add('hidden');
      if (statsCards) statsCards.classList.add('hidden');
      if (disksSection) disksSection.classList.add('hidden');
      if (statsInterval) clearInterval(statsInterval);
    }

    currentPath = '';
    fetchFiles();
  }

  function showLogin() {
    loginContainer.classList.remove('hidden');
    appContainer.classList.add('hidden');
    appContainer.classList.remove('flex');
    if (statsInterval) clearInterval(statsInterval);
    switchTab('pod-login');
  }

  // --- LOGIN LOGIC ---
  function switchTab(tabId) {
    [formPodLogin, formPodCreate, formAdmin].forEach(f => f.classList.add('hidden'));
    [tabPodLogin, tabPodCreate, tabAdmin].forEach(t => t.className = 'flex-1 py-2 text-gray-500 hover:text-gray-700 font-medium transition-colors');
    loginError.classList.add('hidden');

    if (tabId === 'pod-login') {
      formPodLogin.classList.remove('hidden');
      tabPodLogin.className = 'flex-1 py-2 text-brand-600 border-b-2 border-brand-600 font-semibold transition-colors';
    } else if (tabId === 'pod-create') {
      formPodCreate.classList.remove('hidden');
      tabPodCreate.className = 'flex-1 py-2 text-brand-600 border-b-2 border-brand-600 font-semibold transition-colors';
    } else if (tabId === 'admin') {
      formAdmin.classList.remove('hidden');
      tabAdmin.className = 'flex-1 py-2 text-brand-600 border-b-2 border-brand-600 font-semibold transition-colors';
    }
  }

  tabPodLogin.addEventListener('click', () => switchTab('pod-login'));
  tabPodCreate.addEventListener('click', () => switchTab('pod-create'));
  tabAdmin.addEventListener('click', () => switchTab('admin'));

  const handleAuthSubmit = async (e, endpoint, body) => {
    e.preventDefault();
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok) {
        showApp(data.username, data.isAdmin);
        e.target.reset(); // clear form
      } else {
        loginError.textContent = data.error || 'Authentication failed';
        loginError.classList.remove('hidden');
      }
    } catch (err) {
      loginError.textContent = 'Server connection error';
      loginError.classList.remove('hidden');
    }
  };

  formPodLogin.addEventListener('submit', (e) => handleAuthSubmit(e, '/api/pods/login', {
    podName: document.getElementById('pod-login-name').value,
    password: document.getElementById('pod-login-pass').value
  }));

  formPodCreate.addEventListener('submit', (e) => handleAuthSubmit(e, '/api/pods/create', {
    podName: document.getElementById('pod-create-name').value,
    password: document.getElementById('pod-create-pass').value
  }));

  formAdmin.addEventListener('submit', (e) => handleAuthSubmit(e, '/api/admin/login', {
    username: document.getElementById('admin-username').value,
    password: document.getElementById('admin-password').value
  }));

  logoutBtn.addEventListener('click', async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
      showLogin();
    } catch (e) { console.error('Logout error', e); }
  });

  // --- STATS LOGIC ---
  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  async function fetchStats() {
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) return;
      const stats = await res.json();

      // CPU
      cpuLoad.textContent = `${stats.cpu}%`;
      cpuBar.style.width = `${stats.cpu}%`;
      cpuBar.className = `h-2.5 rounded-full transition-all duration-500 ${stats.cpu > 85 ? 'bg-red-500' : stats.cpu > 60 ? 'bg-yellow-500' : 'bg-purple-500'}`;

      // Memory
      const memUsedPercent = (stats.memory.used / stats.memory.total) * 100;
      ramUsed.textContent = formatBytes(stats.memory.used);
      ramTotal.textContent = `/ ${formatBytes(stats.memory.total)}`;
      ramBar.style.width = `${memUsedPercent}%`;
      ramPercent.textContent = `${memUsedPercent.toFixed(1)}% Used`;

      // Storage (aggregate of all disks)
      const totalDiskSpace = stats.disks.reduce((acc, disk) => acc + disk.size, 0);
      const totalDiskUsed = stats.disks.reduce((acc, disk) => acc + disk.used, 0);
      const diskUsedPercent = (totalDiskUsed / totalDiskSpace) * 100;
      
      storageUsed.textContent = formatBytes(totalDiskUsed);
      storageTotal.textContent = `/ ${formatBytes(totalDiskSpace)}`;
      storageBar.style.width = `${diskUsedPercent}%`;
      storagePercent.textContent = `${diskUsedPercent.toFixed(1)}% Used`;

      // Disks Table
      disksTableBody.innerHTML = stats.disks.map(disk => `
        <tr class="hover:bg-gray-50/50 transition-colors">
          <td class="px-6 py-4 font-medium text-gray-800">${disk.mount}</td>
          <td class="px-6 py-4 text-gray-500">${disk.type}</td>
          <td class="px-6 py-4 text-right">${formatBytes(disk.size)}</td>
          <td class="px-6 py-4">
            <div class="flex items-center gap-2">
              <div class="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                <div class="bg-blue-500 h-1.5 rounded-full" style="width: ${disk.use}%"></div>
              </div>
              <span class="text-xs text-gray-500 w-8 text-right">${disk.use.toFixed(0)}%</span>
            </div>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      console.error('Failed to fetch stats', err);
    }
  }

  // --- FILE MANAGER LOGIC ---
  function getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const icons = {
      'pdf': 'fa-file-pdf text-red-500',
      'doc': 'fa-file-word text-blue-600', 'docx': 'fa-file-word text-blue-600',
      'xls': 'fa-file-excel text-green-600', 'xlsx': 'fa-file-excel text-green-600',
      'zip': 'fa-file-zipper text-gray-600', 'rar': 'fa-file-zipper text-gray-600',
      'jpg': 'fa-file-image text-purple-500', 'png': 'fa-file-image text-purple-500', 'gif': 'fa-file-image text-purple-500',
      'mp4': 'fa-file-video text-pink-500', 'mp3': 'fa-file-audio text-yellow-500',
      'txt': 'fa-file-lines text-gray-500'
    };
    return icons[ext] || 'fa-file text-brand-400';
  }

  function renderBreadcrumbs() {
    breadcrumbContainer.innerHTML = '';
    const parts = currentPath.split('/').filter(p => p);
    
    // Root link
    let html = `<span onclick="navigateTo('')" class="cursor-pointer hover:text-brand-600 transition-colors"><i class="fa-solid fa-house"></i> Home</span>`;
    
    let pathAcc = '';
    parts.forEach(part => {
      pathAcc += (pathAcc ? '/' : '') + part;
      html += `<span class="mx-2 text-gray-400">/</span><span onclick="navigateTo('${pathAcc}')" class="cursor-pointer hover:text-brand-600 transition-colors font-medium">${part}</span>`;
    });
    
    breadcrumbContainer.innerHTML = html;
  }

  window.navigateTo = (path) => {
    currentPath = path;
    fetchFiles();
  };

  async function fetchFiles() {
    filesGrid.innerHTML = '<div class="col-span-full h-32 flex items-center justify-center text-gray-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i> Loading files...</div>';
    emptyFilesState.classList.add('hidden');
    renderBreadcrumbs();

    try {
      const endpoint = currentPath ? `/api/files?path=${encodeURIComponent(currentPath)}` : '/api/files';
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('Failed to fetch files');
      const files = await res.json();

      if (files.length === 0) {
        filesGrid.innerHTML = '';
        emptyFilesState.classList.remove('hidden');
        emptyFilesState.classList.add('flex');
        return;
      }

      emptyFilesState.classList.add('hidden');
      emptyFilesState.classList.remove('flex');
      renderFiles(files);
    } catch (err) {
      filesGrid.innerHTML = '<div class="col-span-full text-center text-red-500 p-4">Error loading files.</div>';
    }
  }

  function renderFiles(files) {
    filesGrid.innerHTML = files.map(file => {
      const date = new Date(file.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
      
      if (file.isDirectory) {
        return `
          <div ondblclick="navigateTo('${currentPath ? currentPath + '/' + file.name : file.name}')" class="bg-white p-4 items-center gap-3 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all group flex cursor-pointer select-none">
            <div class="h-10 w-10 min-w-[40px] rounded-lg bg-blue-50 flex items-center justify-center">
              <i class="fa-solid fa-folder text-blue-500 text-xl"></i>
            </div>
            <div class="flex-1 min-w-0">
              <h4 class="font-medium text-gray-800 truncate" title="${file.name}">${file.name}</h4>
              <p class="text-xs text-gray-400">${date}</p>
            </div>
            <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onclick="event.stopPropagation(); deleteItem('${file.name}')" class="p-1.5 text-gray-400 hover:text-red-500 rounded tooltip" title="Delete Folder">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </div>
        `;
      }
      
      return `
        <div class="bg-white p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between" title="${file.name}">
          <div class="flex items-start gap-3 mb-3">
            <div class="h-10 w-10 min-w-[40px] rounded-lg bg-gray-50 flex items-center justify-center">
              <i class="fa-solid ${getFileIcon(file.name)} text-xl"></i>
            </div>
            <div class="flex-1 min-w-0">
              <h4 class="font-medium text-gray-800 truncate">${file.name}</h4>
              <p class="text-xs text-gray-400">${formatBytes(file.size)}</p>
            </div>
          </div>
          <div class="flex items-center justify-between border-t border-gray-50 pt-3 mt-auto">
            <span class="text-xs text-gray-400">${date}</span>
            <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onclick="shareFile('${file.name}')" class="p-1.5 text-gray-400 hover:text-brand-500 rounded tooltip" title="Share Link">
                <i class="fa-solid fa-link"></i>
              </button>
              <button onclick="downloadFile('${file.name}')" class="p-1.5 text-gray-400 hover:text-blue-500 rounded tooltip" title="Download">
                <i class="fa-solid fa-download"></i>
              </button>
              <button onclick="deleteItem('${file.name}')" class="p-1.5 text-gray-400 hover:text-red-500 rounded tooltip" title="Delete">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // --- ACTIONS ---
  newFolderBtn.addEventListener('click', async () => {
    const name = prompt('Enter new folder name:');
    if (!name) return;
    
    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, path: currentPath })
      });
      if (res.ok) fetchFiles();
      else alert('Failed to create folder');
    } catch (e) { alert('Error creating folder'); }
  });

  refreshFilesBtn.addEventListener('click', fetchFiles);

  function uploadFiles(files) {
    if (!files || files.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) formData.append('files', files[i]);

    uploadContainer.classList.remove('hidden');
    uploadFilename.textContent = files.length === 1 ? files[0].name : `${files.length} files uploading...`;
    uploadPercentage.textContent = '0%';
    uploadProgressBar.style.width = '0%';

    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/files/upload', true);
      xhr.setRequestHeader('x-folder-path', currentPath);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percentComplete = Math.round((e.loaded / e.total) * 100);
          uploadPercentage.textContent = `${percentComplete}%`;
          uploadProgressBar.style.width = `${percentComplete}%`;
        }
      };

      xhr.onload = function() {
        if (this.status === 200) {
          uploadPercentage.textContent = '100%';
          setTimeout(() => {
            uploadContainer.classList.add('hidden');
            fetchFiles();
            if (fileInput) fileInput.value = '';
          }, 1000);
        } else {
          alert('Upload failed.');
          uploadContainer.classList.add('hidden');
        }
      };
      xhr.send(formData);
    } catch (err) {
      console.error(err);
      uploadContainer.classList.add('hidden');
    }
  }

  fileInput.addEventListener('change', (e) => uploadFiles(e.target.files));

  // Drag and Drop Logic
  const fileManagerSection = document.getElementById('file-manager-section');
  const dropOverlay = document.getElementById('drop-overlay');
  const dropPathLabel = document.getElementById('drop-path-label');
  
  if (fileManagerSection && dropOverlay) {
    let dragCounter = 0;
    
    fileManagerSection.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dropPathLabel.textContent = currentPath ? `/${currentPath}` : '/ (Root)';
      dropOverlay.classList.remove('hidden');
      dropOverlay.classList.add('flex');
    });

    fileManagerSection.addEventListener('dragover', (e) => e.preventDefault());

    fileManagerSection.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter === 0) {
        dropOverlay.classList.add('hidden');
        dropOverlay.classList.remove('flex');
      }
    });

    fileManagerSection.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dropOverlay.classList.add('hidden');
      dropOverlay.classList.remove('flex');
      
      const files = e.dataTransfer.files;
      if (files && files.length > 0) uploadFiles(files);
    });
  }

  window.shareFile = async (filename) => {
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, path: currentPath })
      });
      
      if (res.ok) {
        const data = await res.json();
        const shareUrl = window.location.origin + data.link;
        navigator.clipboard.writeText(shareUrl).then(() => {
          alert('Share link copied to clipboard:\n' + shareUrl);
        });
      } else alert('Failed to create share link.');
    } catch (err) { alert('Error creating share link.'); }
  };

  window.downloadFile = (filename) => {
    const p = encodeURIComponent(currentPath ? `${currentPath}/${filename}` : filename);
    window.location.href = `/api/files/download?path=${p}`;
  };

  window.deleteItem = async (filename) => {
    if (confirm(`Are you sure you want to delete ${filename}?`)) {
      try {
        const p = encodeURIComponent(currentPath ? `${currentPath}/${filename}` : filename);
        const res = await fetch(`/api/items?path=${p}`, { method: 'DELETE' });
        if (res.ok) fetchFiles();
        else alert('Failed to delete item.');
      } catch (err) { alert('Error deleting item.'); }
    }
  };

  // --- ADMIN LOGIC ---
  const adminBtn = document.getElementById('admin-panel-btn');
  const adminModal = document.getElementById('admin-modal');
  const closeAdminBtn = document.getElementById('close-admin-btn');
  const usersTableBody = document.getElementById('users-table-body');
  const adminPodCount = document.getElementById('admin-pod-count');
  
  if (adminBtn && adminModal) {
    adminBtn.addEventListener('click', async () => {
      adminModal.classList.remove('hidden');
      fetchPods();
    });
    
    closeAdminBtn.addEventListener('click', () => adminModal.classList.add('hidden'));
    
    async function fetchPods() {
      try {
        const res = await fetch('/api/admin/pods');
        if (!res.ok) throw new Error('Failed to fetch pods');
        const pods = await res.json();
        
        adminPodCount.textContent = pods.length;
        
        usersTableBody.innerHTML = pods.map(pod => `
          <tr class="hover:bg-gray-50/50 transition-colors">
            <td class="px-6 py-4 font-bold text-gray-800"><i class="fa-solid fa-cube text-brand-500 mr-2"></i> ${pod.pod_name}</td>
            <td class="px-6 py-4 font-mono text-gray-500 bg-gray-50 rounded">${pod.password}</td>
            <td class="px-6 py-4 text-gray-500">${new Date(pod.created_at).toLocaleDateString()}</td>
            <td class="px-6 py-4 text-right">
              <button onclick="deletePod('${pod.pod_name}')" class="text-red-500 hover:text-white hover:bg-red-500 border border-red-500 px-3 py-1 rounded transition-colors text-xs font-bold shadow-sm">
                <i class="fa-solid fa-trash-can mr-1"></i> Erase Pod & Data
              </button>
            </td>
          </tr>
        `).join('');
      } catch (err) {
        usersTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-red-500">Error loading pods</td></tr>`;
      }
    }
    
    window.deletePod = async (podName) => {
      const safetyCheck = prompt(`Type the exact pod name '${podName}' below to confirm irreversible deletion of all related storage items:`);
      if (safetyCheck !== podName) { alert('Deletion cancelled.'); return; }
      
      try {
        const res = await fetch(`/api/admin/pods/${podName}`, { method: 'DELETE' });
        if (res.ok) fetchPods();
        else alert('Failed to delete pod');
      } catch (e) { alert('Error deleting pod'); }
    };
  }
});
