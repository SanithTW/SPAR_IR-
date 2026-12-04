const API_BASE = '/api';
export const SESSION_EXPIRED_EVENT = 'spar:session-expired';

export function getToken() {
  return localStorage.getItem('spar_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('spar_token', token);
  } else {
    localStorage.removeItem('spar_token');
  }
}

export function getStoredUser() {
  const data = localStorage.getItem('spar_user');
  return data ? JSON.parse(data) : null;
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem('spar_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('spar_user');
  }
}

// ---------------------------------------------------------------------------
// Response cache: pages show the last data they loaded straight away and refresh
// it in the background (see loadWithCache). Kept per browser tab in sessionStorage
// so Ctrl+F5 is instant too; cleared on login/logout so users never see each other's data.
// ---------------------------------------------------------------------------
const CACHE_STORAGE_KEY = 'spar_api_cache_v1';
const CACHE_MAX_ENTRIES = 60;
// Live/polled endpoints whose keys change constantly: not worth remembering
const UNCACHED_PREFIXES = ['/auth/', '/messages/branch/', '/messages/unread-count'];

const responseCache = new Map(readStoredCache());
const inflight = new Map();
let saveTimer = null;
let cacheGeneration = 0; // bumped on login/logout so late responses from the old session are dropped

function readStoredCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistCache() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify([...responseCache]));
    } catch {
      // Storage full or blocked: the in-memory cache still works
    }
  }, 300);
}

function remember(endpoint, data) {
  responseCache.delete(endpoint); // re-insert so the newest entries survive trimming
  responseCache.set(endpoint, data);
  while (responseCache.size > CACHE_MAX_ENTRIES) {
    responseCache.delete(responseCache.keys().next().value);
  }
  persistCache();
}

export function clearApiCache() {
  cacheGeneration += 1;
  responseCache.clear();
  inflight.clear();
  clearTimeout(saveTimer);
  try {
    sessionStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Show cached data at once (if every request has some), then the fresh data when it arrives.
 * `requests` are promises from the api helpers below; `apply` receives an array of results.
 * Returns once fresh data has been applied; errors propagate to the caller.
 */
export async function loadWithCache(requests, apply, setLoading) {
  const allCached = requests.every((r) => !r?.fromApi || r.hasCached);
  if (allCached) {
    apply(requests.map((r) => (r?.fromApi ? r.cached : null)));
    setLoading?.(false);
  } else {
    setLoading?.(true);
  }
  apply(await Promise.all(requests));
}

export function apiRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheable = method === 'GET' && !UNCACHED_PREFIXES.some((p) => endpoint.startsWith(p));
  if (!cacheable) return sendRequest(endpoint, options);

  // Share one network call between pages/prefetch asking for the same thing at once
  let shared = inflight.get(endpoint);
  if (!shared) {
    const generation = cacheGeneration;
    shared = sendRequest(endpoint, options).then((data) => {
      if (generation === cacheGeneration) remember(endpoint, data);
      return data;
    });
    inflight.set(endpoint, shared);
    const done = () => inflight.get(endpoint) === shared && inflight.delete(endpoint);
    shared.then(done, done);
  }

  const result = shared.then((data) => data);
  result.fromApi = true;
  result.hasCached = responseCache.has(endpoint);
  result.cached = responseCache.get(endpoint);
  return result;
}

async function sendRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  // Saved login expired or the account is gone: clear it and send the app back to the login screen.
  // (403 is left alone: it means "signed in, but not allowed", e.g. a branch user on an admin page.)
  if (response.status === 401 && token && endpoint !== '/auth/login') {
    setToken(null);
    setStoredUser(null);
    clearApiCache();
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: data.error }));
  }

  if (!response.ok) {
    throw new Error(data.error || `HTTP error ${response.status}`);
  }

  return data;
}

