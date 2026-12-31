export type PartItem = {
  id: string;
  code: string;
  label: string;
  instrument: string;
  assigned_user_id: string | null;
  guide_enabled: boolean;
  sort_order: number;
};

export type MemberItem = {
  user_id: string;
  role: "owner" | "editor" | "performer" | "listener";
  status: string;
  joined_at: string;
  last_seen_at: string | null;
  display_name: string;
  avatar_data: string | null;
  is_minor: boolean;
  online: boolean;
  /** Mình đã chặn người này. */
  blocked?: boolean;
};

export type TakeItem = {
  id: string;
  part_id: string;
  user_id: string;
  recording_id: string | null;
  mime: string;
  duration_ms: number;
  size_bytes: number;
  tempo_bpm: number | null;
  latency_ms: number;
  peaks: number[];
  is_selected: boolean;
  note: string;
  created_at: string;
};

export type ClipItem = {
  id: string;
  part_id: string;
  take_id: string;
  start_ms: number;
  in_ms: number;
  out_ms: number;
  gain_db: number;
  fade_in_ms: number;
  fade_out_ms: number;
  muted: boolean;
  sort_order: number;
};

export type CommentItem = {
  id: string;
  part_id: string | null;
  at_ms: number;
  author_id: string;
  author_name: string;
  body: string;
  resolved: boolean;
  created_at: string;
};

export type ExportItem = {
  id: string;
  format: string;
  label: string;
  mime: string;
  size_bytes: number;
  duration_ms: number;
  created_by: string;
  created_at: string;
};

export type PartMixSettings = {
  gain: number; // 0..1.5
  pan: number; // -1..1
  muted: boolean;
  solo: boolean;
  hpfHz: number; // 40..200
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  compPreset: "off" | "gentle" | "firm";
  reverbSend: number; // 0..1
  gateThresholdDb?: number; // <= -65 means off, -60..-20 active
};

export type ProjectMix = {
  parts: Record<string, PartMixSettings>;
  masterRoom: "practice" | "hall" | "cathedral";
  masterReverb: number;
  masterGain: number;
  normalizeLufs: boolean;
  markers: { id: string; label: string; atMs: number }[];
};

export const DEFAULT_PART_MIX: PartMixSettings = {
  gain: 0.9,
  pan: 0,
  muted: false,
  solo: false,
  hpfHz: 80,
  eqLowDb: 0,
  eqMidDb: 0,
  eqHighDb: 0,
  compPreset: "gentle",
  reverbSend: 0.2,
  gateThresholdDb: -70,
};

export const DEFAULT_PROJECT_MIX: ProjectMix = {
  parts: {},
  masterRoom: "hall",
  masterReverb: 0.22,
  masterGain: 1,
  normalizeLufs: true,
  markers: [],
};

export type StudioPayload = {
  project: {
    id: string;
    song_id: string;
    title: string;
    description: string;
    owner_id: string;
    invite_code: string | null;
    tempo_bpm: number;
    key_shift: number;
    time_sig: string;
    sample_rate: number;
    mix: Partial<ProjectMix>;
    mix_version: number;
    status: "open" | "locked" | "archived";
    visibility: "private" | "members" | "link";
    allow_minors: boolean;
    class_id: string | null;
    myRole: "owner" | "editor" | "performer" | "listener";
    myUserId?: string;
    isOwner: boolean;
  };
  parts: PartItem[];
  members: MemberItem[];
  takes: TakeItem[];
  clips: ClipItem[];
  comments: CommentItem[];
  exports: ExportItem[];
  limits: { takeMaxBytes: number; takeMaxMs: number; projectMaxBytes: number; userMaxBytes: number };
  projectUsedBytes: number;
};

export const EQ_PRESETS: Record<string, { labelVi: string; labelEn: string; hpfHz: number; low: number; mid: number; high: number }> = {
  flat: { labelVi: "Mặc định", labelEn: "Flat", hpfHz: 60, low: 0, mid: 0, high: 0 },
  warmViolin: { labelVi: "Violin ấm", labelEn: "Warm Violin", hpfHz: 110, low: 2, mid: -1.5, high: -1 },
  tameBow: { labelVi: "Giảm rít vĩ", labelEn: "Tame harshness", hpfHz: 100, low: 0, mid: -3, high: -2.5 },
  clearCello: { labelVi: "Cello rõ", labelEn: "Clear Cello", hpfHz: 45, low: 1.5, mid: 2, high: 0.5 },
};
