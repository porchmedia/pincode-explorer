
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { X, FileText, ZoomIn, ZoomOut, Filter, ArrowDownCircle, ArrowUpCircle, Target, Loader2, Image as ImageIcon, Video, FileType, Table as TableIcon } from 'lucide-react';
import { AnalyzedDocument, PincodeMatch, PincodeState } from '../types';
import { checkPincodeMatch } from '../utils/pincodeLogic';
import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';

// Ensure worker is set
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

interface DocumentPreviewModalProps {
  document: AnalyzedDocument | null;
  filterState: PincodeState;
  onClose: () => void;
}

// Helper to check if a cell string contains a matching pincode
const cellContainsMatch = (cellValue: any, filterState: PincodeState): boolean => {
  if (!cellValue) return false;
  const str = String(cellValue);
  // Find potential pincodes (6 digits, allowing optional space in middle)
  // This regex matches 6 digit numbers that are word boundaries
  const potentials = str.match(/\b[1-9]\d{2}\s?\d{3}\b/g);
  
  if (!potentials) return false;
  
  // Check if ANY of the found pincodes match the current matrix state
  return potentials.some(pin => checkPincodeMatch(pin, filterState));
};

// --- Sub-Component: Individual PDF Page ---
interface PDFPageProps {
  pageNumber: number;
  pdfDoc: any;
  scale: number;
  matches: PincodeMatch[];
  filterState: PincodeState;
  onVisibilityChange: (pageNum: number, ratio: number) => void;
}

