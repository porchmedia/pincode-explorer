import React from 'react';
import { AnalyzedDocument, PincodeState } from '../types';
import { checkPincodeMatch } from '../utils/pincodeLogic';
import { 
  FileText, CheckCircle2, XCircle, Loader2, FileSearch, Trash2, Eye, 
  FileImage, FileVideo, FileSpreadsheet, FileCode, FileArchive, Box as BoxIcon, FileType
} from 'lucide-react';

interface DocumentPanelProps {
  documents: AnalyzedDocument[];
  filterState: PincodeState;
  onClear: () => void;
  onPreview: (doc: AnalyzedDocument) => void;
}

const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase();
  
  switch(ext) {
    case 'pdf': return <FileText size={20} />;
    case 'jpg': 
    case 'jpeg':
    case 'png': 
    case 'gif': return <FileImage size={20} />;
    case 'mp4':
    case 'mov':
    case 'avi': return <FileVideo size={20} />;
    case 'csv':
    case 'xlsx':
    case 'xls': return <FileSpreadsheet size={20} />;
    case 'json':
    case 'geojson':
    case 'html':
    case 'htm':
    case 'txt': return <FileCode size={20} />;
    case 'zip':
    case 'rar': return <FileArchive size={20} />;
    case 'glb':
    case 'gltf': return <BoxIcon size={20} />;
    case 'docx':
    case 'doc':
    case 'pptx':
    case 'ppt': return <FileType size={20} />;
    default: return <FileText size={20} />;
  }
};

export const DocumentPanel: React.FC<DocumentPanelProps> = ({ documents, filterState, onClear, onPreview }) => {
  // Calculate stats based on current filter
  const matchingDocsCount = documents.filter(d => {
    if (d.status !== 'ready') return false;
    return d.extractedPincodes.some(pin => checkPincodeMatch(pin, filterState));
  }).length;
  
  const scanningCount = documents.filter(d => d.status === 'scanning').length;

  if (documents.length === 0) {
    return (
      <div className="h-[300px] md:h-[400px] flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center">
        <FileSearch size={40} className="mb-4 opacity-20" />
        <p className="font-medium text-base">No files uploaded</p>
        <p className="text-xs md:text-sm mt-1">Upload PDF, Office, Images or Text files</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden h-[450px] md:h-[600px] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-800 text-sm md:text-base">Analysis</h3>
          <span className="bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full text-xs font-bold">
            {documents.length}
          </span>
        </div>
        {scanningCount > 0 ? (
            <span className="text-xs flex items-center gap-1 text-indigo-600 font-medium">
                <Loader2 size={12} className="animate-spin" /> Processing...
            </span>
        ) : (
            <button onClick={onClear} className="text-xs text-slate-400 hover:text-red-500 flex items-center gap-1 transition-colors p-1">
                <Trash2 size={14} /> <span className="hidden xs:inline">Clear All</span>
            </button>
        )}
      </div>

      {/* Stats Bar */}
      <div className="flex divide-x divide-slate-100 border-b border-slate-100">
        <div className="flex-1 py-2 text-center bg-emerald-50/30">
            <span className="block text-[10px] text-emerald-600 uppercase font-bold">Matches</span>
            <span className="text-lg font-bold text-emerald-700">{matchingDocsCount}</span>
        </div>
        <div className="flex-1 py-2 text-center">
            <span className="block text-[10px] text-slate-400 uppercase font-bold">No Match</span>
            <span className="text-lg font-bold text-slate-400">{documents.length - matchingDocsCount - scanningCount}</span>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-2">
        {documents.map((doc) => {
            const isScanning = doc.status === 'scanning';
            
            // Calculate specific matches for this doc against current filter
            const totalFound = doc.extractedPincodes?.length || 0;
            const relevantCount = !isScanning 
                ? doc.extractedPincodes.filter(pin => checkPincodeMatch(pin, filterState)).length
                : 0;
            
            const isMatch = relevantCount > 0;

            return (
                <div 
                    key={doc.id}
                    className={`
                        group relative flex items-start gap-3 p-3 rounded-xl border transition-all duration-300
                        ${isScanning ? 'bg-white border-slate-200 opacity-80' : ''}
                        ${!isScanning && isMatch ? 'bg-emerald-50/50 border-emerald-200 shadow-sm hover:shadow-md' : ''}
                        ${!isScanning && !isMatch ? 'bg-slate-50 border-slate-100 opacity-60 grayscale-[0.5]' : ''}
                    `}
                >
                    {/* Icon */}
                    <div className={`
                        p-2 rounded-lg flex-shrink-0
                        ${isMatch ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-500'}
                    `}>
                        {getFileIcon(doc.fileName)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                            <h4 className="text-sm font-semibold text-slate-800 truncate" title={doc.fileName}>
                                {doc.fileName}
                            </h4>
                            {isScanning ? (
                                <Loader2 size={16} className="text-indigo-500 animate-spin shrink-0" />
                            ) : isMatch ? (
                                <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                                    <CheckCircle2 size={10} /> MATCH
                                </div>
                            ) : (
                                <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-200 px-2 py-0.5 rounded-full shrink-0">
                                    <XCircle size={10} /> SKIP
                                </div>
                            )}
                        </div>
                        
                        <div className="mt-1 text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1 items-center">
                            <span>{doc.fileSize}</span>
                            
                            {!isScanning && (
                                <span className={`font-mono font-medium px-1 rounded border 
                                    ${isMatch 
                                        ? 'text-emerald-700 bg-emerald-100/50 border-emerald-100' 
                                        : 'text-slate-500 bg-white/50 border-slate-100'}
                                `}>
                                    {relevantCount} / {totalFound} codes
                                </span>
                            )}

                            {isScanning && (
                                <span className="text-indigo-400 animate-pulse">Scanning...</span>
                            )}
                        </div>
                    </div>

                    {/* Preview Action - Available for all finished files */}
                    {!isScanning && (
                       <button 
                         onClick={() => onPreview(doc)}
                         className="absolute right-2 bottom-2 p-1.5 text-indigo-600 bg-indigo-50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-indigo-100"
                         title="View File"
                       >
                         <Eye size={16} />
                       </button>
                    )}
                </div>
            );
        })}
      </div>
    </div>
  );
};