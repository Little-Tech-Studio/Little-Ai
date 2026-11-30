
import React, { useState, useEffect } from 'react';
import { generateFlowchart } from '../services/geminiService';
import { AppView } from '../types';
import { ViewHeader } from '../components/ViewShell';
import { ORCHESTRATED_FLOWCHART_KEY } from '../services/orchestratorService';

interface FlowNode {
  id: string;
  label: string;
  type: 'start' | 'process' | 'decision' | 'end';
}

interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

interface FlowData {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

interface FlowchartViewProps {
  onViewChange: (view: AppView) => void;
  onPlaySound?: (type: 'click' | 'settings' | 'scroll' | 'outside') => void;
}

const FlowchartView: React.FC<FlowchartViewProps> = ({ onViewChange, onPlaySound }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [flowData, setFlowData] = useState<FlowData | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ORCHESTRATED_FLOWCHART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.flowData?.nodes) {
          setFlowData(parsed.flowData);
          if (parsed.prompt) setInput(parsed.prompt);
        }
      }
    } catch {}
  }, []);

  const handleGenerate = async () => {
    if (!input.trim() || loading) return;
    onPlaySound?.('click');
    setLoading(true);
    setFlowData(null);

    try {
      const data = await generateFlowchart(input);
      setFlowData(data);
    } catch (e: any) {
      console.error(e);
      alert(e?.message || "Failed to build flowchart. Try a simpler description.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full w-full bg-transparent overflow-auto custom-scrollbar p-4 sm:p-6 lg:p-8 relative">
      
      
      <div className="max-w-5xl mx-auto space-y-6 pb-20">
        
        {/* Header */}
        <ViewHeader icon="fa-diagram-project" title="AI Flowchart" subtitle="Visualize complex logic and business processes instantly with AI." actions={<button onClick={() => onViewChange(AppView.CHAT)} className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 flex items-center space-x-2 transition-all cursor-pointer"><i className="fas fa-chevron-left text-[10px]"></i><span>Back</span></button>} />

        {/* Input Zone */}
        <div className="max-w-3xl mx-auto">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-yellow-600/20 to-orange-600/20 rounded-3xl blur opacity-25 group-focus-within:opacity-100 transition duration-1000"></div>
            <div className="relative flex flex-col bg-[#0f0f0f] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-4">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe a process: e.g., 'How a customer orders coffee', 'The software deployment pipeline', 'Decision tree for loan approval'..."
                className="w-full bg-transparent border-none text-white focus:outline-none text-lg placeholder:text-gray-700 min-h-[120px] resize-none"
              />
              <div className="flex justify-end">
                <button
                  onClick={handleGenerate}
                  disabled={loading || !input.trim()}
                  className="bg-yellow-600 hover:bg-yellow-500 disabled:bg-gray-800 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] transition-all flex items-center space-x-3 shadow-xl shadow-yellow-900/10"
                >
                  {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-project-diagram"></i>}
                  <span>{loading ? 'Synthesizing Flow...' : 'Generate Flowchart'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Display Canvas */}
        <div className="bg-[#0a0a0a]/50 border border-white/5 rounded-[4rem] min-h-[600px] p-20 overflow-auto custom-scrollbar flex flex-col items-center shadow-inner relative">
           <div className="absolute inset-0 bg-grid opacity-[0.03]"></div>
           
           {loading ? (
             <div className="flex flex-col items-center justify-center space-y-6 self-center h-full relative z-10">
               <div className="w-12 h-12 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
               <p className="text-[10px] font-black text-gray-600 uppercase tracking-[0.4em]">Logic Engine Processing...</p>
             </div>
           ) : flowData ? (
             <div className="w-full relative z-10 animate-in fade-in slide-in-from-top-10 duration-700 flex flex-col items-center space-y-12">
                {flowData.nodes.map((node, i) => {
                  const nodeEdges = flowData.edges.filter(e => e.from === node.id);
                  return (
                    <div key={node.id} className="flex flex-col items-center w-full">
                       <div className={`px-8 py-4 border-2 transition-all shadow-2xl text-center min-w-[180px] relative ${
                         node.type === 'start' || node.type === 'end'
                         ? 'rounded-full bg-yellow-600/10 border-yellow-500 text-yellow-400 font-black'
                         : node.type === 'decision'
                         ? 'rotate-45 w-40 h-40 flex items-center justify-center bg-orange-600/10 border-orange-500 text-orange-400 font-bold'
                         : 'rounded-xl bg-white/5 border-white/20 text-gray-300 font-semibold'
                       }`}>
                         <span className={node.type === 'decision' ? '-rotate-45' : ''}>{node.label}</span>
                       </div>
                       
                       {nodeEdges.length > 0 && (
                         <div className="w-full flex justify-center mt-8 relative">
                            {nodeEdges.map((edge, edgeIdx) => (
                              <div key={edgeIdx} className="flex flex-col items-center mx-12">
                                <div className="h-10 w-[2px] bg-white/10 relative">
                                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 border-l-4 border-r-4 border-t-8 border-l-transparent border-r-transparent border-t-white/20"></div>
                                  {edge.label && (
                                    <span className="absolute -right-12 top-1/2 -translate-y-1/2 text-[9px] font-black text-gray-600 uppercase tracking-widest bg-black px-1">{edge.label}</span>
                                  )}
                                </div>
                              </div>
                            ))}
                         </div>
                       )}
                    </div>
                  );
                })}
             </div>
           ) : (
             <div className="flex flex-col items-center justify-center text-center opacity-10 space-y-6 h-full self-center">
                <i className="fas fa-layer-group text-9xl"></i>
                <p className="text-xs font-black uppercase tracking-[0.3em]">Awaiting Process Extraction</p>
             </div>
           )}
        </div>

        <div className="text-center">
           <p className="text-[10px] text-gray-800 font-bold uppercase tracking-[0.5em]">Little Ai Logic Synthesis Protocol • Little.AI</p>
        </div>

      </div>
    </div>
  );
};

export default FlowchartView;
