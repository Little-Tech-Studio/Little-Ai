
export enum AppView {
  CHAT = 'chat',
  GMAIL = 'gmail',
  VISION = 'vision',
  LIVE = 'live',
  SEARCH = 'search',
  VIDEO = 'video',
  IMAGE = 'image',
  DRAWING = 'drawing',
  MINDMAP = 'mindmap',
  FLOWCHART = 'flowchart',
  FILE_ANALYSIS = 'file_analysis',
  HISTORY = 'history',
  COMPANY_INSIGHTS = 'company_insights',
  WELLNESS = 'wellness',
  SETTINGS = 'settings',
  CODE = 'code',
  VAULT_EXPLORER = 'vault_explorer',
  VIDEO_TO_LYRICS = 'video_to_lyrics',
  APP_BUILDER = 'app_builder',
  APP_ANALYST = 'app_analyst',
  API_ARCHITECT = 'api_architect',
  CURSOR_IDE = 'cursor_ide',
  TERMINAL = 'terminal',
  AGENTIC_DASHBOARD = 'agentic_dashboard',
  SOCIAL_LINK = 'social_link',
  CALENDAR_SYNC = 'calendar_sync',
  INTEGRATIONS = 'integrations',
  AFFIRMATIONS = 'affirmations',
  ORCHESTRATOR = 'orchestrator'
}

export type OrchestratorActionType =
  | 'draft_email'
  | 'create_flowchart'
  | 'schedule_calendar'
  | 'schedule_social'
  | 'launch_agent'
  | 'generate_code'
  | 'save_memory';

export type OrchestratorStepStatus = 'queued' | 'running' | 'completed' | 'failed' | 'paused';

