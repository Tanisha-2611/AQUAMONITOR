/**
 * AquaMonitor API Client (Supabase & DBMS Enabled)
 */

const API = {
  baseUrl: '/api',

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = localStorage.getItem('aquamonitor_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const res = await fetch(url, {
        ...options,
        headers
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `HTTP error ${res.status}`);
      }
      return data;
    } catch (err) {
      console.error(`API Error on [${options.method || 'GET'} ${endpoint}]:`, err);
      throw err;
    }
  },

  // Auth Endpoints
  auth: {
    login: (username, password) => API.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
    demoLogin: (role = 'admin') => API.request('/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role })
    }),
    getMe: () => API.request('/auth/me')
  },

  // Water Samples Endpoints
  samples: {
    getAll: (params = {}) => {
      const query = new URLSearchParams();
      Object.keys(params).forEach(k => {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          query.append(k, params[k]);
        }
      });
      return API.request(`/samples?${query.toString()}`);
    },
    getById: (id) => API.request(`/samples/${id}`),
    create: (data) => API.request('/samples', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
    update: (id, data) => API.request(`/samples/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
    delete: (id) => API.request(`/samples/${id}`, {
      method: 'DELETE'
    }),
    getNextId: () => API.request('/samples/next-id'),
    getLocations: () => API.request('/samples/locations')
  },

  // Analytics Endpoints
  analytics: {
    getOverview: () => API.request('/analytics/overview'),
    getTrends: (params = {}) => {
      const query = new URLSearchParams(params);
      return API.request(`/analytics/trends?${query.toString()}`);
    },
    getLocations: () => API.request('/analytics/locations')
  },

  // Alerts Endpoints
  alerts: {
    getAll: (params = {}) => {
      const query = new URLSearchParams(params);
      return API.request(`/alerts?${query.toString()}`);
    },
    resolve: (id, resolvedBy) => API.request(`/alerts/${id}/resolve`, {
      method: 'PUT',
      body: JSON.stringify({ resolved_by: resolvedBy })
    })
  },

  // Settings & Supabase Cloud Endpoints
  settings: {
    getSettings: () => API.request('/settings'),
    updateThresholds: (thresholds) => API.request('/settings/thresholds', {
      method: 'PUT',
      body: JSON.stringify({ thresholds })
    }),
    resetDatabase: () => API.request('/settings/reset', {
      method: 'POST'
    }),
    getSystemInfo: () => API.request('/settings/system-info'),
    
    // Supabase Cloud Management
    getSupabaseStatus: () => API.request('/settings/supabase/status'),
    saveSupabaseConfig: (url, key) => API.request('/settings/supabase/config', {
      method: 'POST',
      body: JSON.stringify({ url, key })
    }),
    syncToSupabase: () => API.request('/settings/supabase/sync', {
      method: 'POST'
    }),
    getSupabaseSchema: () => API.request('/settings/supabase/schema')
  }
};

window.API = API;
