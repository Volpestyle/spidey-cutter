import { create } from "zustand";
import type { Session, IngestedEvent, HighlightCandidate, JobProgress } from "@ghs/shared";

const API = "http://127.0.0.1:27123";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json();
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

interface SessionStore {
  // Session list
  sessions: Session[];
  loadingSessions: boolean;
  fetchSessions: () => Promise<void>;

  // Selected session
  selected: Session | null;
  selectSession: (s: Session) => void;

  // Events & highlights for selected session
  events: IngestedEvent[];
  highlights: HighlightCandidate[];
  fetchEventsAndHighlights: (sessionId: string) => Promise<void>;

  // Highlight selection (for export)
  selectedHighlightIds: Set<string>;
  toggleHighlightSelected: (id: string) => void;
  selectAllHighlights: () => void;
  clearHighlightSelection: () => void;

  // Job progress (proxy gen, archive, export)
  jobProgress: JobProgress | null;
  setJobProgress: (p: JobProgress | null) => void;

  // Export state
  exportError: string | null;
  setExportError: (msg: string | null) => void;

  // Session actions
  generateProxy: (sessionId: string) => Promise<void>;
  createArchive: (sessionId: string) => Promise<void>;
  setRawPath: (sessionId: string, rawPath: string) => Promise<void>;

  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  sessions: [],
  loadingSessions: false,

  async fetchSessions() {
    set({ loadingSessions: true });
    try {
      const json = await apiFetch<{ sessions: Session[] }>("/sessions");
      const sessions = json.sessions ?? [];
      const { selected } = get();
      const refreshedSelected = selected
        ? (sessions.find((s) => s.id === selected.id) ?? selected)
        : null;
      set({ sessions, loadingSessions: false, selected: refreshedSelected });
    } catch {
      set({ loadingSessions: false });
    }
  },

  selected: null,

  selectSession(s) {
    set({
      selected: s,
      events: [],
      highlights: [],
      selectedHighlightIds: new Set(),
      jobProgress: null,
      exportError: null,
    });
    get().fetchEventsAndHighlights(s.id);
  },

  events: [],
  highlights: [],

  async fetchEventsAndHighlights(sessionId) {
    try {
      const [evRes, hlRes] = await Promise.all([
        apiFetch<{ events: IngestedEvent[] }>(`/sessions/${sessionId}/events`),
        apiFetch<{ highlights: HighlightCandidate[] }>(`/sessions/${sessionId}/highlights`),
      ]);
      set({
        events: evRes.events ?? [],
        highlights: hlRes.highlights ?? [],
      });
    } catch {
      // ignore — daemon may not have data yet
    }
  },

  selectedHighlightIds: new Set(),

  toggleHighlightSelected(id) {
    const next = new Set(get().selectedHighlightIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set({ selectedHighlightIds: next });
  },

  selectAllHighlights() {
    set({ selectedHighlightIds: new Set(get().highlights.map((h) => h.id)) });
  },

  clearHighlightSelection() {
    set({ selectedHighlightIds: new Set() });
  },

  jobProgress: null,
  setJobProgress(p) {
    set({ jobProgress: p });
  },

  exportError: null,
  setExportError(msg) {
    set({ exportError: msg });
  },

  async generateProxy(sessionId) {
    await apiPost(`/sessions/${sessionId}/proxy`, {});
    await get().fetchSessions();
  },

  async createArchive(sessionId) {
    await apiPost(`/archive`, { sessionId });
    await get().fetchSessions();
  },

  async setRawPath(sessionId, rawPath) {
    await apiPost(`/sessions/${sessionId}/set-raw`, { rawPath });
    await get().fetchSessions();
  },

  sidebarOpen: true,
  toggleSidebar() {
    set({ sidebarOpen: !get().sidebarOpen });
  },
}));
