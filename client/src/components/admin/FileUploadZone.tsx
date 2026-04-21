import React, { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, X, AlertCircle, CheckCircle } from 'lucide-react';
import Button from '../common/Button';

interface FileUploadZoneProps {
  onUpload: (file: File) => Promise<void> | void;
  onUploadSuccess?: () => void;
  isUploading?: boolean;
  accept?: string;
  maxSizeMB?: number;
}

/**
 * File Upload Zone Component
 * Drag-and-drop file upload with validation
 */
export default function FileUploadZone({
  onUpload,
  onUploadSuccess,
  isUploading = false,
  accept = '.xlsx,.xls',
  maxSizeMB = 10,
}: FileUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validateFile = (file: File): string | null => {
    // Check file type
    const allowedTypes = accept.split(',').map((type) => type.trim());
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();

    if (!allowedTypes.includes(fileExtension)) {
      return `Invalid file type. Please upload ${accept} files only.`;
    }

    // Check file size
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return `File size exceeds ${maxSizeMB}MB limit.`;
    }

    return null;
  };

  const handleFile = (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setSelectedFile(null);
      return;
    }

    setError(null);
    setSelectedFile(file);
  };

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFile(files[0]);
    }
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleUpload = async () => {
    if (selectedFile) {
      await onUpload(selectedFile);
      setSelectedFile(null);
      setError(null);
      onUploadSuccess?.();
    }
  };

  const handleClear = () => {
    setSelectedFile(null);
    setError(null);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6 flex flex-col h-full w-full min-w-0 overflow-hidden">
      <h3 className="text-sm font-medium text-gray-900 mb-4">Upload Excel File</h3>

      {/* Upload Zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors flex flex-col items-center justify-center min-h-[160px] overflow-hidden ${
          isDragging
            ? 'border-[#7C2946] bg-purple-50'
            : error
            ? 'border-red-300 bg-red-50'
            : selectedFile
            ? 'border-green-300 bg-green-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <input
          type="file"
          id="file-upload"
          accept={accept}
          onChange={handleFileInput}
          disabled={isUploading}
          className="hidden"
        />

        {!selectedFile && !error && (
          <>
            <Upload
              className={`h-12 w-12 mx-auto mb-3 ${
                isDragging ? 'text-[#7C2946]' : 'text-gray-400'
              }`}
              strokeWidth={1.5}
            />
            <p className="text-sm text-gray-600 mb-1">
              Drag and drop your Excel file here, or{' '}
              <label htmlFor="file-upload" className="text-[#7C2946] hover:underline cursor-pointer">
                browse
              </label>
            </p>
            <p className="text-xs text-gray-500">
              Accepts {accept} (max {maxSizeMB}MB)
            </p>
          </>
        )}

        {selectedFile && !error && (
          <div className="flex items-center justify-center space-x-3 max-w-full min-w-0">
            <CheckCircle className="h-8 w-8 text-[#7C2946] flex-shrink-0" strokeWidth={1.5} />
            <div className="text-left min-w-0">
              <div className="flex items-center space-x-2 min-w-0">
                <FileSpreadsheet className="h-4 w-4 text-gray-600 flex-shrink-0" strokeWidth={1.5} />
                <span className="text-sm font-medium text-gray-900 truncate" title={selectedFile.name}>{selectedFile.name}</span>
                <button
                  onClick={handleClear}
                  disabled={isUploading}
                  className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start justify-center space-x-3">
            <AlertCircle className="h-8 w-8 text-red-600 flex-shrink-0" strokeWidth={1.5} />
            <div className="text-left">
              <p className="text-sm font-medium text-red-800">Upload Failed</p>
              <p className="text-xs text-red-600 mt-1">{error}</p>
              <button
                onClick={handleClear}
                className="text-xs text-red-700 hover:underline mt-2"
              >
                Try again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Upload Button - always reserve space to prevent layout shift */}
      <div className={`mt-4 flex justify-end ${selectedFile && !error ? 'visible' : 'invisible'}`}>
        <Button onClick={handleUpload} isLoading={isUploading} disabled={isUploading || !selectedFile}>
          Upload File
        </Button>
      </div>
    </div>
  );
}