// Authentication API
export const authApi = {
  login: (username, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
  getMe: () => apiRequest('/auth/me'),
  getDemoUsers: () => apiRequest('/auth/demo-users'),
  quickSwitch: (userId) =>
    apiRequest('/auth/quick-switch', {
      method: 'POST',
      body: JSON.stringify({ userId })
    })
};

// Issues API
export const issuesApi = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/issues${qs ? `?${qs}` : ''}`);
  },
  getSummary: (branchId) => {
    const qs = branchId ? `?branch_id=${branchId}` : '';
    return apiRequest(`/issues/summary${qs}`);
  },
  getById: (id) => apiRequest(`/issues/${id}`),
  create: (data) =>
    apiRequest('/issues', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateStatus: (id, status, note) =>
    apiRequest(`/issues/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, note })
    }),
  confirmReceive: (id, data) =>
    apiRequest(`/issues/${id}/receive`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  reportProblem: (id, data) =>
    apiRequest(`/issues/${id}/problem`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
};

// Branches API
export const branchesApi = {
  getAll: () => apiRequest('/branches'),
  getById: (id) => apiRequest(`/branches/${id}`),
  create: (data) =>
    apiRequest('/branches', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  update: (id, data) =>
    apiRequest(`/branches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  addSlot: (branchId, slotData) =>
    apiRequest(`/branches/${branchId}/slots`, {
      method: 'POST',
      body: JSON.stringify(slotData)
    }),
  deleteSlot: (branchId, slotId) =>
    apiRequest(`/branches/${branchId}/slots/${slotId}`, {
      method: 'DELETE'
    })
};

// Types & Sizes API
export const typesAndSizesApi = {
  getItemTypes: () => apiRequest('/item-types'),
  createItemType: (data) =>
    apiRequest('/item-types', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateItemType: (id, data) =>
    apiRequest(`/item-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  getHoardingSizes: () => apiRequest('/hoarding-sizes'),
  createHoardingSize: (data) =>
    apiRequest('/hoarding-sizes', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateHoardingSize: (id, data) =>
    apiRequest(`/hoarding-sizes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    })
};

// Reports API
export const reportsApi = {
  getOutstanding: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/reports/outstanding${qs ? `?${qs}` : ''}`);
  },
  getBranchHistory: () => apiRequest('/reports/branch-history'),
  getCampaignHistory: () => apiRequest('/reports/campaign-history'),
  exportCsvUrl: (type = 'all', month = '', branchId = '') =>
    `/api/reports/export?type=${type}&month=${month}&branch_id=${branchId}`
};

// Notifications API
export const notificationsApi = {
  getAll: () => apiRequest('/notifications'),
  markRead: (id) => apiRequest(`/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => apiRequest('/notifications/read-all', { method: 'POST' })
};

// Users API
export const usersApi = {
  getAll: () => apiRequest('/users'),
  create: (data) =>
    apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  update: (id, data) =>
    apiRequest(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  delete: (id) =>
    apiRequest(`/users/${id}`, {
      method: 'DELETE'
    })
};

// Settings API
export const settingsApi = {
  get: () => apiRequest('/settings'),
  save: (data) =>
    apiRequest('/settings', {
      method: 'POST',
      body: JSON.stringify(data)
    })
};

// Upload API
export const uploadApi = {
  // Uploads go straight from the browser to Supabase Storage via a signed URL,
  // so large files never pass through the API server (Vercel caps bodies at 4.5MB).
  uploadFile: async (file) => {
    const { upload_url, public_url } = await apiRequest('/upload/sign', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, size: file.size, type: file.type })
    });

    const response = await fetch(upload_url, {
      method: 'PUT',
      headers: {
        'content-type': file.type || 'application/octet-stream',
        'x-upsert': 'false'
      },
      body: file
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || data.error || `Upload failed (${response.status})`);
    }

    return { url: public_url, filename: file.name, size: file.size, storage: 'supabase' };
  },

  // Legacy path through the API server; only works for files under ~4MB on Vercel
  uploadFileViaServer: async (file) => {
    const token = getToken();
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: formData
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Upload failed (${response.status})`);
    }
    return data; // { url, filename, size, storage }
  }
};

// Branch <-> marketing team messaging
export const messagesApi = {
  getUnreadCount: () => apiRequest('/messages/unread-count'),
  getConversations: () => apiRequest('/messages/conversations'),
  getThread: (branchId, afterId) =>
    apiRequest(`/messages/branch/${branchId}${afterId ? `?after=${afterId}` : ''}`),
  send: (branchId, data) =>
    apiRequest(`/messages/branch/${branchId}`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
};

// Downloadable file libraries (Private Labels, Leaflets) share one REST shape
function createLibraryApi(key) {
  return {
    key,
    getAll: (params = {}) => {
      const query = new URLSearchParams();
      if (params.category && params.category !== 'All') query.append('category', params.category);
      if (params.search) query.append('search', params.search);
      const qs = query.toString();
      return apiRequest(`/${key}${qs ? `?${qs}` : ''}`);
    },
    getById: (id) => apiRequest(`/${key}/${id}`),
    create: (data) =>
      apiRequest(`/${key}`, {
        method: 'POST',
        body: JSON.stringify(data)
      }),
    update: (id, data) =>
      apiRequest(`/${key}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      }),
    delete: (id) =>
      apiRequest(`/${key}/${id}`, {
        method: 'DELETE'
      })
  };
}

export const privateLabelsApi = createLibraryApi('private-labels');
export const leafletsApi = createLibraryApi('leaflets');


/**
 * Warm the cache for the pages a user is most likely to open, right after login /
 * app start, so even the first visit to each page shows data instantly.
 * Uses exactly the same requests the pages make, so the cache keys match.
 */
export function prefetchCommonData(user) {
  if (!user) return;
  const requests = [
    issuesApi.getAll({ search: '' }), // dashboards
    notificationsApi.getAll(),
    leafletsApi.getAll(),
    privateLabelsApi.getAll()
  ];
  if (user.role === 'branch') {
    if (user.branch_id) requests.push(branchesApi.getById(user.branch_id));
  } else {
    requests.push(
      issuesApi.getSummary(),
      issuesApi.getAll(), // calendar
      branchesApi.getAll(),
      typesAndSizesApi.getItemTypes(),
      typesAndSizesApi.getHoardingSizes(),
      messagesApi.getConversations()
    );
    if (user.role === 'admin') {
      requests.push(usersApi.getAll(), settingsApi.get());
    }
  }
  requests.forEach((p) => p.catch(() => {}));
}