export interface OrchestratorStep {
  id: string;
  order: number;
  title: string;
  actionType: OrchestratorActionType;
  targetView: AppView;
  description: string;
  payload: Record<string, any>;
  status: OrchestratorStepStatus;
  outputSummary?: string;
  outputData?: any;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface OrchestratorWorkflow {
  id: string;
  goal: string;
  summary: string;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  steps: OrchestratorStep[];
}

export interface SelfDiagnosisPatch {
  id: string;
  targetModule: string;
  filePath: string;
  severity: 'critical' | 'warning' | 'info';
  rootCause: string;
  hotFixPatch: string;
  verificationStep: string;
  canAutoClearLogs?: boolean;
}

export interface SelfDiagnosisReport {
  overallStatus: 'healthy' | 'degraded' | 'critical';
  summary: string;
  scannedCount: number;
  modelUsed: string;
  generatedAt: string;
  proposals: SelfDiagnosisPatch[];
}

export interface AffirmationPackage {
  id?: string;
  affirmation: string;
  reflection: string;
  mantras: string[];
  breathExercise?: {
    name: string;
    inhale: number;
    hold: number;
    exhale: number;
    purpose?: string;
  };
  theme: string;
  energyVibe: string;
  timestamp?: number;
  isFavorite?: boolean;
}

export interface AgentTask {
  id: string;
  title: string;
  type: 'file_analysis' | 'web_search' | 'code_audit' | 'calendar_sync' | 'social_schedule' | 'media_management' | 'general';
  status: 'running' | 'completed' | 'queued' | 'failed';
  progress: number; // 0 - 100
  currentStep: string;
  steps: Array<{
    id: string;
    title: string;
    timestamp: string;
    status: 'completed' | 'running' | 'queued' | 'failed';
  }>;
  outputSummary?: string;
  startedAt: string;
  completedAt?: string;
  logs?: string[];
}

export interface ScheduledSocialPost {
  id: string;
  platform: 'whatsapp' | 'instagram' | 'both';
  caption: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  scheduledTime: string;
  status: 'scheduled' | 'published' | 'draft' | 'failed';
  createdAt: string;
  targetAudience?: string;
  autoAiEnhanced?: boolean;
}

export interface SocialAccountLink {
  platform: 'whatsapp' | 'instagram';
  isLinked: boolean;
  accountHandle?: string;
  phoneNumber?: string;
  connectedAt?: string;
  lastSync?: string;
  status: 'active' | 'disconnected' | 'syncing';
  permissions: string[];
}

export interface MemoryEntry {
  id: string;
  content: string;
  timestamp: number;
}

export interface User {
  username: string;
  name: string; // Display name
  firstName?: string;
  lastName?: string;
  fullName: string;
  avatarUrl?: string;
  phone: string;
  gender: 'male' | 'female' | 'other' | '';
  age?: number | string;
  locationRegion?: 'Pakistani' | 'Islamic' | 'Non-Resident' | string;
  regionName?: string;
  credit: number;
  birthday: {
    day: string;
    month: string;
    year: string;
  };
  socialLinks?: {
    spotify?: string;
    instagram?: string;
    tiktok?: string;
    whatsapp?: string;
  };
  showOnlineStatus?: boolean;
  lastActive?: string;
  isLoggedIn: boolean;
  isOnboarded?: boolean;
}

export interface StatusPost {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  mediaUrl?: string;
  caption: string;
  musicTitle?: string;
  musicUrl?: string;
  audioVoiceUrl?: string;
  timestamp: number;
  likes: string[];
  reactions?: Record<string, string[]>; // e.g. { '❤️': ['uid1'], '🔥': ['uid2'], '😂': ['uid3'], '✨': ['uid1'], '🌸': ['uid4'], '😮': [] }
  category?: 'latest' | 'trending' | 'friends' | 'ai_art' | 'music' | string;
  imageType?: 'upload' | 'ai_generated' | 'screenshot';
  isFriend?: boolean;
  comments: Array<{
    id: string;
    userId: string;
    userName: string;
    text: string;
    timestamp: number;
  }>;
  views: string[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
  startTime: number; // For the 1-hour session protocol
  systemPrompt?: string;
  temperature?: number;
  topP?: number;
  modelName?: string;
  searchGrounding?: boolean;
  webResults?: any[];
  videoContext?: any;
  companyInfo?: any;
}

export interface DailyProductivityPoint {
  date: string;         // YYYY-MM-DD
  dayLabel: string;     // Mon, Tue, Wed, ...
  completed: number;
  inProgress: number;
  queued: number;
  total: number;
  completionRate: number; // 0 - 100
  isToday?: boolean;
}

export interface SovereignActionResult {
  id: string;
  toolName: string;
  title: string;
  detail: string;
  status: 'executed' | 'error';
  targetView?: AppView;
  icon?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  type?: 'text' | 'image' | 'video' | 'search';
  attachments?: string[];
  groundingUrls?: { title: string; uri: string }[];
  sovereignActions?: SovereignActionResult[];
  isError?: boolean;
  errorDetails?: {
    title: string;
    code: string;
    action: string;
  };
  isAutoRepaired?: boolean;
  autoRepairDetails?: {
    fixedIssues?: string[];
    originalLanguage?: string;
    diagnosis?: string;
  };
  isStreaming?: boolean;
  streamProgress?: number;
}

export interface SearchResult {
  title: string;
  uri: string;
}

export interface LinkedInCompanyInfo {
  success: boolean;
  message: string;
  data: {
    id: string;
    name: string;
    universalName: string;
    linkedinUrl: string;
    tagline: string;
    description: string;
    type: string;
    staffCount: number;
    followerCount: number;
    website: string;
    industries: string[];
    specialities: string[];
    Images: {
      logo: string;
      cover: string;
    };
    headquarter: {
      city: string;
      country: string;
      line1: string;
      postalCode: string;
    };
    locations: Array<{
      city: string;
      country: string;
      line1: string;
      headquarter?: boolean;
    }>;
  };
}

export interface DailyAffirmation {
  id: string;
  quote: string;
  author?: string;
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  theme: string;
  statusConnection?: string;
}

export interface BNAUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'engineer' | 'analyst' | 'viewer';
  status: 'active' | 'suspended';
  metadata?: Record<string, any>;
  createdAt?: string;
}

export interface BNADataRecord {
  id: string;
  title: string;
  category: 'telemetry' | 'reports' | 'models' | 'analytics' | string;
  status: 'published' | 'draft' | 'archived';
  payload: Record<string, any>;
  createdBy?: string;
  updatedAt?: string;
}

export interface BNASettings {
  id: string;
  environment: 'production' | 'staging' | 'development';
  syncIntervalSeconds: number;
  notificationChannels: string[];
  maintenanceMode: boolean;
  rateLimitPerMinute: number;
  features: {
    autoScaling: boolean;
    realTimeGrounding: boolean;
    auditLogging: boolean;
    [key: string]: boolean;
  };
  updatedAt?: string;
}

export interface BNAProject {
  id: string;
  code: string;
  name: string;
  description?: string;
  ownerId?: string;
  status: 'planning' | 'active' | 'paused' | 'completed' | 'archived';
  priority: 'low' | 'medium' | 'high' | 'critical';
  repositoryUrl?: string;
  tags?: string[];
  metadata?: Record<string, any>;
  startDate?: string;
  targetEndDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BNATask {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  taskType: 'task' | 'bug' | 'feature' | 'research' | 'epic';
  status: 'todo' | 'in_progress' | 'in_review' | 'done' | 'blocked';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedTo?: string;
  createdBy?: string;
  estimatedHours?: number;
  loggedHours?: number;
  dueDate?: string;
  metadata?: Record<string, any>;
  createdAt?: string;
  updatedAt?: string;
}

// ==========================================
// UNIVERSAL PLUGIN & INTEGRATION ECOSYSTEM
// ==========================================

export type IntegrationCategory =
  | 'social'
  | 'messaging'
  | 'music'
  | 'productivity'
  | 'email'
  | 'storage'
  | 'developer'
  | 'business'
  | 'ai'
  | 'other';

export type IntegrationStatus =
  | 'connected'
  | 'disconnected'
  | 'expired'
  | 'limited'
  | 'coming_soon';

export type IntegrationAuthType =
  | 'oauth2'
  | 'api_key'
  | 'firebase_workspace'
  | 'token'
  | 'webhook';

export interface IntegrationActionParam {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'text' | 'select';
  required: boolean;
  description: string;
  options?: string[];
  defaultValue?: any;
}

export interface IntegrationAction {
  id: string;
  name: string;
  description: string;
  dangerous?: boolean; // Requires explicit user confirmation
  parameters?: IntegrationActionParam[];
}

export interface IntegrationPlugin {
  id: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  icon: string;
  brandColor: string;
  authType: IntegrationAuthType;
  availableScopes: string[];
  recommendedScopes: string[];
  actions: IntegrationAction[];
  apiSupportLevel: 'full' | 'limited' | 'coming_soon';
  limitationsNote?: string;
  documentationUrl?: string;
  authUrl?: string;
  tokenUrl?: string;
  requiredCredentials?: Array<{
    key: string;
    label: string;
    type: 'text' | 'password';
    placeholder: string;
    hint?: string;
  }>;
  isCustom?: boolean;
}

export interface ConnectedAppRecord {
  id: string;
  pluginId: string;
  name: string;
  category: IntegrationCategory;
  status: IntegrationStatus;
  connectedAt?: string;
  lastSyncedAt?: string;
  accountName?: string;
  accountId?: string;
  avatarUrl?: string;
  scopes: string[];
  health: 'healthy' | 'warning' | 'error';
  errorDetails?: string;
  credentialsMasked?: Record<string, string>;
  isCustom?: boolean;
  customConfig?: CustomAppConnectorConfig;
}

export interface CustomAppConnectorConfig {
  id: string;
  name: string;
  category: IntegrationCategory;
  baseUrl: string;
  authType: IntegrationAuthType;
  authUrl?: string;
  tokenUrl?: string;
  clientId?: string;
  clientSecret?: string;
  scopes: string[];
  apiKeyHeaderName?: string;
  docsUrl?: string;
  webhookUrl?: string;
  createdAt: string;
}

export interface IntegrationAuditLog {
  id: string;
  timestamp: string;
  pluginId: string;
  appName: string;
  action: string;
  status: 'success' | 'failed' | 'pending';
  details: string;
  userConfirmed?: boolean;
  latencyMs?: number;
  payload?: any;
}

export interface SessionSnapshotSettings {
  theme: string;
  voiceOutputEnabled: boolean;
  voiceGender: 'female' | 'male';
  girlfriendPersona: string;
  affectionLevel: 'sweet' | 'high' | 'ultra';
  moodMode: 'happy' | 'calm' | 'romantic' | 'energetic' | 'focused' | 'sad' | string;
  soundEffectsEnabled: boolean;
  fontSize: 'small' | 'medium' | 'large';
  autoOpenSidebar: boolean;
  girlfriendMode: boolean;
}

export interface SessionSnapshot {
  id: string;
  ownerId: string;
  ownerDisplayName?: string;
  title: string;
  version: string;
  activeView: AppView | string;
  activeSessionId?: string;
  isPublic: boolean;
  capturedAtMs: number;
  settings: SessionSnapshotSettings;
  sessions: ChatSession[];
  memories: MemoryEntry[];
  source?: 'firebase' | 'local' | 'file';
}

export interface SentimentPoint {
  index: number;
  sessionId: string;
  sessionTitle: string;
  timestamp: number;
  dateLabel: string;
  score: number;      // -1.0 to +1.0
  positivity: number; // 0 to 100
  mood: 'Positive' | 'Warm' | 'Neutral' | 'Reflective' | 'Stressed';
  messageCount: number;
}
