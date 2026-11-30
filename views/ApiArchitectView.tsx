
import React, { useState, useEffect, useRef } from 'react';
import { generateApiArchitecture } from '../services/geminiService';
import { saveToVault, getFromVault } from '../services/storageService';
import { AppView } from '../types';

const STACKS = [
  { id: 'nodejs', label: 'Node.js/Express', icon: 'fab fa-node-js' },
  { id: 'python', label: 'Python/FastAPI', icon: 'fab fa-python' },
  { id: 'go', label: 'Go/Gin', icon: 'fab fa-golang' }
];

interface ApiArchitectViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const ApiArchitectView: React.FC<ApiArchitectViewProps> = ({ onViewChange, onPlaySound }) => {
  const [prompt, setPrompt] = useState('');
  const [selectedStack, setSelectedStack] = useState(STACKS[0]);
  const [loading, setLoading] = useState(false);
  const [projectCode, setProjectCode] = useState<string | null>(null);
  const [swaggerSpec, setSwaggerSpec] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'code' | 'docs' | 'sandbox'>('code');
  const [history, setHistory] = useState<any[]>([]);
  const [sandboxResponse, setSandboxResponse] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    const data = await getFromVault('little_ai_api_vault');
    if (data) setHistory(data);
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    onPlaySound?.('click');
    setLoading(true);
    setProjectCode(null);
    setSwaggerSpec(null);
    setSandboxResponse(null);

