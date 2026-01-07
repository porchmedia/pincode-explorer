
import React, { useState } from 'react';
import { PincodeRecord } from '../types';
import { List, MapPin, Download, AlertCircle } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

interface ResultsPanelProps {
  patterns: string[];
  matches: PincodeRecord[];
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({ patterns, matches }) => {
  const [activeTab, setActiveTab] = useState<'patterns' | 'matches'>('matches');

  // Chart Data Logic: Group matches by State
  const chartData = React.useMemo(() => {
    const groups: Record<string, number> = {};
    matches.forEach(m => {
      groups[m.state] = (groups[m.state] || 0) + 1;
    });
    return Object.entries(groups)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8); // Top 8 states
  }, [matches]);

  const COLORS = ['#4f46e5', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#64748b', '#94a3b8'];

  // Pagination logic to prevent rendering thousands of rows at once
  const displayPatterns = patterns.slice(0, 1000); 
  const hasMorePatterns = patterns.length > 1000;
  
  const displayMatches = matches.slice(0, 200);
  const hasMoreMatches = matches.length > 200;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[450px] md:h-[600px]">
      
      {/* Header Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50">
        <button
          onClick={() => setActiveTab('matches')}
          className={`flex-1 py-3 md:py-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'matches'
              ? 'bg-white text-indigo-600 border-t-2 border-t-indigo-600 border-x border-x-slate-100 -mb-px z-10'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
          }`}
        >
          <MapPin size={16} />
          <span className="hidden xs:inline">Matches</span>
          <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full text-xs">{matches.length.toLocaleString()}</span>
        </button>
        <button
          onClick={() => setActiveTab('patterns')}
          className={`flex-1 py-3 md:py-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'patterns'
              ? 'bg-white text-fuchsia-600 border-t-2 border-t-fuchsia-600 border-x border-x-slate-100 -mb-px z-10'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
          }`}
        >
          <List size={16} />
          <span className="hidden xs:inline">Patterns</span>
          <span className="bg-fuchsia-100 text-fuchsia-700 px-2 py-0.5 rounded-full text-xs">{patterns.length > 999 ? '999+' : patterns.length.toLocaleString()}</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden relative bg-white">
        
        {/* MATCHES TAB */}
        {activeTab === 'matches' && (
          <div className="h-full flex flex-col">
             {matches.length === 0 ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                 <AlertCircle size={40} className="mb-4 opacity-50" />
                 <p className="text-base md:text-lg font-medium">No matching data found</p>
                 <p className="text-xs md:text-sm">Try adjusting your digit selection.</p>
               </div>
             ) : (
               <div className="flex h-full">
                  {/* Table Section */}
                  <div className="flex-1 flex flex-col border-r border-slate-100">
                    {hasMoreMatches && (
                      <div className="bg-amber-50 px-4 py-2 text-xs text-amber-700 border-b border-amber-100 text-center font-medium">
                        Showing top 200 matches. Export to see all {matches.length.toLocaleString()} records.
                      </div>
                    )}
                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-sm text-left whitespace-nowrap">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 z-10 shadow-sm">
                          <tr>
                            <th className="px-4 py-3 font-medium">Pincode</th>
                            <th className="px-4 py-3 font-medium">Place</th>
                            <th className="px-4 py-3 font-medium hidden sm:table-cell">District</th>
                            <th className="px-4 py-3 font-medium hidden md:table-cell">State</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {displayMatches.map((record, idx) => (
                            <tr key={record.pincode + idx} className="hover:bg-indigo-50/30 transition-colors">
                              <td className="px-4 py-3 font-mono font-bold text-indigo-600">{record.pincode}</td>
                              <td className="px-4 py-3 text-slate-700" title={record.placeName}>
                                <div className="truncate max-w-[200px]">{record.placeName}</div>
                                <div className="sm:hidden text-[10px] text-slate-400">{record.district}, {record.state}</div>
                              </td>
                              <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">{record.district}</td>
                              <td className="px-4 py-3 text-slate-500 hidden md:table-cell">{record.state}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {hasMoreMatches && (
                        <div className="p-4 text-center text-slate-400 text-xs italic">
                          ... and {matches.length - 200} more matches
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Chart Section (Desktop Only) */}
                  <div className="hidden lg:block w-80 bg-slate-50/50 p-4 border-l border-slate-200 overflow-y-auto custom-scrollbar">
                    <h4 className="text-xs font-bold uppercase text-slate-500 mb-4">Distribution by State</h4>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip 
                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2 mt-4">
                      {chartData.map((entry, index) => (
                        <div key={entry.name} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                            <span className="text-slate-600 truncate max-w-[120px]">{entry.name}</span>
                          </div>
                          <span className="font-bold text-slate-800">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
               </div>
             )}
          </div>
        )}

        {/* PATTERNS TAB */}
        {activeTab === 'patterns' && (
          <div className="h-full flex flex-col">
            <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-100">
              <span className="text-xs text-slate-500">
                Showing {Math.min(patterns.length, 1000).toLocaleString()} of {patterns.length.toLocaleString()}
              </span>
              <button className="flex items-center gap-1 text-xs text-indigo-600 font-medium hover:underline">
                <Download size={12} /> <span className="hidden xs:inline">Export CSV</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 md:gap-3">
                {displayPatterns.map((pat, idx) => (
                  <div key={idx} className="font-mono text-center py-2 bg-slate-100 rounded text-slate-700 text-xs md:text-sm border border-slate-200">
                    {pat}
                  </div>
                ))}
              </div>
              {hasMorePatterns && (
                <div className="text-center py-8 text-slate-400 italic text-xs">
                  ... {patterns.length - 1000} more patterns hidden
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
