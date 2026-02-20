import { useState, useRef } from 'react';
import { Upload, Github, X, FileText, Loader2 } from 'lucide-react';
import { SubmissionType } from '../../types';
import { useUploadReport, useAddRepository } from '../../hooks/useThesis';

interface SubmissionFormProps {
  thesisId: string;
  phase: 1 | 2;
  onSuccess?: () => void;
  disabled?: boolean;
}

export default function SubmissionForm({
  thesisId,
  phase,
  onSuccess,
  disabled = false,
}: SubmissionFormProps) {
  const [type, setType] = useState<SubmissionType>('REPORT');
  const [file, setFile] = useState<File | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [repoName, setRepoName] = useState('');
  const [description, setDescription] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadReport = useUploadReport();
  const addRepository = useAddRepository();

  const isLoading = uploadReport.isPending || addRepository.isPending;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
      ];
      if (!allowedTypes.includes(selectedFile.type)) {
        alert('Only PDF and DOCX files are allowed');
        return;
      }
      // Validate file size (50MB)
      if (selectedFile.size > 50 * 1024 * 1024) {
        alert('File size must be less than 50MB');
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || isLoading) return;

    try {
      if (type === 'REPORT' && file) {
        await uploadReport.mutateAsync({
          thesisId,
          file,
          phase,
          description: description || undefined,
        });
      } else if (type === 'REPOSITORY' && repoUrl) {
        await addRepository.mutateAsync({
          thesisId,
          phase,
          repositoryUrl: repoUrl,
          repositoryName: repoName || undefined,
          description: description || undefined,
        });
      }

      // Reset form
      setFile(null);
      setRepoUrl('');
      setRepoName('');
      setDescription('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      onSuccess?.();
    } catch (error) {
      // Error handled by API service
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Submission type selector */}
      <div className="flex space-x-3">
        <button
          type="button"
          onClick={() => setType('REPORT')}
          disabled={disabled || isLoading}
          className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            type === 'REPORT'
              ? 'bg-[#7C2946] text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          } ${disabled || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Report
        </button>
        <button
          type="button"
          onClick={() => setType('REPOSITORY')}
          disabled={disabled || isLoading}
          className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            type === 'REPOSITORY'
              ? 'bg-[#7C2946] text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          } ${disabled || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Github className="w-4 h-4 mr-2" />
          Add Repository
        </button>
      </div>

      {/* Form fields based on type */}
      {type === 'REPORT' ? (
        <div className="space-y-3">
          {/* File input */}
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
              file ? 'border-green-300 bg-green-50' : 'border-gray-300 hover:border-gray-400'
            } ${disabled || isLoading ? 'opacity-50' : ''}`}
          >
            {file ? (
              <div className="flex items-center justify-center space-x-3">
                <FileText className="w-8 h-8 text-green-600" />
                <div className="text-left">
                  <p className="font-medium text-gray-900">{file.name}</p>
                  <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                    }
                  }}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="w-5 h-5 text-gray-400" strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600 mb-1">
                  Drag and drop your file here, or{' '}
                  <label className="text-[#7C2946] cursor-pointer hover:underline">
                    browse
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.doc"
                      onChange={handleFileChange}
                      disabled={disabled || isLoading}
                      className="hidden"
                    />
                  </label>
                </p>
                <p className="text-sm text-gray-400">PDF or DOCX (max 50MB)</p>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Repository URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Repository URL <span className="text-red-500">*</span>
            </label>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/username/repository"
              disabled={disabled || isLoading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] disabled:opacity-50"
            />
          </div>

          {/* Repository Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Display Name (optional)
            </label>
            <input
              type="text"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              placeholder="e.g., Main Project Repository"
              disabled={disabled || isLoading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] disabled:opacity-50"
            />
          </div>
        </div>
      )}

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description (optional)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add a description for this submission..."
          disabled={disabled || isLoading}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] disabled:opacity-50"
          rows={3}
        />
      </div>

      {/* Submit button */}
      <button
        type="submit"
        disabled={
          disabled ||
          isLoading ||
          (type === 'REPORT' && !file) ||
          (type === 'REPOSITORY' && !repoUrl)
        }
        className="w-full px-4 py-2.5 bg-[#7C2946] text-white rounded-lg font-medium hover:bg-[#6a2039] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Submitting...
          </>
        ) : (
          'Submit'
        )}
      </button>
    </form>
  );
}