    try {
      const result = await generateApiArchitecture(prompt, selectedStack.label);
      setProjectCode(result.code);
      setSwaggerSpec(result.swagger);
      setSandboxResponse(result.mockResponse);

      const newEntry = { 
        id: Date.now().toString(), 
        prompt, 
        code: result.code, 
        swagger: result.swagger, 
        mock: result.mockResponse, 
        stack: selectedStack.label, 
        timestamp: Date.now() 
      };
      const updatedHistory = [newEntry, ...history].slice(0, 15);
      setHistory(updatedHistory);
      await saveToVault('little_ai_api_vault', updatedHistory);

    } catch (e) {
      console.error(e);
      alert("API Masla: Little Ai architecture failed. This often happens due to an invalid API key or connection timeout.");
    } finally {
      setLoading(false);
    }
  };

  const loadBnaBlueprint = () => {
    onPlaySound?.('click');
    const bnaPrompt = "BNA (Brain Neural Architecture) Project: Production RESTful API for Users, Data records, and Settings with OpenAPI 3.0 specification.";
    setPrompt(bnaPrompt);

    const bnaCode = `// BNA (Brain Neural Architecture) Project RESTful API
// Express.js Implementation with Users, Data & Settings Resources

import express from 'express';
const router = express.Router();

// --- BNA USERS RESOURCE ---
// GET /api/bna/users - List users with query filters
router.get('/users', async (req, res) => {
  const { search, role, status, limit = 20, offset = 0 } = req.query;
  // Query users from database with pagination and filters
  res.json({ total: 3, offset: Number(offset), limit: Number(limit), users: [/* users array */] });
});

// POST /api/bna/users - Register new user
router.post('/users', async (req, res) => {
  const { name, email, role = 'viewer', status = 'active', metadata } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email required' });
  const newUser = { id: 'bna_usr_' + Date.now(), name, email, role, status, metadata, createdAt: new Date().toISOString() };
  res.status(201).json({ message: 'User created successfully', user: newUser });
});

// GET /api/bna/users/:id - Fetch single user
router.get('/users/:id', async (req, res) => {
  const { id } = req.params;
  res.json({ user: { id, name: 'Azan Tariq', email: 'azan@littleai.internal', role: 'admin', status: 'active' } });
});

// PUT /api/bna/users/:id - Update user fields
router.put('/users/:id', async (req, res) => {
  res.json({ message: 'User updated successfully', user: { id: req.params.id, ...req.body } });
});

// DELETE /api/bna/users/:id - Remove user
router.delete('/users/:id', async (req, res) => {
  res.json({ message: 'User deleted successfully', deletedId: req.params.id });
});

// --- BNA DATA RESOURCE ---
// GET /api/bna/data - Retrieve data records
router.get('/data', async (req, res) => {
  const { category, status, limit = 20 } = req.query;
  res.json({ total: 3, data: [/* data payload records */] });
});

// POST /api/bna/data - Insert new telemetry/data payload
router.post('/data', async (req, res) => {
  const { title, category, status = 'published', payload } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'Title and category required' });
  const newRecord = { id: 'bna_rec_' + Date.now(), title, category, status, payload, updatedAt: new Date().toISOString() };
  res.status(201).json({ message: 'Data record created', record: newRecord });
});

// GET /api/bna/data/:id - Get data by ID
router.get('/data/:id', async (req, res) => {
  res.json({ record: { id: req.params.id, title: 'Neural Model Telemetry', category: 'telemetry' } });
});

// PUT /api/bna/data/:id - Update data item
router.put('/data/:id', async (req, res) => {
  res.json({ message: 'Data record updated', record: { id: req.params.id, ...req.body } });
});

// DELETE /api/bna/data/:id - Delete data record
router.delete('/data/:id', async (req, res) => {
  res.json({ message: 'Data record deleted', deletedId: req.params.id });
});

// --- BNA SETTINGS RESOURCE ---
// GET /api/bna/settings - Read application settings
router.get('/settings', async (req, res) => {
  res.json({
    settings: {
      id: 'bna_global_config',
      environment: 'production',
      syncIntervalSeconds: 300,
      notificationChannels: ['email', 'webhook', 'in_app'],
      maintenanceMode: false,
      rateLimitPerMinute: 1200,
      features: { autoScaling: true, realTimeGrounding: true, auditLogging: true }
    }
  });
});

// PUT /api/bna/settings - Update application settings
router.put('/settings', async (req, res) => {
  res.json({ message: 'Settings updated successfully', settings: req.body });
});

export default router;`;

    const bnaSwagger = JSON.stringify({
      openapi: "3.0.0",
      info: {
        title: "BNA Project RESTful API",
        version: "3.0.0",
        description: "Primary RESTful endpoints for Brain Neural Architecture (BNA) managing users, telemetry data, and global configuration."
      },
      servers: [{ url: "/api/bna", description: "Primary BNA API Server" }],
      paths: {
        "/users": {
          get: {
            summary: "List users",
            parameters: [
              { name: "role", in: "query", schema: { type: "string" } },
              { name: "status", in: "query", schema: { type: "string" } },
              { name: "search", in: "query", schema: { type: "string" } }
            ],
            responses: { 200: { description: "Users list retrieved successfully" } }
          },
          post: {
            summary: "Create a user",
            requestBody: {
              required: true,
              content: { "application/json": { schema: { type: "object", properties: { name: { type: "string" }, email: { type: "string" }, role: { type: "string" } } } } }
            },
            responses: { 201: { description: "User created" } }
          }
        },
        "/data": {
          get: {
            summary: "List data telemetry records",
            parameters: [{ name: "category", in: "query", schema: { type: "string" } }],
            responses: { 200: { description: "Data items list" } }
          },
          post: {
            summary: "Submit new data payload",
            responses: { 201: { description: "Record stored" } }
          }
        },
        "/settings": {
          get: { summary: "Get BNA system settings", responses: { 200: { description: "Current settings configuration" } } },
          put: { summary: "Update BNA system settings", responses: { 200: { description: "Updated settings" } } }
        }
      }
    }, null, 2);

    const bnaMock = JSON.stringify({
      status: "success",
      project: "BNA Project",
      endpointsAvailable: [
        { method: "GET", path: "/api/bna/users", description: "Fetch list of registered users" },
        { method: "POST", path: "/api/bna/users", description: "Register a new user" },
        { method: "GET", path: "/api/bna/users/:id", description: "Retrieve user by ID" },
        { method: "PUT", path: "/api/bna/users/:id", description: "Update user profile and roles" },
        { method: "DELETE", path: "/api/bna/users/:id", description: "Remove user from database" },
        { method: "GET", path: "/api/bna/data", description: "List data telemetry & model records" },
        { method: "POST", path: "/api/bna/data", description: "Submit new data record" },
        { method: "GET", path: "/api/bna/data/:id", description: "Retrieve data record by ID" },
        { method: "PUT", path: "/api/bna/data/:id", description: "Update data record payload" },
        { method: "DELETE", path: "/api/bna/data/:id", description: "Delete data record" },
        { method: "GET", path: "/api/bna/settings", description: "Get global system configuration" },
        { method: "PUT", path: "/api/bna/settings", description: "Update system settings and feature toggles" }
      ],
      sampleUserResponse: {
        id: "bna_usr_001",
        name: "Azan Tariq",
        email: "azan@littleai.internal",
        role: "admin",
        status: "active"
      }
    }, null, 2);

    setProjectCode(bnaCode);
    setSwaggerSpec(bnaSwagger);
    setSandboxResponse(bnaMock);
  };

  return (
    <div className="h-full w-full bg-transparent overflow-y-auto md:overflow-hidden flex flex-col font-sans p-3 sm:p-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 px-2 sm:px-4 pt-2">
        <div className="flex items-center space-x-3 sm:space-x-4">
          <button 
            onClick={() => { onPlaySound?.('click'); onViewChange(AppView.CHAT); }}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white transition-all backdrop-blur-xl group shrink-0"
            title="Back to Chat"
          >
            <i className="fas fa-chevron-left text-[10px] group-hover:-translate-x-0.5 transition-transform"></i>
            <span className="text-xs font-bold">Back</span>
          </button>

          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-emerald-400 shadow-lg backdrop-blur-3xl shrink-0">
             <i className="fas fa-server text-lg sm:text-xl"></i>
          </div>
          <div>
            <h2 className="text-xl sm:text-3xl font-black text-white tracking-tighter">API Architect v3.0</h2>
            <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest">Universal Backend Synthesis Engine</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1 backdrop-blur-3xl">
            {STACKS.map(stack => (
              <button 
                key={stack.id}
                onClick={() => { onPlaySound?.('click'); setSelectedStack(stack); }}
                className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center space-x-2 ${selectedStack.id === stack.id ? 'bg-emerald-500 text-white shadow-xl' : 'text-gray-500 hover:text-white'}`}
              >
                <i className={stack.icon}></i>
                <span>{stack.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex gap-8 min-h-0">
        <div className="w-[400px] shrink-0 flex flex-col space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 space-y-8 backdrop-blur-3xl shadow-2xl flex flex-col">
            <div className="space-y-3">
              <div className="flex items-center justify-between px-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">API Specification Prompt</label>
                <button
                  type="button"
                  onClick={loadBnaBlueprint}
                  className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-[9px] font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                  title="Load production BNA Project RESTful API Blueprint"
                >
                  <i className="fas fa-brain text-[9px]"></i>
                  <span>Load BNA Blueprint</span>
                </button>
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your API... or click 'Load BNA Blueprint' above."
                className="w-full bg-transparent border border-white/10 rounded-2xl p-6 text-white text-sm focus:outline-none focus:border-white/20 h-48 resize-none font-medium placeholder:text-gray-600"
              />
            </div>
            
            <button 
              onClick={handleGenerate} 
              disabled={loading || !prompt.trim()}
              className="w-full bg-emerald-600/10 hover:bg-emerald-600 text-emerald-500 hover:text-white font-black py-5 rounded-2xl transition-all border border-emerald-500/20 shadow-2xl uppercase tracking-[0.3em] text-[10px] flex items-center justify-center space-x-4 backdrop-blur-3xl"
            >
              {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-microchip"></i>}
              <span>{loading ? 'Synthesizing...' : 'Build Little Ai API'}</span>
            </button>
          </div>

          <div className="flex-1 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 overflow-hidden backdrop-blur-3xl shadow-2xl flex flex-col">
            <h3 className="text-[10px] font-black text-gray-700 uppercase tracking-widest mb-6">Little Ai Project Vault</h3>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 pr-2">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center opacity-10 text-center">
                   <i className="fas fa-server text-4xl mb-3"></i>
                   <p className="text-[9px] font-black uppercase tracking-widest">No API Nodes Synthesized</p>
                </div>
              ) : (
                history.map((entry) => (
                  <button key={entry.id} onClick={() => { onPlaySound?.('click'); setProjectCode(entry.code); setSwaggerSpec(entry.swagger); setSandboxResponse(entry.mock); setPrompt(entry.prompt); }} className="w-full text-left p-5 rounded-2xl bg-white/5 border border-white/5 hover:border-white/20 transition-all group backdrop-blur-lg">
                     <p className="text-[11px] text-gray-300 font-bold truncate group-hover:text-emerald-500 transition-colors">{entry.prompt}</p>
                     <div className="flex items-center justify-between mt-2">
                       <p className="text-[8px] text-gray-700 font-black uppercase tracking-widest">{new Date(entry.timestamp).toLocaleDateString()}</p>
                       <span className="text-[8px] font-black uppercase text-emerald-500">{entry.stack}</span>
                     </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

         <div className="flex-1 flex flex-col bg-white/5 border border-white/10 rounded-[3rem] overflow-hidden relative shadow-4xl backdrop-blur-3xl">
            <div className="h-14 bg-black/40 border-b border-white/5 flex items-center justify-between px-6 sm:px-8">
               <div className="flex space-x-6 sm:space-x-8">
                  <button onClick={() => setActiveTab('code')} className={`text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'code' ? 'text-emerald-500' : 'text-gray-600 hover:text-white'}`}>Source Code</button>
                  <button 
                    onClick={() => {
                      setActiveTab('docs');
                      if (!swaggerSpec) {
                        fetch('/api/openapi.json')
                          .then(r => r.json())
                          .then(spec => setSwaggerSpec(JSON.stringify(spec, null, 2)))
                          .catch(() => {});
                      }
                    }} 
                    className={`text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'docs' ? 'text-emerald-500' : 'text-gray-600 hover:text-white'}`}
                  >
                    OpenAPI Specs
                  </button>
                  <button onClick={() => setActiveTab('sandbox')} className={`text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'sandbox' ? 'text-emerald-500' : 'text-gray-600 hover:text-white'}`}>Mock Sandbox</button>
               </div>
               <div className="flex items-center space-x-3">
                  <a
                    href="/api/docs"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-bold transition-all shadow-sm"
                    title="Open live interactive Swagger UI in a new tab"
                  >
                    <i className="fas fa-external-link-alt text-[8px]"></i>
                    <span>Live Swagger UI</span>
                  </a>
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"></div>
                    <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">v3.2 Live</span>
                  </div>
               </div>
            </div>

           <div className="flex-1 overflow-auto p-12 custom-scrollbar">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center space-y-6">
                   <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                   <p className="text-[10px] font-black text-gray-600 uppercase tracking-[0.4em]">Compiling Logic Architecture...</p>
                </div>
              ) : (projectCode || (activeTab === 'docs' && swaggerSpec)) ? (
                <div className="animate-in fade-in zoom-in duration-500 h-full">
                   {activeTab === 'code' && (
                     <pre className="text-sm font-mono text-emerald-100/90 leading-relaxed whitespace-pre-wrap selection:bg-emerald-500/20">
                        {projectCode}
                     </pre>
                   )}
                   {activeTab === 'docs' && (
                     <pre className="text-sm font-mono text-blue-300/90 leading-relaxed whitespace-pre-wrap selection:bg-blue-500/20">
                        {swaggerSpec}
                     </pre>
                   )}
                   {activeTab === 'sandbox' && (
                     <div className="space-y-8">
                        <div className="flex items-center space-x-4">
                           <div className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-[10px] font-black rounded-lg uppercase">GET</div>
                           <p className="text-[12px] font-mono text-gray-400">/api/v1/resource</p>
                        </div>
                        <div className="bg-black/40 p-8 rounded-[2rem] border border-white/5 font-mono text-xs text-emerald-400 leading-relaxed overflow-hidden">
                           <div className="mb-4 text-gray-600 uppercase tracking-widest text-[8px]">Sample JSON Response</div>
                           {sandboxResponse}
                        </div>
                        <p className="text-[10px] font-black text-gray-700 uppercase tracking-widest italic">Note: This is a Little Ai simulation of the backend response.</p>
                     </div>
                   )}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-10 space-y-8">
                   <i className="fas fa-terminal text-[10rem]"></i>
                   <div className="space-y-2">
                     <p className="text-2xl font-black uppercase tracking-tighter">Awaiting Directive</p>
                     <p className="text-xs uppercase tracking-[0.4em] font-black">Specify an API for cross-platform backend synthesis</p>
                   </div>
                </div>
              )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default ApiArchitectView;
