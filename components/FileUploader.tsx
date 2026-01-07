import React, { useCallback } from 'react';
import { UploadCloud, FileUp, FileType } from 'lucide-react';

interface FileUploaderProps {
  onFilesSelected: (files: File[]) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFilesSelected }) => {
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(Array.from(e.dataTransfer.files));
    }
  }, [onFilesSelected]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files));
    }
  };

  return (
    <div 
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      className="
        border-2 border-dashed border-indigo-200 bg-indigo-50/50 
        rounded-xl p-6 md:p-8 text-center 
        hover:bg-indigo-50 hover:border-indigo-300 transition-all 
        cursor-pointer group relative overflow-hidden
        active:scale-[0.98] touch-manipulation
      "
    >
      <input 
        type="file" 
        multiple 
        // Accepting all requested formats
        accept=".pdf,.txt,.jpg,.jpeg,.png,.csv,.docx,.xlsx,.xls,.mp4,.zip,.pptx,.json,.geojson,.html,.htm,.glb" 
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        onChange={handleFileInput}
      />
      
      <div className="flex flex-col items-center justify-center gap-2 md:gap-3 pointer-events-none">
        <div className="p-3 bg-white rounded-full shadow-sm text-indigo-600 group-hover:scale-110 transition-transform duration-300">
          <UploadCloud size={24} className="md:w-7 md:h-7" />
        </div>
        <div>
          <h4 className="text-indigo-900 font-semibold text-sm md:text-base">
            <span className="md:hidden">Tap to upload files</span>
            <span className="hidden md:inline">Click or Drag files here</span>
          </h4>
          <p className="text-indigo-500/80 text-xs md:text-sm mt-1 hidden xs:block px-4">
            Supports PDF, Office, Images, CSV, JSON, Video & more
          </p>
        </div>
      </div>
    </div>
  );
};