const PDFPage: React.FC<PDFPageProps> = ({ pageNumber, pdfDoc, scale, matches, filterState, onVisibilityChange }) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [isRendered, setIsRendered] = useState(false);
  const [pageHeight, setPageHeight] = useState<number>(800);
  const [pageWidth, setPageWidth] = useState<number>(600);
  const [pageMatches, setPageMatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  const renderTaskRef = useRef<any>(null);
  const textLayerTaskRef = useRef<any>(null);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            onVisibilityChange(pageNumber, entry.intersectionRatio);
            if (!isRendered && !isLoading) {
              renderPageContent();
            }
          }
        });
      },
      { threshold: [0.1, 0.5, 0.8], rootMargin: "200px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [isRendered, isLoading, pageNumber, onVisibilityChange]);

  useEffect(() => {
    if (isRendered) {
      renderPageContent();
    }
  }, [scale]);

  useEffect(() => {
    return () => {
      if (renderTaskRef.current) renderTaskRef.current.cancel();
      if (textLayerTaskRef.current) textLayerTaskRef.current.cancel();
    };
  }, []);

  const renderPageContent = async () => {
    if (!pdfDoc || !canvasRef.current || !textLayerRef.current) return;
    
    if (renderTaskRef.current) {
      try { await renderTaskRef.current.cancel(); } catch(e) {}
    }
    if (textLayerTaskRef.current) {
       try { await textLayerTaskRef.current.cancel(); } catch(e) {}
    }

    setIsLoading(true);

    try {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale });

      setPageWidth(viewport.width);
      setPageHeight(viewport.height);
      
      const canvas = canvasRef.current!;
      const context = canvas.getContext('2d')!;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const textLayerDiv = textLayerRef.current!;
      textLayerDiv.style.height = `${viewport.height}px`;
      textLayerDiv.style.width = `${viewport.width}px`;
      textLayerDiv.innerHTML = '';

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };
      renderTaskRef.current = page.render(renderContext);
      await renderTaskRef.current.promise;

      const textContent = await page.getTextContent();
      textLayerTaskRef.current = (pdfjsLib as any).renderTextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport: viewport,
        textDivs: []
      });
      await textLayerTaskRef.current.promise;

      const currentMatches = matches.filter(m => {
        return m.page === pageNumber && checkPincodeMatch(m.pincode, filterState);
      });

      const transformedMatches = currentMatches.map(match => {
        const [rX, rY, rW, rH] = match.rect;
        const rectArray = [rX, rY, rX + rW, rY + rH];
        const viewRect = viewport.convertToViewportRectangle(rectArray);
        
        const x1 = Math.min(viewRect[0], viewRect[2]);
        const x2 = Math.max(viewRect[0], viewRect[2]);
        const y1 = Math.min(viewRect[1], viewRect[3]);
        const y2 = Math.max(viewRect[1], viewRect[3]);

        return {
          ...match,
          style: {
            left: x1,
            top: y1,
            width: x2 - x1,
            height: y2 - y1
          }
        };
      });

      setPageMatches(transformedMatches);
      setIsRendered(true);
    } catch (error: any) {
      if (error.name !== 'RenderingCancelledException') {
        console.error(`Error rendering page ${pageNumber}`, error);
      }
    } finally {
      setIsLoading(false);
      renderTaskRef.current = null;
      textLayerTaskRef.current = null;
    }
  };

  return (
    <div 
      id={`page-${pageNumber}`}
      ref={viewportRef}
      className="relative bg-white shadow-md mb-6 mx-auto transition-all duration-200 origin-top"
      style={{ width: pageWidth, height: pageHeight }}
    >
      {!isRendered && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50 text-slate-400 text-sm">
            <div className="flex flex-col items-center gap-2">
               <Loader2 className="animate-spin" size={24} />
               <span>Page {pageNumber}</span>
            </div>
        </div>
      )}
      
      <canvas ref={canvasRef} className="block" />
      <div ref={textLayerRef} className="textLayer" />

      {pageMatches.map((match: any, idx) => (
         <div 
            key={idx}
            className="absolute border-2 border-red-500 bg-red-500/20 cursor-help group z-10 hover:bg-red-500/40 transition-colors"
            style={match.style}
            title={`Pincode: ${match.pincode}`}
         >
            <div className="absolute -top-7 left-0 bg-red-600 text-white text-[10px] px-2 py-1 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap font-mono z-20 pointer-events-none">
                {match.pincode}
            </div>
         </div>
      ))}

      <div className="absolute bottom-2 right-2 text-[10px] text-slate-300 select-none pointer-events-none font-mono">
        {pageNumber}
      </div>
    </div>
  );
};

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({ document, filterState, onClose }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [scale, setScale] = useState(1.0);
  const [activePage, setActivePage] = useState(1);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [excelData, setExcelData] = useState<{sheetNames: string[], sheets: {[key: string]: any[][]}} | null>(null);
  const [activeSheet, setActiveSheet] = useState<string>('');
  
  const visibilityMap = useRef<Map<number, number>>(new Map());

  // Determine File Type
  const fileType = useMemo(() => {
    if (!document) return 'unknown';
    const name = document.fileName.toLowerCase();
    if (name.endsWith('.pdf')) return 'pdf';
    if (name.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/)) return 'image';
    if (name.match(/\.(mp4|webm|ogg|mov)$/)) return 'video';
    if (name.match(/\.(txt|csv|json|xml|html|htm|js|ts|css|md)$/)) return 'text';
    if (name.match(/\.(xls|xlsx)$/)) return 'excel';
    return 'other';
  }, [document]);

  // Setup Matches
  const matchingPages = useMemo(() => {
    if (!document?.matches) return [];
    const pagesWithMatches = new Set<number>();
    document.matches.forEach(m => {
      if (checkPincodeMatch(m.pincode, filterState)) {
        pagesWithMatches.add(m.page);
      }
    });
    return Array.from(pagesWithMatches).sort((a, b) => a - b);
  }, [document, filterState]);

  // Load Content
  useEffect(() => {
    if (!document?.fileData) return;

    // Clear previous
    setPdfDoc(null);
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    setObjectUrl(null);
    setTextContent(null);
    setExcelData(null);
    setScale(1.0);

    const blob = new Blob([document.fileData]);

    if (fileType === 'pdf') {
      const loadingTask = pdfjsLib.getDocument(document.fileData.slice(0));
      loadingTask.promise.then((pdf) => {
        setPdfDoc(pdf);
        setActivePage(1);
        visibilityMap.current.clear();
      });
    } else if (fileType === 'image' || fileType === 'video') {
      const url = URL.createObjectURL(blob);
      setObjectUrl(url);
    } else if (fileType === 'text') {
      const reader = new FileReader();
      reader.onload = (e) => {
        setTextContent(e.target?.result as string);
      };
      reader.readAsText(blob);
    } else if (fileType === 'excel') {
      const workbook = XLSX.read(document.fileData, { type: 'array' });
      const sheets: {[key: string]: any[][]} = {};
      workbook.SheetNames.forEach(name => {
        sheets[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 });
      });
      setExcelData({
        sheetNames: workbook.SheetNames,
        sheets
      });
      if (workbook.SheetNames.length > 0) {
        setActiveSheet(workbook.SheetNames[0]);
      }
    }
  }, [document, fileType]);

  const handlePageVisibility = useCallback((pageNum: number, ratio: number) => {
    visibilityMap.current.set(pageNum, ratio);
    let maxRatio = 0;
    let bestPage = pageNum;
    visibilityMap.current.forEach((r, p) => {
        if (r > maxRatio) {
            maxRatio = r;
            bestPage = p;
        }
    });
    if (maxRatio > 0.1) setActivePage(bestPage);
  }, []);

  const scrollToPage = (pageNum: number) => {
    const el = window.document.getElementById(`page-${pageNum}`);
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActivePage(pageNum); 
    }
  };

  const jumpToNextMatch = () => {
    const next = matchingPages.find(p => p > activePage);
    if (next) scrollToPage(next);
    else if (matchingPages.length > 0) scrollToPage(matchingPages[0]);
  };

  const jumpToPrevMatch = () => {
    const prev = [...matchingPages].reverse().find(p => p < activePage);
    if (prev) scrollToPage(prev);
    else if (matchingPages.length > 0) scrollToPage(matchingPages[matchingPages.length - 1]);
  };

  const currentMatchIndex = matchingPages.indexOf(activePage);
  
  if (!document) return null;

  // --- Render Content Body ---
  const renderContent = () => {
    switch (fileType) {
      case 'pdf':
        return (
          <div className="py-8 min-h-full flex flex-col items-center">
             {pdfDoc ? Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).map((pageNum) => (
                <PDFPage 
                    key={pageNum}
                    pageNumber={pageNum}
                    pdfDoc={pdfDoc}
                    scale={scale}
                    matches={document.matches}
                    filterState={filterState}
                    onVisibilityChange={handlePageVisibility}
                />
             )) : (
               <div className="flex items-center justify-center h-64 text-slate-400">
                  <Loader2 className="animate-spin mr-2" /> Loading PDF...
               </div>
             )}
          </div>
        );
      case 'image':
        return (
          <div className="flex items-center justify-center min-h-full p-8 bg-slate-900/50">
            <img 
              src={objectUrl || ''} 
              alt="Preview" 
              className="max-w-full shadow-2xl transition-transform duration-200"
              style={{ transform: `scale(${scale})` }}
            />
          </div>
        );
      case 'video':
        return (
           <div className="flex items-center justify-center min-h-full p-8 bg-black">
             <video 
               src={objectUrl || ''} 
               controls 
               className="max-w-full max-h-[80vh] shadow-2xl" 
             />
           </div>
        );
      case 'text':
        return (
           <div className="p-8 bg-white min-h-full">
              <pre className="font-mono text-sm text-slate-700 whitespace-pre-wrap break-words border p-4 rounded bg-slate-50">
                 {textContent}
              </pre>
           </div>
        );
      case 'excel':
        if (!excelData) return <div className="p-10 text-center"><Loader2 className="animate-spin inline" /> Loading Spreadsheet...</div>;
        return (
          <div className="flex flex-col h-full bg-white">
            {/* Sheet Tabs */}
            <div className="flex gap-1 bg-slate-100 p-2 border-b border-slate-200 overflow-x-auto shrink-0">
              {excelData.sheetNames.map(sheet => (
                <button
                  key={sheet}
                  onClick={() => setActiveSheet(sheet)}
                  className={`px-4 py-2 text-sm rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
                    activeSheet === sheet 
                      ? 'bg-white border-indigo-500 text-indigo-700 font-medium shadow-sm' 
                      : 'bg-slate-100 border-transparent text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {sheet}
                </button>
              ))}
            </div>
            
            {/* Table View */}
            <div className="flex-1 overflow-auto p-4">
              <div className="inline-block min-w-full align-middle">
                <table className="min-w-full border-collapse border border-slate-200 text-xs md:text-sm">
                  <tbody>
                    {excelData.sheets[activeSheet]?.map((row, rowIndex) => (
                      <tr key={rowIndex} className={rowIndex === 0 ? "bg-slate-50 font-semibold sticky top-0 z-10 shadow-sm" : "hover:bg-slate-50"}>
                        {row.map((cell, cellIndex) => {
                          const isMatch = cellContainsMatch(cell, filterState);
                          return (
                            <td 
                              key={cellIndex} 
                              className={`
                                border border-slate-200 px-3 py-2 whitespace-nowrap 
                                ${isMatch 
                                  ? 'bg-yellow-100 text-yellow-900 font-bold border-yellow-300 ring-1 ring-inset ring-yellow-300' 
                                  : 'text-slate-700'}
                              `}
                            >
                              {cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(!excelData.sheets[activeSheet] || excelData.sheets[activeSheet].length === 0) && (
                   <div className="p-8 text-center text-slate-400 italic">Empty Sheet</div>
                )}
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 p-10 text-center">
             <div className="bg-slate-100 p-6 rounded-full mb-4">
                <FileType size={64} className="text-slate-400" />
             </div>
             <h3 className="text-xl font-bold text-slate-700 mb-2">Preview not available</h3>
             <p className="max-w-md">
               We cannot preview <strong>{document.fileName.split('.').pop()?.toUpperCase()}</strong> files directly in the browser. 
             </p>
             <p className="mt-2 text-sm text-slate-400">
                However, analysis has been performed on the filename metadata.
             </p>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-slate-200/50 rounded-xl shadow-2xl w-full max-w-6xl flex flex-col overflow-hidden h-[90vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col border-b border-slate-300 bg-white shrink-0 z-20 shadow-sm">
            <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg shrink-0">
                       {fileType === 'pdf' ? <FileText size={20} /> :
                        fileType === 'image' ? <ImageIcon size={20} /> :
                        fileType === 'video' ? <Video size={20} /> : 
                        fileType === 'excel' ? <TableIcon size={20} /> : <FileType size={20} />}
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 text-sm md:text-base truncate">
                            {document.fileName}
                        </h3>
                        {fileType === 'pdf' && (
                           <p className="text-xs text-slate-500">
                              Page <span className="font-mono font-bold text-slate-700">{activePage}</span> of {pdfDoc?.numPages || '--'}
                           </p>
                        )}
                    </div>
                </div>
                
                <div className="flex items-center gap-2">
                    {(fileType === 'pdf' || fileType === 'image') && (
                      <div className="hidden md:flex bg-slate-100 p-1 rounded-lg mr-2 border border-slate-200">
                          <button onClick={() => setScale(s => Math.max(0.5, s - 0.2))} className="p-1.5 hover:bg-white hover:shadow-sm rounded text-slate-600 transition-all"><ZoomOut size={16}/></button>
                          <span className="px-2 text-xs flex items-center text-slate-600 font-mono w-[45px] justify-center">{Math.round(scale * 100)}%</span>
                          <button onClick={() => setScale(s => Math.min(3.0, s + 0.2))} className="p-1.5 hover:bg-white hover:shadow-sm rounded text-slate-600 transition-all"><ZoomIn size={16}/></button>
                      </div>
                    )}

                    <div className="w-px h-6 bg-slate-200 mx-2"></div>

                    <button 
                        onClick={onClose}
                        className="p-2 hover:bg-red-50 hover:text-red-600 rounded-full text-slate-400 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>
            </div>

            {/* Match Navigation for PDF */}
            {fileType === 'pdf' && matchingPages.length > 0 && (
                <div className="bg-amber-50 border-t border-amber-100 px-4 py-2 flex items-center justify-between md:justify-center gap-4 shadow-inner">
                    <div className="flex items-center gap-2 text-amber-800 text-xs md:text-sm font-medium">
                        <Target size={16} />
                        <span>
                           {currentMatchIndex !== -1 
                             ? <span className="font-bold">Match {currentMatchIndex + 1} of {matchingPages.length}</span>
                             : <span>{matchingPages.length} pages have matches</span>
                           }
                        </span>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={jumpToPrevMatch}
                            className="flex items-center gap-1 px-3 py-1.5 bg-white border border-amber-200 text-amber-700 rounded-md text-xs font-semibold hover:bg-amber-100 hover:border-amber-300 shadow-sm transition-all"
                        >
                           <ArrowUpCircle size={14} /> Prev
                        </button>
                        <button 
                            onClick={jumpToNextMatch}
                            className="flex items-center gap-1 px-3 py-1.5 bg-amber-600 border border-amber-600 text-white rounded-md text-xs font-semibold hover:bg-amber-700 hover:shadow-md transition-all"
                        >
                           Next <ArrowDownCircle size={14} />
                        </button>
                    </div>
                </div>
            )}
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden bg-slate-200/80 relative scroll-smooth" ref={containerRef}>
            {renderContent()}
        </div>

        {/* Footer */}
        <div className="p-2 bg-white border-t border-slate-200 text-center shrink-0 text-[10px] text-slate-400 flex justify-center items-center gap-4 uppercase tracking-wide font-bold z-20">
          <span className="flex items-center gap-2">
             <Filter size={10} />
             Filtered by Matrix
          </span>
          {fileType === 'pdf' && (
            <span className="flex items-center gap-2">
               <div className="w-2 h-2 border border-red-500 bg-red-500/20 inline-block rounded-sm"></div>
               Matching Pincode
            </span>
          )}
          {fileType === 'excel' && (
            <span className="flex items-center gap-2">
               <div className="w-2 h-2 border border-yellow-300 bg-yellow-100 inline-block rounded-sm"></div>
               Matching Cell
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
