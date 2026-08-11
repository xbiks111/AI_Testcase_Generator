'use strict';

const API = {
  async request(method, url, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const json = await res.json().catch(() => ({ ok: false, message: 'Invalid server response' }));
    if (!res.ok || !json.ok) {
      throw new Error(json.message || `Request failed (${res.status})`);
    }
    return json.data;
  },

  stats: () => API.request('GET', '/api/stats'),
  reports: () => API.request('GET', '/api/reports'),
  health: () => API.request('GET', '/api/health'),

  createRequirement: (payload) => API.request('POST', '/api/requirements', payload),
  listRequirements: () => API.request('GET', '/api/requirements'),
  getRequirement: (id) => API.request('GET', `/api/requirements/${id}`),
  deleteRequirement: (id) => API.request('DELETE', `/api/requirements/${id}`),

  listTestCases: (requirementId) => API.request('GET', `/api/testcases${requirementId ? `?requirementId=${requirementId}` : ''}`),
  updateTestCase: (id, payload) => API.request('PATCH', `/api/testcases/${id}`, payload),

  listDefects: () => API.request('GET', '/api/defects'),
  createDefect: (payload) => API.request('POST', '/api/defects', payload),
  updateDefect: (id, payload) => API.request('PATCH', `/api/defects/${id}`, payload),
  deleteDefect: (id) => API.request('DELETE', `/api/defects/${id}`)
};
