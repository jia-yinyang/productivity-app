export const API_BASE_URL =
  typeof window !== 'undefined' && window.location.port === '3001'
    ? '/api'
    : 'http://127.0.0.1:3001/api';

// Fast fetch wrapper that rejects quickly when server is offline
async function fastFetch(url, options = {}, timeoutMs = 800) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    clearTimeout(id);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
    return await response.json();
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

export const api = {
  async getStatus() {
    try {
      const status = await fastFetch(`${API_BASE_URL}/server/status`);
      return { online: true, ...status };
    } catch {
      return { online: false };
    }
  },

  async shutdownServer() {
    try {
      if (window.flowstateEnv?.isElectron) {
        return await window.flowstateEnv.serverControl.stop();
      }
      await fastFetch(`${API_BASE_URL}/server/shutdown`, { method: 'POST' });
      return { success: true };
    } catch {
      return { success: false };
    }
  },

  async restartServer() {
    if (window.flowstateEnv?.isElectron) {
      return await window.flowstateEnv.serverControl.restart();
    }
    return { success: false, reason: 'Restarts are only supported in Desktop mode.' };
  },

  async startServer() {
    if (window.flowstateEnv?.isElectron) {
      return await window.flowstateEnv.serverControl.start();
    }
    return { success: false, reason: 'Server starting is only supported in Desktop mode.' };
  },

  // Tasks API
  async getTasks() {
    return await fastFetch(`${API_BASE_URL}/tasks`);
  },

  async createTask(task) {
    return await fastFetch(`${API_BASE_URL}/tasks`, {
      method: 'POST',
      body: JSON.stringify(task),
    });
  },

  async updateTask(id, fields) {
    return await fastFetch(`${API_BASE_URL}/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(fields),
    });
  },

  async deleteTask(id) {
    return await fastFetch(`${API_BASE_URL}/tasks/${id}`, { method: 'DELETE' });
  },

  // Subtasks API
  async getSubtasks() {
    return await fastFetch(`${API_BASE_URL}/subtasks`);
  },

  async createSubtask(subtask) {
    return await fastFetch(`${API_BASE_URL}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(subtask),
    });
  },

  async updateSubtask(id, fields) {
    return await fastFetch(`${API_BASE_URL}/subtasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(fields),
    });
  },

  async deleteSubtask(id) {
    return await fastFetch(`${API_BASE_URL}/subtasks/${id}`, { method: 'DELETE' });
  },

  async deleteSubtasksForTask(taskId) {
    return await fastFetch(`${API_BASE_URL}/subtasks/task/${taskId}`, { method: 'DELETE' });
  },

  // Captures API
  async getCaptures() {
    return await fastFetch(`${API_BASE_URL}/captures`);
  },

  async createCapture(capture) {
    return await fastFetch(`${API_BASE_URL}/captures`, {
      method: 'POST',
      body: JSON.stringify(capture),
    });
  },

  async deleteCapture(id) {
    return await fastFetch(`${API_BASE_URL}/captures/${id}`, { method: 'DELETE' });
  },

  // Pomodoro Sessions API
  async getSessions() {
    return await fastFetch(`${API_BASE_URL}/sessions`);
  },

  async createSession(session) {
    return await fastFetch(`${API_BASE_URL}/sessions`, {
      method: 'POST',
      body: JSON.stringify(session),
    });
  },
};
