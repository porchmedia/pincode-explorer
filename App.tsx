
import React, { useState, useMemo, useEffect } from 'react';
import { DigitColumn } from './components/DigitColumn';
import { ResultsPanel } from './components/ResultsPanel';
import { FileUploader } from './components/FileUploader';
import { DocumentPanel } from './components/DocumentPanel';
import { DocumentPreviewModal } from './components/DocumentPreviewModal'; 
import { PincodeState, DIGIT_LABELS, AnalyzedDocument, PincodeRecord } from './types';
import { MANUAL_RECORDS } from './constants';
import { 
  getMatrixFromState, 
  generateCartesianProduct, 
  filterDataByState, 
  calculateStats,
  checkPincodeMatch,
  parsePincodeCsv
} from './utils/pincodeLogic';
import { processFile } from './utils/pdfProcessor';
import { Box, RotateCcw, Layers, FileSearch } from 'lucide-react';

const INITIAL_STATE: PincodeState = {
  0: [], 1: [], 2: [], 3: [], 4: [], 5: []
};

// Helper to format bytes
const formatSize = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const App: React.FC = () => {
  const [state, setState] = useState<PincodeState>(INITIAL_STATE);
  const [documents, setDocuments] = useState<AnalyzedDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<AnalyzedDocument | null>(null); // Modal State
  
  // Master data state - loaded from CSV
  const [pincodeData, setPincodeData] = useState<PincodeRecord[]>(MANUAL_RECORDS);

  // Load CSV on mount
  useEffect(() => {
    fetch('justpincode.csv')
      .then(response => {
        if (!response.ok) {
            throw new Error("Network response was not ok");
        }
        return response.text();
      })
      .then(text => {
         const parsed = parsePincodeCsv(text);
         if (parsed.length > 0) {
             // Combine manual records with CSV records
             setPincodeData(prev => [...prev, ...parsed]);
         }
      })
      .catch(err => console.log("CSV Load Error (dev mode maybe):", err));
  }, []);

  const handleColumnChange = (index: number, digits: string[]) => {
    setState((prev) => ({
      ...prev,
      [index]: digits,
    }));
  };

  const handleReset = () => {
    setState(INITIAL_STATE);
  };

  // --- File Handling (Real Processing) ---
  const handleFilesSelected = async (files: File[]) => {
    // 1. Create placeholder entries immediately
    const newPlaceholders: AnalyzedDocument[] = files.map(f => ({
      id: Math.random().toString(36).substr(2, 9),
      fileName: f.name,
      fileSize: formatSize(f.size),
      status: 'scanning',
      extractedPincodes: [],
      matches: [],
      pageCount: 0,
      isMatch: false,
      uploadTimestamp: Date.now()
    }));

    setDocuments(prev => [...newPlaceholders, ...prev]);

    // 2. Process each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const placeholderId = newPlaceholders[i].id;

      try {
        // Use generic Utility to process any file type client-side
        const result = await processFile(file);
        
        setDocuments(currentDocs => 
          currentDocs.map(d => {
            if (d.id === placeholderId) {
              // Check if any found pincode matches current filter state
              const hasFilterMatch = result.extractedPincodes?.some(pin => 
                checkPincodeMatch(pin, state)
              ) ?? false;

              return {
                ...d,
                ...result,
                status: 'ready',
                isMatch: hasFilterMatch
              } as AnalyzedDocument;
            }
            return d;
          })
        );
      } catch (error) {
        console.error("Error processing file", error);
        setDocuments(currentDocs => 
          currentDocs.map(d => d.id === placeholderId ? { ...d, status: 'error' } : d)
        );
      }
    }
  };

  // --- Effects ---

  // Whenever the Matrix State changes, re-evaluate matches for existing documents
  useEffect(() => {
    setDocuments(prevDocs => 
      prevDocs.map(doc => {
        if (doc.status !== 'ready') return doc;
        
        // Check if ANY of the extracted pincodes in this document match the new filter
        const hasMatch = doc.extractedPincodes.some(pin => checkPincodeMatch(pin, state));
        
        return {
          ...doc,
          isMatch: hasMatch
        };
      })
    );
  }, [state]);


  // --- Computations ---
  const { patterns, matchingData, stats } = useMemo(() => {
    const matrix = getMatrixFromState(state);
    const generatedPatterns = generateCartesianProduct(matrix);
    const totalCombos = calculateStats(generatedPatterns);
    const filteredData = filterDataByState(state, pincodeData);

    return {
      patterns: generatedPatterns,
      matchingData: filteredData,
      stats: totalCombos
    };
  }, [state, pincodeData]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 md:mb-8">
          <div className="w-full md:w-auto">
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
              <Box className="text-indigo-600 shrink-0" size={32} />
              <span>Pincode Matrix</span>
            </h1>
            <p className="text-slate-500 mt-1 text-sm md:text-lg leading-snug">
              Filter postal data & analyze files via pincode patterns.
            </p>
          </div>
          
          <div className="flex items-stretch gap-3 w-full md:w-auto">
             <div className="bg-white px-4 py-2 rounded-lg border border-slate-200 shadow-sm flex-1 md:text-right flex flex-col justify-center">
                <p className="text-[10px] text-slate-400 uppercase font-bold leading-tight">Theoretical Range</p>
                <p className="text-lg md:text-xl font-mono font-bold text-slate-800 leading-tight">{stats.toLocaleString()}</p>
             </div>
             <button 
              onClick={handleReset}
              className="px-4 py-2 text-slate-500 bg-white hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 hover:border-red-100 shadow-sm transition-all flex items-center justify-center"
              title="Reset All Selections"
              aria-label="Reset Selection"
             >
               <RotateCcw size={20} />
             </button>
          </div>
        </header>

        {/* Selector Matrix: Mobile Horizontal Scroll / Desktop Grid */}
        <section className="bg-white md:p-6 rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="hidden md:flex items-center gap-2 mb-4 text-slate-400 text-xs uppercase font-bold tracking-widest px-6 pt-6 md:px-0 md:pt-0">
            <Layers size={14} /> Input Anchor (Pincode Matrix)
          </div>
          
          {/* Mobile Label */}
          <div className="md:hidden px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
             <span className="text-xs font-bold uppercase text-slate-500 flex items-center gap-2">
               <Layers size={14} /> Pincode Matrix
             </span>
             <span className="text-[10px] text-slate-400 italic">Swipe to edit digits &rarr;</span>
          </div>

          {/* Mobile: Scrollable, Desktop: Grid */}
          <div className="
            flex overflow-x-auto snap-x gap-3 p-4 
            md:grid md:grid-cols-3 lg:grid-cols-6 md:gap-4 md:overflow-visible md:p-0
            custom-scrollbar
          ">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="snap-center shrink-0 first:pl-0 last:pr-0">
                <DigitColumn
                  index={idx}
                  label={DIGIT_LABELS[idx]}
                  selectedDigits={state[idx as keyof PincodeState]}
                  onChange={(digits) => handleColumnChange(idx, digits)}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left: Database Matches (Existing) */}
          <section className="lg:col-span-7 space-y-4">
            <ResultsPanel patterns={patterns} matches={matchingData} />
          </section>

          {/* Right: Document Analysis (New) */}
          <section className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs uppercase font-bold tracking-widest px-1">
               <FileSearch size={14} /> File Analysis
            </div>
            
            <FileUploader onFilesSelected={handleFilesSelected} />
            
            <DocumentPanel 
              documents={documents}
              filterState={state}
              onClear={() => setDocuments([])}
              onPreview={(doc) => setSelectedDoc(doc)} 
            />
          </section>

        </div>
      </div>
      
      {/* Trace/View Modal */}
      <DocumentPreviewModal 
        document={selectedDoc} 
        filterState={state}
        onClose={() => setSelectedDoc(null)} 
      />
    </div>
  );
};

export default App;