import React, { useState, useEffect } from 'react';
import { AppView, User } from '../types';
import { AppSettings } from '../App';
import { 
  fetchInbox, 
  sendEmailMessage, 
  trashEmailMessage, 
  generateSmartDraft,
  GmailMessage 
} from '../services/gmailService';
import {
  getCachedToken,
  setCachedToken,
  googleSignInAllScopes,
  logoutWorkspace,
  fetchCalendarEvents,
  createCalendarEvent,
  fetchDriveFiles,
  deleteDriveFile,
  createGoogleDoc,
  createGoogleSheet,
  createGooglePresentation,
  createGoogleForm,
  fetchChatSpaces,
  sendChatMessage,
  fetchKeepNotes,
  saveSimulatedKeepNote,
  deleteSimulatedKeepNote,
  fetchContacts,
  createContact,
  fetchTaskLists,
  fetchTasks,
  createTask,
  toggleTaskStatus,
  CalendarEvent,
  DriveFile,
  WorkspaceForm,
  ChatSpace,
  ChatMessage,
  KeepNote,
  WorkspaceContact,
  WorkspaceTask,
  saveSimulatedTask,
  toggleSimulatedTask
} from '../services/googleWorkspaceService';
import { 
  auth,
  syncUserProfile, 
  logWorkspaceAction, 
  loadWorkspaceLogsFromFirestore, 
  FirestoreWorkspaceLog 
} from '../services/firebaseService';

interface WorkspaceViewProps {
  onViewChange: (view: AppView) => void;
  settings: AppSettings;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
  user: User | null;
}

type WorkspaceTab = 
  | 'overview'
  | 'gmail'
  | 'calendar'
  | 'drive'
  | 'chat'
  | 'docs_sheets'
  | 'tasks_keep'
  | 'contacts'
  | 'audit';

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({ onViewChange, settings, onPlaySound, user }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');

  // Firebase auth sync user profile state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // GMAIL Tab States
  const [emails, setEmails] = useState<GmailMessage[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<GmailMessage | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sending, setSending] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  // CALENDAR Tab States
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isScheduling, setIsScheduling] = useState(false);
  const [calSummary, setCalSummary] = useState('');
  const [calDesc, setCalDesc] = useState('');
  const [calStart, setCalStart] = useState('');
  const [calEnd, setCalEnd] = useState('');
  const [calLocation, setCalLocation] = useState('');
  const [calMeet, setCalMeet] = useState(true);

  // DRIVE & PICKER Tab States
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState<string>('all');
  const [pickerSearch, setPickerSearch] = useState('');

  // CHAT Tab States
  const [spaces, setSpaces] = useState<ChatSpace[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<{ [spaceId: string]: ChatMessage[] }>({});
  const [composeMsg, setComposeMsg] = useState('');

  // DOCS / SHEETS Creator
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [sheetTitle, setSheetTitle] = useState('');
  const [sheetHeaders, setSheetHeaders] = useState('Name, Email, Priority, Status');
  const [sheetRows, setSheetRows] = useState('John Doe, john@example.com, High, Pending\nJane Smith, jane@example.com, Medium, Active');

  // SLIDES / FORMS Creator
  const [slidesTitle, setSlidesTitle] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');

  // KEEP Tab States
  const [keepNotes, setKeepNotes] = useState<KeepNote[]>([]);
  const [keepTitle, setKeepTitle] = useState('');
  const [keepBody, setKeepBody] = useState('');
  const [keepColor, setKeepColor] = useState('rose');

  // TASKS Tab States
  const [taskLists, setTaskLists] = useState<{ id: string; title: string }[]>([]);
  const [selectedListId, setSelectedListId] = useState('primary');
  const [tasks, setTasks] = useState<WorkspaceTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');

  // CONTACTS Tab States
  const [contacts, setContacts] = useState<WorkspaceContact[]>([]);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSearch, setContactSearch] = useState('');

  // AUDIT LOG & FIREBASE Sync
  const [logs, setLogs] = useState<FirestoreWorkspaceLog[]>([]);

  // Status/Toast messaging
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 4000);
  };

  // On mount check cache token + orchestrated Gmail draft handoff
  useEffect(() => {
    const token = getCachedToken();
    if (token) {
      setIsAuthenticated(true);
      loadOverviewData();
    }
    try {
      const rawDraft = localStorage.getItem('my_ai_orchestrated_email_draft_v1');
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft?.subject || draft?.body) {
          setIsAuthenticated(true);
          setIsSandboxMode(true);
          setActiveTab('gmail');
          setIsComposing(true);
          setComposeTo(draft.to || '');
          setComposeSubject(draft.subject || '');
          setComposeBody(draft.body || '');
        }
      }
    } catch {}
  }, []);

  const handleSignIn = async () => {
    onPlaySound?.('click');
    setLoading(true);
    setAuthNotice(null);
    try {
      const resp = await googleSignInAllScopes();
      setIsAuthenticated(true);
      setIsSandboxMode(false);
      setCurrentUser(resp.user);
      
      // Save User to Firestore UserProfile doc
      await syncUserProfile(
        resp.user.uid, 
        resp.user.email || 'user@workspace.com', 
        resp.user.displayName || 'Workspace Professional'
      );
      
      showToast('Successfully connected all 12 Google Workspace services to Firebase!');
      loadOverviewData();
    } catch (err: any) {
      console.warn('[Workspace] Sign-in notice:', err);
      if (err.message?.includes('popup was closed') || err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        setAuthNotice('Sign-in popup was closed before completing connection. You can retry signing in or launch the full Sandbox Mode below to test every tool.');
        showToast('Sign-in cancelled. You can retry or enter Sandbox Mode.');
      } else if (err.code === 'auth/popup-blocked') {
        setAuthNotice('Sign-in popup was blocked by your browser. Please allow popups or use the Sandbox Mode below.');
        showToast('Popup was blocked by browser. Please enable popups.', true);
      } else {
        showToast(err.message || 'Workspace linkage was declined.', true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEnableSandboxMode = () => {
    onPlaySound?.('click');
    setIsAuthenticated(true);
    setIsSandboxMode(true);
    setAuthNotice(null);
    showToast('Entered Workspace Sandbox Mode — all 12 tools active!');
    loadOverviewData();
  };

  const handleSignOut = async () => {
    onPlaySound?.('outside');
    if (window.confirm('Do you want to disconnect Google Workspace and Firebase?')) {
      await logoutWorkspace();
      setIsAuthenticated(false);
      setIsSandboxMode(false);
      setCurrentUser(null);
      showToast('Workspace disconnected.');
    }
  };

  const loadOverviewData = async () => {
    setLoading(true);
    try {
      // Load everything safely with fallbacks
      const emailList = await fetchInbox(10).catch(() => []);
      setEmails(emailList);

      const calList = await fetchCalendarEvents().catch(() => []);
      setEvents(calList);

      const driveList = await fetchDriveFiles().catch(() => []);
      setDriveFiles(driveList);

      const chatList = await fetchChatSpaces().catch(() => []);
      setSpaces(chatList);
      if (chatList.length > 0) {
        setSelectedSpaceId(chatList[0].id);
      }

      const notesList = await fetchKeepNotes().catch(() => []);
      setKeepNotes(notesList);

      const contactList = await fetchContacts().catch(() => []);
      setContacts(contactList);

      const tLists = await fetchTaskLists().catch(() => []);
      setTaskLists(tLists);
      const taskList = await fetchTasks('primary').catch(() => []);
      setTasks(taskList);

      // Fetch audit logs from Firestore database
      if (auth.currentUser) {
        const firestoreLogs = await loadWorkspaceLogsFromFirestore(auth.currentUser.uid);
        setLogs(firestoreLogs);
      }
    } catch (e) {
      console.error('Error fetching Workspace values', e);
    } finally {
      setLoading(false);
    }
  };

  // Sync specific elements
  const refreshAuditLogs = async () => {
    if (auth.currentUser) {
      const firestoreLogs = await loadWorkspaceLogsFromFirestore(auth.currentUser.uid);
      setLogs(firestoreLogs);
    }
  };

  // AI assistant helper
  const handleGenerateAiDraft = async () => {
    if (!aiPrompt.trim()) return;
    onPlaySound?.('click');
    setAiGenerating(true);
    try {
      const result = await generateSmartDraft(aiPrompt, composeSubject || 'Draft Subject');
      setComposeBody(result);
      showToast('AI Draft assistant completed successfully!');
    } catch (err) {
      showToast('Failed to contact AI drafting co-pilot.', true);
    } finally {
      setAiGenerating(false);
    }
  };

  // SEND EMAIL MESSAGE
  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      showToast('Please fill out all fields before sending.', true);
      return;
    }
    setSending(true);
    try {
      await sendEmailMessage(composeTo, composeSubject, composeBody);
      showToast(`Email sent successfully to ${composeTo}!`);
      setIsComposing(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      if (auth.currentUser) {
        await logWorkspaceAction(auth.currentUser.uid, 'gmail', `Sent email to "${composeTo}" with subject "${composeSubject}"`);
        refreshAuditLogs();
      }
    } catch (err: any) {
      showToast(err.message || 'Error sending message.', true);
    } finally {
      setSending(false);
    }
  };

  // SCHEDULE CALENDAR MEETING
  const handleScheduleEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calSummary.trim() || !calStart || !calEnd) {
      showToast('Please input Summary, Start date, and End date.', true);
      return;
    }
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      await createCalendarEvent(userId, calSummary, calDesc, calStart, calEnd, calLocation, calMeet);
      showToast(`Event "${calSummary}" added successfully!`);
      setIsScheduling(false);
      setCalSummary('');
      setCalDesc('');
      setCalStart('');
      setCalEnd('');
      setCalLocation('');
      // Reload Calendar
      const calList = await fetchCalendarEvents().catch(() => []);
      setEvents(calList);
      refreshAuditLogs();
    } catch (err) {
      showToast('Could not schedule event.', true);
    } finally {
      setLoading(false);
    }
  };

  // CREATE DOCS
  const handleCreateDoc = async () => {
    if (!docTitle.trim()) {
      showToast('Please enter a Document Title.', true);
      return;
    }
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      const result = await createGoogleDoc(userId, docTitle, docContent);
      showToast(`Google Doc "${docTitle}" created!`);
      setDocTitle('');
      setDocContent('');
      window.open(result.webUrl, '_blank');
      // Reload files
      const driveList = await fetchDriveFiles().catch(() => []);
      setDriveFiles(driveList);
      refreshAuditLogs();
    } catch {
      showToast('Error creating Doc.', true);
    } finally {
      setLoading(false);
    }
  };

  // CREATE SHEET
  const handleCreateSheet = async () => {
    if (!sheetTitle.trim()) {
      showToast('Please enter a Sheet Title.', true);
      return;
    }
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      const headers = sheetHeaders.split(',').map(s => s.trim());
      const rows = sheetRows.split('\n').map(row => row.split(',').map(cell => cell.trim()));
      const result = await createGoogleSheet(userId, sheetTitle, headers, rows);
      showToast(`Google Sheet "${sheetTitle}" created successfully!`);
      setSheetTitle('');
      window.open(result.webUrl, '_blank');
      // Reload files
      const driveList = await fetchDriveFiles().catch(() => []);
      setDriveFiles(driveList);
      refreshAuditLogs();
    } catch {
      showToast('Error creating Sheet.', true);
    } finally {
      setLoading(false);
    }
  };

  // CREATE PRESENTATION (SLIDES)
  const handleCreatePresentation = async () => {
    if (!slidesTitle.trim()) {
      showToast('Please enter a Slide Title.', true);
      return;
    }
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      const result = await createGooglePresentation(userId, slidesTitle);
      showToast(`Google Presentation "${slidesTitle}" created!`);
      setSlidesTitle('');
      window.open(result.webUrl, '_blank');
      const driveList = await fetchDriveFiles().catch(() => []);
      setDriveFiles(driveList);
      refreshAuditLogs();
    } catch {
      showToast('Error creating Slides.', true);
    } finally {
      setLoading(false);
    }
  };

  // CREATE FORM
  const handleCreateForm = async () => {
    if (!formTitle.trim()) {
      showToast('Please enter a Form Title.', true);
      return;
    }
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      const result = await createGoogleForm(userId, formTitle, formDesc);
      showToast(`Google Form "${formTitle}" created successfully!`);
      setFormTitle('');
      setFormDesc('');
      if (result.responderUrl) {
        window.open(result.responderUrl, '_blank');
      }
      const driveList = await fetchDriveFiles().catch(() => []);
      setDriveFiles(driveList);
      refreshAuditLogs();
    } catch {
      showToast('Error creating Form.', true);
    } finally {
      setLoading(false);
    }
  };

  // CHAT SEND MESSAGE
  const handleSendChatMessage = async () => {
    if (!composeMsg.trim() || !selectedSpaceId) return;
    const userId = auth.currentUser?.uid || 'guest_user';
    const textToSend = composeMsg;
    setComposeMsg('');
    try {
      const newMsg = await sendChatMessage(userId, selectedSpaceId, textToSend);
      setChatMessages(prev => ({
        ...prev,
        [selectedSpaceId]: [...(prev[selectedSpaceId] || []), newMsg]
      }));
      showToast('Message posted to space!');
      refreshAuditLogs();
    } catch {
      showToast('Could not send message.', true);
    }
  };

  // KEEP NOTES CRUD
  const handleAddKeepNote = () => {
    if (!keepBody.trim()) return;
    const newNote: KeepNote = {
      id: `keep_${Date.now()}`,
      title: keepTitle || 'Keep Note',
      body: keepBody,
      color: keepColor,
      timestamp: new Date().toISOString()
    };
    saveSimulatedKeepNote(newNote);
    setKeepTitle('');
    setKeepBody('');
    // Reload Keep Notes
    fetchKeepNotes().then(setKeepNotes);
    showToast('Keep note synced with Firestore!');
  };

  const handleDeleteKeepNote = (id: string) => {
    deleteSimulatedKeepNote(id);
    fetchKeepNotes().then(setKeepNotes);
    showToast('Keep note deleted.');
  };

  // TASKS CRUD
  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    const userId = auth.currentUser?.uid || 'guest_user';
    const task: WorkspaceTask = {
      id: `task_${Date.now()}`,
      title: newTaskTitle,
      notes: newTaskNotes,
      status: 'needsAction'
    };
    saveSimulatedTask(task);
    setNewTaskTitle('');
    setNewTaskNotes('');
    fetchTasks().then(setTasks);
    showToast('Task added successfully!');
  };

  const handleToggleTask = (id: string) => {
    toggleSimulatedTask(id);
    fetchTasks().then(setTasks);
    showToast('Task status updated!');
  };

  // CONTACTS CRUD
  const handleAddContact = async () => {
    if (!contactName.trim()) return;
    setLoading(true);
    try {
      const userId = auth.currentUser?.uid || 'guest_user';
      await createContact(userId, contactName, contactEmail, contactPhone);
      showToast(`Contact "${contactName}" added successfully!`);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      const contactList = await fetchContacts().catch(() => []);
      setContacts(contactList);
      refreshAuditLogs();
    } catch {
      showToast('Error creating contact.', true);
    } finally {
      setLoading(false);
    }
  };

  // FILTER DRIVE FILES FOR PICKER/NATIVE BROWSER
  const filteredDriveFiles = driveFiles.filter(file => {
    const matchesSearch = file.name.toLowerCase().includes(pickerSearch.toLowerCase());
    if (pickerFilter === 'all') return matchesSearch;
    if (pickerFilter === 'docs') return matchesSearch && file.mimeType.includes('document');
    if (pickerFilter === 'sheets') return matchesSearch && file.mimeType.includes('spreadsheet');
    if (pickerFilter === 'slides') return matchesSearch && file.mimeType.includes('presentation');
    if (pickerFilter === 'forms') return matchesSearch && file.mimeType.includes('form');
    return matchesSearch;
  });

  return (
    <div className="h-full flex flex-col bg-[#050505]/70 backdrop-blur-2xl">
      {/* Dynamic Toast Feed */}
      {toast && (
        <div className={`fixed top-6 right-6 z-[200] flex items-center space-x-3 px-5 py-4 border rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300 ${toast.isError ? 'bg-red-950/90 border-red-500/50 text-red-200' : 'bg-zinc-900/90 border-pink-500/30 text-pink-200'}`}>
          <i className={`fas ${toast.isError ? 'fa-triangle-exclamation' : 'fa-circle-check'} text-sm`}></i>
          <span className="text-xs font-bold tracking-tight">{toast.text}</span>
        </div>
      )}

      {/* Top Header Dashboard */}
      <header className="px-8 py-5 border-b border-white/5 flex items-center justify-between flex-shrink-0 bg-black/40">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 to-indigo-500 flex items-center justify-center shadow-lg">
            <i className="fas fa-grid text-white text-xs"></i>
          </div>
          <div>
            <h1 className="text-[15px] font-black uppercase tracking-[0.2em] bg-clip-text text-transparent bg-gradient-to-r from-white via-zinc-100 to-zinc-400">Workspace Hub</h1>
            <p className="text-[9px] font-bold text-pink-500 tracking-[0.25em] uppercase mt-0.5">Google API & Firestore Persistent Engines</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {isAuthenticated ? (
            <div className="flex items-center space-x-3">
              {isSandboxMode ? (
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-950/40 border border-amber-500/20 px-3 py-1.5 rounded-full uppercase tracking-wider flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                    <span>Sandbox Demo</span>
                  </span>
                  <button 
                    onClick={handleSignIn}
                    className="px-3.5 py-1.5 bg-pink-600/80 hover:bg-pink-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 flex items-center space-x-1.5 shadow"
                  >
                    <i className="fab fa-google text-[10px]"></i>
                    <span>Connect Google</span>
                  </button>
                </div>
              ) : (
                <span className="text-[10px] font-bold text-green-500 bg-green-950/40 border border-green-500/20 px-3 py-1.5 rounded-full uppercase tracking-wider flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                  <span>Active Link</span>
                </span>
              )}
              <button 
                onClick={handleSignOut}
                className="px-4 py-2 bg-red-950/40 hover:bg-red-900/40 border border-red-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest text-red-400 transition-all active:scale-95"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <button 
                onClick={handleEnableSandboxMode}
                className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95"
              >
                Launch Sandbox
              </button>
              <button 
                onClick={handleSignIn}
                className="px-5 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-pink-500/10 flex items-center space-x-2"
              >
                <i className="fab fa-google text-xs"></i>
                <span>Link Workspace & Auth</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main content body */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Navigation Sidebar */}
        <div className="w-64 border-r border-white/5 bg-black/20 flex flex-col justify-between p-6 flex-shrink-0 overflow-y-auto no-scrollbar">
          <div className="space-y-6">
            <h3 className="text-[9px] font-black text-zinc-500 uppercase tracking-[0.3em] mb-4">Workspace Platforms</h3>
            <div className="space-y-1.5">
              {[
                { id: 'overview', label: 'Dashboard Index', icon: 'fa-chart-pie', color: 'text-sky-400' },
                { id: 'gmail', label: 'Gmail Link', icon: 'fa-envelope', color: 'text-red-400' },
                { id: 'calendar', label: 'Calendar & Meet', icon: 'fa-calendar-days', color: 'text-blue-400' },
                { id: 'drive', label: 'Drive & Picker', icon: 'fa-folder-open', color: 'text-amber-400' },
                { id: 'chat', label: 'Google Chat', icon: 'fa-comments', color: 'text-emerald-400' },
                { id: 'docs_sheets', label: 'Docs / Sheets / Slides', icon: 'fa-file-lines', color: 'text-violet-400' },
                { id: 'tasks_keep', label: 'Tasks & Keep', icon: 'fa-list-check', color: 'text-yellow-400' },
                { id: 'contacts', label: 'Contacts (People)', icon: 'fa-address-book', color: 'text-pink-400' },
                { id: 'audit', label: 'Firestore Audit Logs', icon: 'fa-shield-halved', color: 'text-teal-400' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => { onPlaySound?.('click'); setActiveTab(tab.id as WorkspaceTab); }}
                  className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-all ${activeTab === tab.id ? 'bg-white/5 border border-white/10 shadow-md text-white font-black' : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'}`}
                >
                  <div className="flex items-center space-x-3.5">
                    <i className={`fas ${tab.icon} text-xs ${tab.color} w-5 text-center`}></i>
                    <span className="text-[11px] font-bold tracking-tight">{tab.label}</span>
                  </div>
                  {tab.id === 'audit' && logs.length > 0 && (
                    <span className="text-[9px] font-black bg-pink-500/20 text-pink-400 border border-pink-500/20 px-2 py-0.5 rounded-full">{logs.length}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 border-t border-white/5 pt-6 space-y-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5 text-[10px] text-zinc-400 space-y-2">
              <div className="flex items-center space-x-2 font-black text-zinc-300">
                <i className="fas fa-server text-pink-500"></i>
                <span>FIRESTORE ONLINE</span>
              </div>
              <p className="text-[9px] leading-relaxed opacity-70">Your profile, chats, and workspace logs are synchronized dynamically with Google Firestore database.</p>
              <div className="text-[8px] font-mono text-zinc-500 select-all truncate mt-1">
                db: {auth.currentUser ? 'ai-studio-b58319...' : 'offline'}
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic View Panel */}
        <div className="flex-1 flex flex-col overflow-y-auto p-8 custom-scrollbar">
          {loading && (
            <div className="flex items-center justify-center p-20 text-zinc-400 space-x-3">
              <i className="fas fa-spinner animate-spin text-sm text-pink-500"></i>
              <span className="text-xs font-bold uppercase tracking-widest">Loading Google Cloud Workspace Services...</span>
            </div>
          )}

          {!isAuthenticated && !loading && (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center max-w-lg mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-500">
              <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-2xl relative">
                <i className="fab fa-google text-3xl text-pink-500 animate-pulse"></i>
              </div>
              <div className="space-y-3">
                <h2 className="text-xl font-black tracking-tight text-white">Activate Google Workspace Link</h2>
                <p className="text-zinc-400 text-xs leading-relaxed">
                  Unlock fully-featured integrations for Gmail, Chat, Docs, Sheets, Keep, Slides, Calendar, Tasks, Google Meet link generators, and persistent Google Firestore session audits.
                </p>
              </div>

              {authNotice && (
                <div className="w-full p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start space-x-3 text-amber-200 text-xs text-left animate-fadeIn">
                  <i className="fas fa-circle-info mt-0.5 text-amber-400"></i>
                  <span className="font-medium leading-relaxed">{authNotice}</span>
                </div>
              )}

              <div className="w-full space-y-3 pt-2">
                <button
                  onClick={handleSignIn}
                  className="w-full py-4 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 shadow-xl shadow-pink-500/20 flex items-center justify-center space-x-2"
                >
                  <i className="fab fa-google text-sm"></i>
                  <span>Sign In with Google Account</span>
                </button>

                <button
                  onClick={handleEnableSandboxMode}
                  className="w-full py-3.5 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 rounded-xl text-xs font-bold uppercase tracking-wider transition-all active:scale-95 flex items-center justify-center space-x-2"
                >
                  <i className="fas fa-flask text-amber-400 text-xs"></i>
                  <span>Explore in Interactive Sandbox (Demo Mode)</span>
                </button>
              </div>
            </div>
          )}

          {isAuthenticated && !loading && (
            <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* TAB 1: OVERVIEW INDEX */}
              {activeTab === 'overview' && (
                <div className="space-y-10 text-left">
                  <header>
                    <h2 className="text-2xl font-black text-white tracking-tight">System Status Panel</h2>
                    <p className="text-zinc-400 text-xs mt-1">Overview of connected workspace features, metrics, and active cloud sync loops.</p>
                  </header>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Gmail Card */}
                    <div onClick={() => setActiveTab('gmail')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
                          <i className="fas fa-envelope"></i>
                        </div>
                        <span className="text-[9px] font-black bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Gmail Inbox Link</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 truncate">{emails.length > 0 ? `${emails.length} active threads listed` : 'Inbox synchronized'}</p>
                      </div>
                    </div>

                    {/* Calendar Card */}
                    <div onClick={() => setActiveTab('calendar')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                          <i className="fas fa-calendar-days"></i>
                        </div>
                        <span className="text-[9px] font-black bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Calendar & Meet</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 truncate">{events.length > 0 ? `${events.length} schedule events active` : 'No upcoming events'}</p>
                      </div>
                    </div>

                    {/* Drive Card */}
                    <div onClick={() => setActiveTab('drive')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                          <i className="fas fa-folder-open"></i>
                        </div>
                        <span className="text-[9px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Drive Directory & Picker</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 truncate">{driveFiles.length} files listed via API</p>
                      </div>
                    </div>

                    {/* Chat Card */}
                    <div onClick={() => setActiveTab('chat')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                          <i className="fas fa-comments"></i>
                        </div>
                        <span className="text-[9px] font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Google Chat channels</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 truncate">{spaces.length} active spaces matched</p>
                      </div>
                    </div>

                    {/* Docs sheets Slides Card */}
                    <div onClick={() => setActiveTab('docs_sheets')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                          <i className="fas fa-file-invoice"></i>
                        </div>
                        <span className="text-[9px] font-black bg-violet-500/10 text-violet-400 border border-violet-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Docs, Sheets & Slides Creator</h4>
                        <p className="text-[10px] text-zinc-400 mt-1">Smart templates & Google Suite creator</p>
                      </div>
                    </div>

                    {/* Keep Card */}
                    <div onClick={() => setActiveTab('tasks_keep')} className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
                          <i className="fas fa-list-check"></i>
                        </div>
                        <span className="text-[9px] font-black bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 px-2 py-0.5 rounded-full">ACTIVE</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white tracking-tight">Tasks & Keep</h4>
                        <p className="text-[10px] text-zinc-400 mt-1">{keepNotes.length} notes, {tasks.length} active to-dos</p>
                      </div>
                    </div>
                  </div>

                  {/* Audit Stream on Dashboard */}
                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-lg font-black text-white tracking-tight">Recent Synchronizations</h3>
                        <p className="text-zinc-400 text-[10px]">Real-time audit log stream captured in Firestore database.</p>
                      </div>
                      <button 
                        onClick={refreshAuditLogs}
                        className="px-3 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-lg text-[9px] font-black uppercase tracking-wider text-zinc-300 flex items-center space-x-1.5"
                      >
                        <i className="fas fa-arrows-rotate"></i>
                        <span>Refresh Logs</span>
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {logs.slice(0, 4).map((log) => (
                        <div key={log.id} className="flex items-center justify-between p-3.5 bg-black/30 border border-white/5 rounded-xl text-left">
                          <div className="flex items-center space-x-4">
                            <span className="text-[9px] font-black bg-pink-500/15 text-pink-400 border border-pink-500/20 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                              {log.service}
                            </span>
                            <span className="text-xs font-semibold text-zinc-200">{log.action}</span>
                          </div>
                          <span className="text-[9px] font-mono text-zinc-500">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                      {logs.length === 0 && (
                        <div className="p-8 text-center text-zinc-500 text-xs">No synchronization actions executed yet. Try sending an email, scheduling an event or adding tasks!</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: GMAIL */}
              {activeTab === 'gmail' && (
                <div className="space-y-8 text-left">
                  <header className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">Gmail Inbox Link</h2>
                      <p className="text-zinc-400 text-xs">Access your email feeds, compose messages, or use smart Little AI co-pilot.</p>
                    </div>
                    <button
                      onClick={() => setIsComposing(true)}
                      className="px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center space-x-2 shadow-lg"
                    >
                      <i className="fas fa-pen-fancy"></i>
                      <span>Compose Email</span>
                    </button>
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left List Pane */}
                    <div className="lg:col-span-5 space-y-3.5 max-h-[600px] overflow-y-auto no-scrollbar">
                      {emails.map((email) => (
                        <div 
                          key={email.id} 
                          onClick={() => setSelectedEmail(email)}
                          className={`p-4 rounded-xl border cursor-pointer transition-all text-left ${selectedEmail?.id === email.id ? 'bg-white/10 border-pink-500/40 shadow-lg' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[11px] font-black text-zinc-200 truncate max-w-[150px]">{email.from}</span>
                            <span className="text-[9px] font-mono text-zinc-500">{email.date}</span>
                          </div>
                          <h4 className="text-xs font-bold text-zinc-100 truncate">{email.subject}</h4>
                          <p className="text-[10px] text-zinc-400 truncate mt-1">{email.snippet}</p>
                        </div>
                      ))}
                    </div>

                    {/* Right Reading Pane */}
                    <div className="lg:col-span-7 bg-white/5 border border-white/5 rounded-2xl p-6 min-h-[400px] flex flex-col justify-between">
                      {selectedEmail ? (
                        <div className="space-y-6">
                          <header className="border-b border-white/5 pb-4 space-y-2">
                            <h3 className="text-base font-black text-white">{selectedEmail.subject}</h3>
                            <div className="flex justify-between items-center text-[11px] text-zinc-400">
                              <span>From: {selectedEmail.from}</span>
                              <span className="font-mono">{selectedEmail.date}</span>
                            </div>
                          </header>
                          <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap max-h-[350px] overflow-y-auto">
                            {selectedEmail.body || selectedEmail.snippet}
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 text-xs">
                          <i className="fas fa-envelope-open text-2xl mb-2 opacity-40"></i>
                          <span>Select an email thread from the inbox index.</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Gmail Compose Modal */}
                  {isComposing && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[150] flex items-center justify-center p-6 animate-in fade-in duration-300">
                      <div className="bg-zinc-950 border border-white/10 w-full max-w-2xl rounded-3xl p-8 space-y-6 shadow-2xl">
                        <header className="flex justify-between items-center border-b border-white/5 pb-4">
                          <h3 className="text-lg font-black text-white tracking-tight">Compose Message</h3>
                          <button onClick={() => setIsComposing(false)} className="text-zinc-400 hover:text-white">
                            <i className="fas fa-times text-sm"></i>
                          </button>
                        </header>

                        <form onSubmit={handleSendEmail} className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <input 
                              type="email" 
                              placeholder="To (recipient email)" 
                              value={composeTo}
                              onChange={(e) => setComposeTo(e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-pink-500/50"
                              required
                            />
                            <input 
                              type="text" 
                              placeholder="Subject" 
                              value={composeSubject}
                              onChange={(e) => setComposeSubject(e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-pink-500/50"
                              required
                            />
                          </div>

                          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                            <div className="flex justify-between items-center text-[10px] font-black text-pink-500 uppercase tracking-widest">
                              <span>🤖 AI Copilot Drafter</span>
                              {aiGenerating && <span className="animate-pulse">Thinking...</span>}
                            </div>
                            <div className="flex gap-2">
                              <input 
                                type="text" 
                                placeholder="Write prompt (e.g. Write a friendly response accepting the proposal...)"
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                className="flex-1 bg-black/40 border border-white/5 rounded-lg p-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                              />
                              <button 
                                type="button"
                                onClick={handleGenerateAiDraft}
                                disabled={aiGenerating}
                                className="px-3.5 py-2 bg-pink-600 hover:bg-pink-500 rounded-lg text-[10px] font-black uppercase text-white disabled:opacity-40"
                              >
                                Draft
                              </button>
                            </div>
                          </div>

                          <textarea 
                            rows={10}
                            placeholder="Email body text details..." 
                            value={composeBody}
                            onChange={(e) => setComposeBody(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-pink-500/50 resize-none font-mono"
                            required
                          />

                          <div className="flex justify-end space-x-3 pt-2">
                            <button 
                              type="button" 
                              onClick={() => setIsComposing(false)} 
                              className="px-5 py-3 bg-white/5 border border-white/5 hover:bg-white/10 rounded-xl text-xs font-bold text-zinc-300"
                            >
                              Cancel
                            </button>
                            <button 
                              type="submit" 
                              disabled={sending}
                              className="px-6 py-3 bg-pink-600 hover:bg-pink-500 rounded-xl text-xs font-black uppercase text-white shadow-lg shadow-pink-500/10 disabled:opacity-50"
                            >
                              {sending ? 'Sending...' : 'Send Message'}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: CALENDAR */}
              {activeTab === 'calendar' && (
                <div className="space-y-8 text-left">
                  <header className="flex justify-between items-center">
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">Calendar Agenda & Meet Linker</h2>
                      <p className="text-zinc-400 text-xs">Review schedules, map checkpoints, and generate dynamic Google Meet links automatically.</p>
                    </div>
                    <button
                      onClick={() => setIsScheduling(true)}
                      className="px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center space-x-2 shadow-lg"
                    >
                      <i className="fas fa-calendar-plus"></i>
                      <span>Schedule Event</span>
                    </button>
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Events Agenda Column */}
                    <div className="lg:col-span-7 space-y-4">
                      {events.map((evt) => (
                        <div key={evt.id} className="p-5 rounded-2xl bg-white/5 border border-white/5 flex justify-between items-start text-left hover:border-white/10 transition-all">
                          <div className="space-y-3 flex-1 min-w-0 pr-4">
                            <div className="flex items-center space-x-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                              <h4 className="text-sm font-black text-white tracking-tight truncate">{evt.summary}</h4>
                            </div>
                            <p className="text-zinc-400 text-[11px] leading-relaxed line-clamp-2">{evt.description || 'No description listed.'}</p>
                            <div className="flex flex-wrap gap-3.5 text-[10px] text-zinc-500 font-medium">
                              <span className="flex items-center space-x-1.5">
                                <i className="far fa-clock"></i>
                                <span>{evt.start.dateTime ? new Date(evt.start.dateTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : evt.start.date}</span>
                              </span>
                              {evt.location && (
                                <span className="flex items-center space-x-1.5">
                                  <i className="fas fa-map-location-dot"></i>
                                  <span className="truncate max-w-[150px]">{evt.location}</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col space-y-2.5 flex-shrink-0">
                            {evt.meetLink && (
                              <a 
                                href={evt.meetLink} 
                                target="_blank" 
                                rel="noreferrer"
                                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-black uppercase tracking-wider text-center flex items-center justify-center space-x-1.5 shadow-md shadow-blue-500/10"
                              >
                                <i className="fas fa-video"></i>
                                <span>Join Meet</span>
                              </a>
                            )}
                            <a 
                              href={evt.htmlLink || 'https://calendar.google.com'} 
                              target="_blank" 
                              rel="noreferrer"
                              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-[9px] font-bold text-center text-zinc-300"
                            >
                              Open Calendar
                            </a>
                          </div>
                        </div>
                      ))}
                      {events.length === 0 && (
                        <div className="p-12 text-center text-zinc-500 text-xs border border-dashed border-white/10 rounded-2xl">
                          No scheduled calendar checkpoints matching today.
                        </div>
                      )}
                    </div>

                    {/* Quick Info Box */}
                    <div className="lg:col-span-5 space-y-6">
                      <div className="p-6 rounded-2xl bg-gradient-to-tr from-pink-900/10 to-violet-900/10 border border-pink-500/10 space-y-4">
                        <h3 className="text-sm font-black text-white tracking-tight uppercase tracking-wider text-pink-400">🤖 Google Meet Generator</h3>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          By scheduling tasks or team syncreates through this client, selecting <strong>"Include Google Meet link"</strong> automatically provisions secure Cloud Meet conference spaces and synchronizes meeting data.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Schedule event modal */}
                  {isScheduling && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[150] flex items-center justify-center p-6 animate-in fade-in duration-300">
                      <div className="bg-zinc-950 border border-white/10 w-full max-w-xl rounded-3xl p-8 space-y-6 shadow-2xl">
                        <header className="flex justify-between items-center border-b border-white/5 pb-4">
                          <h3 className="text-lg font-black text-white tracking-tight">Schedule New Event</h3>
                          <button onClick={() => setIsScheduling(false)} className="text-zinc-400 hover:text-white">
                            <i className="fas fa-times text-sm"></i>
                          </button>
                        </header>

                        <form onSubmit={handleScheduleEvent} className="space-y-4">
                          <input 
                            type="text" 
                            placeholder="Event Summary Title" 
                            value={calSummary}
                            onChange={(e) => setCalSummary(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-pink-500/50"
                            required
                          />

                          <textarea 
                            placeholder="Description details..." 
                            value={calDesc}
                            onChange={(e) => setCalDesc(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-pink-500/50 resize-none h-20"
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">Start Time</label>
                              <input 
                                type="datetime-local" 
                                value={calStart}
                                onChange={(e) => setCalStart(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none"
                                required
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">End Time</label>
                              <input 
                                type="datetime-local" 
                                value={calEnd}
                                onChange={(e) => setCalEnd(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none"
                                required
                              />
                            </div>
                          </div>

                          <input 
                            type="text" 
                            placeholder="Location / Virtual Room" 
                            value={calLocation}
                            onChange={(e) => setCalLocation(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none"
                          />

                          <div className="flex items-center space-x-3 p-3.5 bg-white/5 border border-white/5 rounded-xl">
                            <input 
                              type="checkbox" 
                              id="meet_ch"
                              checked={calMeet}
                              onChange={(e) => setCalMeet(e.target.checked)}
                              className="accent-pink-500"
                            />
                            <label htmlFor="meet_ch" className="text-xs text-zinc-300 font-bold cursor-pointer select-none">
                              Generate Google Meet Conference link
                            </label>
                          </div>

                          <div className="flex justify-end space-x-3 pt-2">
                            <button 
                              type="button" 
                              onClick={() => setIsScheduling(false)} 
                              className="px-5 py-3 bg-white/5 border border-white/5 hover:bg-white/10 rounded-xl text-xs font-bold text-zinc-300"
                            >
                              Cancel
                            </button>
                            <button 
                              type="submit" 
                              className="px-6 py-3 bg-pink-600 hover:bg-pink-500 rounded-xl text-xs font-black uppercase text-white shadow-lg"
                            >
                              Confirm Event
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: DRIVE & PICKER */}
              {activeTab === 'drive' && (
                <div className="space-y-8 text-left">
                  <header className="flex justify-between items-center">
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">Drive Cloud Files</h2>
                      <p className="text-zinc-400 text-xs">Browse files, use search filters, or deploy custom Google Picker view models.</p>
                    </div>
                    <button
                      onClick={() => setPickerOpen(true)}
                      className="px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center space-x-2 shadow-lg"
                    >
                      <i className="fas fa-file-invoice"></i>
                      <span>Activate Picker Modal</span>
                    </button>
                  </header>

                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-6">
                    <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
                      <div className="flex flex-wrap gap-2">
                        {['all', 'docs', 'sheets', 'slides', 'forms'].map((filt) => (
                          <button
                            key={filt}
                            onClick={() => setPickerFilter(filt)}
                            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${pickerFilter === filt ? 'bg-pink-600 text-white' : 'bg-white/5 text-zinc-400 hover:bg-white/10'}`}
                          >
                            {filt}
                          </button>
                        ))}
                      </div>
                      <input 
                        type="text" 
                        placeholder="Search cloud drive files..." 
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        className="w-full sm:w-64 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-pink-500/50"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[500px] overflow-y-auto no-scrollbar">
                      {filteredDriveFiles.map((file) => (
                        <div key={file.id} className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col justify-between hover:border-white/10 transition-all text-left">
                          <div className="space-y-3">
                            <div className="flex items-center space-x-2.5">
                              {file.iconLink ? (
                                <img src={file.iconLink} alt="" className="w-5 h-5 object-contain" referrerPolicy="no-referrer" />
                              ) : (
                                <i className="fas fa-file text-sm text-zinc-400"></i>
                              )}
                              <h4 className="text-xs font-bold text-white truncate max-w-[150px]" title={file.name}>{file.name}</h4>
                            </div>
                            <span className="text-[9px] font-mono text-zinc-500 truncate block">{file.mimeType.split('.').pop()}</span>
                          </div>

                          <div className="flex items-center justify-between mt-6 border-t border-white/5 pt-3.5">
                            {file.webViewLink && (
                              <a 
                                href={file.webViewLink} 
                                target="_blank" 
                                rel="noreferrer"
                                className="text-[10px] text-pink-400 hover:text-pink-300 font-bold flex items-center space-x-1"
                              >
                                <i className="fas fa-arrow-up-right-from-square"></i>
                                <span>Open</span>
                              </a>
                            )}
                            <button 
                              onClick={async () => {
                                if (window.confirm(`Are you sure you want to delete "${file.name}"?`)) {
                                  const uId = auth.currentUser?.uid || 'guest';
                                  await deleteDriveFile(uId, file.id, file.name);
                                  showToast('File deleted successfully.');
                                  const list = await fetchDriveFiles().catch(() => []);
                                  setDriveFiles(list);
                                }
                              }}
                              className="text-[9px] text-red-500 hover:text-red-400 font-medium"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                      {filteredDriveFiles.length === 0 && (
                        <div className="col-span-full p-12 text-center text-zinc-500 text-xs">
                          No Drive files found matching criteria.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Picker Modal view */}
                  {pickerOpen && (
                    <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[150] flex items-center justify-center p-6 animate-in fade-in duration-300">
                      <div className="bg-zinc-950 border border-white/10 w-full max-w-4xl rounded-3xl p-8 space-y-6 shadow-2xl flex flex-col max-h-[90vh]">
                        <header className="flex justify-between items-center border-b border-white/5 pb-4">
                          <div>
                            <h3 className="text-lg font-black text-white tracking-tight uppercase tracking-wider flex items-center space-x-2">
                              <i className="fas fa-images text-pink-500"></i>
                              <span>Google Picker Simulator</span>
                            </h3>
                            <p className="text-[10px] text-zinc-400 mt-1">Cross-origin sandbox protected directory browser module.</p>
                          </div>
                          <button onClick={() => setPickerOpen(false)} className="text-zinc-400 hover:text-white">
                            <i className="fas fa-times text-sm"></i>
                          </button>
                        </header>

                        <div className="flex-1 overflow-y-auto no-scrollbar space-y-4">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {driveFiles.map((file) => (
                              <div 
                                key={file.id}
                                onClick={() => {
                                  showToast(`Selected file: "${file.name}"!`);
                                  setPickerOpen(false);
                                }}
                                className="p-4 rounded-xl bg-white/5 border border-white/5 hover:border-pink-500/40 cursor-pointer transition-all hover:scale-[1.03] text-left flex flex-col justify-between"
                              >
                                <div className="space-y-3">
                                  <div className="flex items-center space-x-2">
                                    <i className="fas fa-file-arrow-up text-zinc-400 text-sm"></i>
                                    <span className="text-[11px] font-black text-white truncate block max-w-[120px]">{file.name}</span>
                                  </div>
                                  <p className="text-[8px] font-mono text-zinc-500 truncate">{file.mimeType}</p>
                                </div>
                                <span className="text-[9px] font-black text-pink-400 mt-4 text-right block">Select File</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <footer className="border-t border-white/5 pt-4 flex justify-end">
                          <button 
                            onClick={() => setPickerOpen(false)}
                            className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-bold rounded-xl"
                          >
                            Close Picker
                          </button>
                        </footer>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: CHAT */}
              {activeTab === 'chat' && (
                <div className="space-y-8 text-left">
                  <header>
                    <h2 className="text-2xl font-black text-white tracking-tight">Google Chat Rooms</h2>
                    <p className="text-zinc-400 text-xs">Send instant messages and coordinate team communication across secure chat spaces.</p>
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[550px]">
                    {/* Channel Selector */}
                    <div className="lg:col-span-4 bg-white/5 border border-white/5 rounded-2xl p-6 flex flex-col space-y-4 h-full overflow-y-auto no-scrollbar">
                      <h3 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Connected Spaces</h3>
                      <div className="space-y-2">
                        {spaces.map((sp) => (
                          <button
                            key={sp.id}
                            onClick={() => { onPlaySound?.('click'); setSelectedSpaceId(sp.id); }}
                            className={`w-full p-3.5 rounded-xl transition-all text-left flex items-center space-x-3 ${selectedSpaceId === sp.id ? 'bg-white/10 border border-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}`}
                          >
                            <i className="fas fa-hashtag text-xs text-emerald-400"></i>
                            <span className="text-xs font-bold truncate">{sp.displayName}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Chat Board */}
                    <div className="lg:col-span-8 bg-white/5 border border-white/5 rounded-2xl p-6 flex flex-col h-full">
                      <header className="border-b border-white/5 pb-4 mb-4 flex justify-between items-center">
                        <div className="flex items-center space-x-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span className="text-xs font-black text-white uppercase tracking-wider">
                            {spaces.find(s => s.id === selectedSpaceId)?.displayName || 'Select a Room'}
                          </span>
                        </div>
                      </header>

                      {/* Message Thread container */}
                      <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 p-2">
                        {(chatMessages[selectedSpaceId] || []).map((msg) => (
                          <div key={msg.id} className={`flex flex-col text-left space-y-1 ${msg.sender === 'Me' ? 'items-end' : 'items-start'}`}>
                            <div className="flex items-center space-x-2 text-[9px] text-zinc-500">
                              <span className="font-bold text-zinc-400">{msg.sender}</span>
                              <span>•</span>
                              <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className={`p-3 rounded-2xl max-w-[70%] text-xs ${msg.sender === 'Me' ? 'bg-pink-600 text-white rounded-tr-none' : 'bg-white/5 border border-white/5 text-zinc-200 rounded-tl-none'}`}>
                              {msg.text}
                            </div>
                          </div>
                        ))}
                        {(chatMessages[selectedSpaceId] || []).length === 0 && (
                          <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs">
                            <i className="far fa-comments text-2xl mb-2 opacity-40"></i>
                            <span>No active message threads in this space.</span>
                          </div>
                        )}
                      </div>

                      {/* Compose input */}
                      <div className="border-t border-white/5 pt-4 mt-4 flex gap-3">
                        <input 
                          type="text" 
                          placeholder="Compose chat message..." 
                          value={composeMsg}
                          onChange={(e) => setComposeMsg(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleSendChatMessage(); }}
                          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-pink-500/50"
                        />
                        <button 
                          onClick={handleSendChatMessage}
                          className="px-5 py-3 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center transition-all active:scale-95"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: DOCS, SHEETS, SLIDES */}
              {activeTab === 'docs_sheets' && (
                <div className="space-y-8 text-left">
                  <header>
                    <h2 className="text-2xl font-black text-white tracking-tight">Docs, Sheets & Slides Suite</h2>
                    <p className="text-zinc-400 text-xs">Create cloud documents, design tabular grids, and draft slide presentations instantly.</p>
                  </header>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Google Docs Panel */}
                    <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-4">
                      <div className="flex items-center space-x-3.5 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                          <i className="fas fa-file-word text-sm"></i>
                        </div>
                        <h3 className="text-sm font-black text-white tracking-tight">Create Google Document</h3>
                      </div>
                      
                      <div className="space-y-3">
                        <input 
                          type="text" 
                          placeholder="Document Title (e.g., Marketing Strategy)" 
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <textarea 
                          placeholder="Draft text or bullet points content..." 
                          value={docContent}
                          onChange={(e) => setDocContent(e.target.value)}
                          rows={4}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none resize-none"
                        />
                        <button 
                          onClick={handleCreateDoc}
                          className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                          Deploy Google Doc
                        </button>
                      </div>
                    </div>

                    {/* Google Sheets Panel */}
                    <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-4">
                      <div className="flex items-center space-x-3.5 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                          <i className="fas fa-file-excel text-sm"></i>
                        </div>
                        <h3 className="text-sm font-black text-white tracking-tight">Create Google Spreadsheet</h3>
                      </div>
                      
                      <div className="space-y-3">
                        <input 
                          type="text" 
                          placeholder="Spreadsheet Title (e.g., Sales Metrics)" 
                          value={sheetTitle}
                          onChange={(e) => setSheetTitle(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <input 
                          type="text" 
                          placeholder="Column Headers (comma-separated)" 
                          value={sheetHeaders}
                          onChange={(e) => setSheetHeaders(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-[11px] font-mono text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <textarea 
                          placeholder="Row values (one row per line, comma-separated)" 
                          value={sheetRows}
                          onChange={(e) => setSheetRows(e.target.value)}
                          rows={3}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-[11px] font-mono text-white placeholder-zinc-500 focus:outline-none resize-none"
                        />
                        <button 
                          onClick={handleCreateSheet}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                          Deploy Google Sheet
                        </button>
                      </div>
                    </div>

                    {/* Google Slides Panel */}
                    <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-4">
                      <div className="flex items-center space-x-3.5 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                          <i className="fas fa-file-powerpoint text-sm"></i>
                        </div>
                        <h3 className="text-sm font-black text-white tracking-tight">Create Slide Presentation</h3>
                      </div>
                      
                      <div className="space-y-3">
                        <input 
                          type="text" 
                          placeholder="Presentation Title (e.g., Pitch Deck)" 
                          value={slidesTitle}
                          onChange={(e) => setSlidesTitle(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <button 
                          onClick={handleCreatePresentation}
                          className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                          Deploy Slides
                        </button>
                      </div>
                    </div>

                    {/* Google Forms Panel */}
                    <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-4">
                      <div className="flex items-center space-x-3.5 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                          <i className="fas fa-clipboard-question text-sm"></i>
                        </div>
                        <h3 className="text-sm font-black text-white tracking-tight">Create Google Form</h3>
                      </div>
                      
                      <div className="space-y-3">
                        <input 
                          type="text" 
                          placeholder="Form Title (e.g., Customer Survey)" 
                          value={formTitle}
                          onChange={(e) => setFormTitle(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <input 
                          type="text" 
                          placeholder="Form Description" 
                          value={formDesc}
                          onChange={(e) => setFormDesc(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                        <button 
                          onClick={handleCreateForm}
                          className="w-full py-3 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                          Deploy Google Form
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 7: TASKS & KEEP */}
              {activeTab === 'tasks_keep' && (
                <div className="space-y-8 text-left animate-in fade-in duration-300">
                  <header>
                    <h2 className="text-2xl font-black text-white tracking-tight">Tasks & Keep Sticky Notes</h2>
                    <p className="text-zinc-400 text-xs">Organize your daily workflows, pin checklist items, and save sticky notes with dynamic backups.</p>
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Google Tasks Creator & list */}
                    <div className="lg:col-span-6 bg-white/5 border border-white/5 rounded-3xl p-6 space-y-6 flex flex-col h-[500px]">
                      <div className="flex items-center space-x-3">
                        <i className="fas fa-square-check text-yellow-400 text-sm"></i>
                        <h3 className="text-sm font-black text-white tracking-tight">My Active Tasks</h3>
                      </div>

                      <div className="space-y-2 flex-1 overflow-y-auto no-scrollbar">
                        {tasks.map((task) => (
                          <div 
                            key={task.id} 
                            onClick={() => handleToggleTask(task.id)}
                            className={`p-3.5 rounded-xl border flex items-start space-x-3 cursor-pointer transition-all ${task.status === 'completed' ? 'bg-white/5 border-white/5 opacity-55' : 'bg-white/5 border-white/5 hover:border-white/10'}`}
                          >
                            <input 
                              type="checkbox" 
                              checked={task.status === 'completed'} 
                              readOnly 
                              className="mt-0.5 accent-yellow-400"
                            />
                            <div>
                              <h4 className={`text-xs font-bold text-zinc-200 ${task.status === 'completed' ? 'line-through text-zinc-500' : ''}`}>{task.title}</h4>
                              {task.notes && <p className="text-[10px] text-zinc-400 mt-1">{task.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add task block */}
                      <div className="border-t border-white/5 pt-4 space-y-2">
                        <input 
                          type="text" 
                          placeholder="New Task Title..." 
                          value={newTaskTitle}
                          onChange={(e) => setNewTaskTitle(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-500/50"
                        />
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="Add brief task notes..." 
                            value={newTaskNotes}
                            onChange={(e) => setNewTaskNotes(e.target.value)}
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
                          />
                          <button 
                            onClick={handleAddTask}
                            className="px-5 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-zinc-950 rounded-xl text-xs font-black uppercase"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Google Keep Stickies list */}
                    <div className="lg:col-span-6 bg-white/5 border border-white/5 rounded-3xl p-6 space-y-6 flex flex-col h-[500px]">
                      <div className="flex items-center space-x-3">
                        <i className="fas fa-lightbulb text-rose-400 text-sm"></i>
                        <h3 className="text-sm font-black text-white tracking-tight">Keep Sticky Notes</h3>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 overflow-y-auto no-scrollbar">
                        {keepNotes.map((note) => (
                          <div 
                            key={note.id} 
                            className={`p-4 rounded-xl text-left flex flex-col justify-between relative group border border-white/5 bg-white/5`}
                          >
                            <div className="space-y-2.5">
                              <h4 className="text-xs font-bold text-white tracking-tight flex items-center space-x-1.5">
                                <span className={`w-2 h-2 rounded-full ${note.color === 'rose' ? 'bg-pink-500' : note.color === 'emerald' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                <span>{note.title}</span>
                              </h4>
                              <p className="text-[10px] text-zinc-300 leading-relaxed whitespace-pre-line">{note.body}</p>
                            </div>

                            <button 
                              onClick={() => handleDeleteKeepNote(note.id)}
                              className="text-[9px] text-red-500 hover:text-red-400 font-medium text-right mt-4"
                            >
                              Delete Note
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Add note stickies */}
                      <div className="border-t border-white/5 pt-4 space-y-3">
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="Note Title..." 
                            value={keepTitle}
                            onChange={(e) => setKeepTitle(e.target.value)}
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl p-2.5 text-xs text-white"
                          />
                          <div className="flex items-center space-x-1 bg-white/5 p-1 rounded-xl">
                            {['rose', 'emerald', 'amber'].map((col) => (
                              <button 
                                key={col}
                                onClick={() => setKeepColor(col)}
                                className={`w-5 h-5 rounded-full border ${keepColor === col ? 'border-white' : 'border-transparent'} ${col === 'rose' ? 'bg-pink-500' : col === 'emerald' ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            placeholder="Write note contents..." 
                            value={keepBody}
                            onChange={(e) => setKeepBody(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAddKeepNote(); }}
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl p-2.5 text-xs text-white focus:outline-none"
                          />
                          <button 
                            onClick={handleAddKeepNote}
                            className="px-5 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase"
                          >
                            Pin
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 8: CONTACTS */}
              {activeTab === 'contacts' && (
                <div className="space-y-8 text-left">
                  <header className="flex justify-between items-center">
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">Contacts Directory Index</h2>
                      <p className="text-zinc-400 text-xs">Maintain communication indexes, address lists, and query profile photos from Google People API.</p>
                    </div>
                    <input 
                      type="text" 
                      placeholder="Search contacts..." 
                      value={contactSearch}
                      onChange={(e) => setContactSearch(e.target.value)}
                      className="w-48 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white"
                    />
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Contact Creator Column */}
                    <div className="lg:col-span-5 bg-white/5 border border-white/5 rounded-3xl p-6 h-fit space-y-4">
                      <h3 className="text-sm font-black text-white tracking-tight uppercase tracking-wider text-pink-500">Create New Contact</h3>
                      <div className="space-y-3">
                        <input 
                          type="text" 
                          placeholder="Full Name" 
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none"
                        />
                        <input 
                          type="email" 
                          placeholder="Email Address" 
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none"
                        />
                        <input 
                          type="tel" 
                          placeholder="Phone Number" 
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none"
                        />
                        <button 
                          onClick={handleAddContact}
                          className="w-full py-3 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-pink-500/10"
                        >
                          Deploy Contact
                        </button>
                      </div>
                    </div>

                    {/* Contact Directory Cards */}
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto no-scrollbar">
                      {contacts
                        .filter(c => c.name.toLowerCase().includes(contactSearch.toLowerCase()) || c.email.toLowerCase().includes(contactSearch.toLowerCase()))
                        .map((c) => (
                          <div key={c.id} className="p-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 flex items-center space-x-4 text-left">
                            <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-800 border border-white/10 flex-shrink-0">
                              <img src={c.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(c.name)}`} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs font-black text-white truncate">{c.name}</h4>
                              <p className="text-[10px] text-zinc-400 truncate">{c.email}</p>
                              {c.phone && <p className="text-[9px] text-zinc-500 font-mono truncate mt-0.5">{c.phone}</p>}
                            </div>
                          </div>
                        ))}
                      {contacts.length === 0 && (
                        <div className="col-span-full p-12 text-center text-zinc-500 text-xs">No matching contacts linked inside your workspace index.</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 9: FIRESTORE AUDIT LOGS */}
              {activeTab === 'audit' && (
                <div className="space-y-8 text-left animate-in fade-in duration-300">
                  <header className="flex justify-between items-center">
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">Firestore Workspace Auditing</h2>
                      <p className="text-zinc-400 text-xs">Observe live transaction triggers executed from the frontend directly inside Cloud Firestore database.</p>
                    </div>
                    <button 
                      onClick={refreshAuditLogs}
                      className="px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white text-xs font-black uppercase rounded-xl tracking-wider shadow-lg shadow-pink-500/10"
                    >
                      Retrieve Live Feeds
                    </button>
                  </header>

                  <div className="space-y-4">
                    {logs.map((log) => (
                      <div key={log.id} className="p-5 bg-white/5 border border-white/5 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center text-left hover:border-white/10 transition-all gap-4">
                        <div className="flex items-start sm:items-center space-x-4">
                          <span className="text-[10px] font-black bg-pink-500/20 text-pink-400 border border-pink-500/20 px-3 py-1 rounded-xl uppercase tracking-widest flex items-center space-x-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span>
                            <span>{log.service}</span>
                          </span>
                          <div>
                            <h4 className="text-xs font-bold text-zinc-200">{log.action}</h4>
                            <p className="text-[9px] font-mono text-zinc-500 mt-1">TXID: {log.id}</p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-4 self-end sm:self-auto flex-shrink-0">
                          {log.targetUrl && (
                            <a 
                              href={log.targetUrl} 
                              target="_blank" 
                              rel="noreferrer"
                              className="text-[10px] text-pink-400 hover:text-pink-300 font-black flex items-center space-x-1"
                            >
                              <span>Inspect WebLink</span>
                              <i className="fas fa-chevron-right text-[8px]"></i>
                            </a>
                          )}
                          <span className="text-[10px] font-mono text-zinc-500">{new Date(log.timestamp).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                    {logs.length === 0 && (
                      <div className="p-16 border border-dashed border-white/10 rounded-3xl text-center text-zinc-500 text-xs">
                        No transactions registered inside Firestore database table. Make changes using any of the workspace tabs!
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WorkspaceView;
