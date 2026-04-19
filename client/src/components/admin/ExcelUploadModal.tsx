import React, { useState } from 'react';
import { courseEnrollmentService } from '../../services/api';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react';

interface ExcelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodId?: string;
}

export default function ExcelUploadModal({
  isOpen,
  onClose,
  periodId,
}: ExcelUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [courseType, setCourseType] = useState<'PRE_THESIS' | 'THESIS'>('PRE_THESIS');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError('');
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file first');
      return;
    }

    if (!periodId) {
      setError('No active period found. Please activate a period first.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await courseEnrollmentService.uploadExcel(periodId, courseType, file);
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setError('');
    setSuccess(false);
    onClose();
  };

  if (success) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Upload Complete">
        <div className="text-center py-6">
          <div className="w-12 h-12 bg-[#7C2946]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-[#7C2946]" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            EDUSoft Data Uploaded Successfully
          </h3>
          <p className="text-gray-600">
            The verification process has been started. You can check the results in the verification history.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Upload EDUSoft Excel File"
      size="lg"
    >
      <div className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Verification Type
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="courseType"
                value="PRE_THESIS"
                checked={courseType === 'PRE_THESIS'}
                onChange={() => setCourseType('PRE_THESIS')}
                className="text-[#7C2946]"
              />
              <span className="text-sm text-gray-700">Pre-Thesis</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="courseType"
                value="THESIS"
                checked={courseType === 'THESIS'}
                onChange={() => setCourseType('THESIS')}
                className="text-[#7C2946]"
              />
              <span className="text-sm text-gray-700">Thesis</span>
            </label>
          </div>
        </div>

        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-[#7C2946]/30 transition-colors">
          <FileSpreadsheet className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
            id="excel-upload"
          />
          <label
            htmlFor="excel-upload"
            className="cursor-pointer text-[#7C2946] hover:underline text-lg font-medium"
          >
            Click to select Excel file
          </label>
          <p className="text-sm text-gray-500 mt-2">
            Supports .xlsx and .xls files
          </p>
          {file && (
            <div className="mt-4 p-3 bg-[#7C2946]/10 rounded-md">
              <p className="text-sm text-[#7C2946] font-medium">
                Selected: {file.name}
              </p>
              <p className="text-xs text-gray-600">
                Size: {(file.size / 1024).toFixed(2)} KB
              </p>
            </div>
          )}
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <h4 className="font-medium text-yellow-800 mb-2">Important Notes</h4>
          <ul className="text-sm text-yellow-700 space-y-1">
            <li>- This file will be used to verify student eligibility</li>
            <li>- Ensure the file contains the latest data from EDUSoft</li>
            <li>- The verification process will run automatically after upload</li>
            <li>- Uploading a new file for the same period will replace previous results</li>
          </ul>
        </div>

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleUpload}
            isLoading={loading}
            disabled={!file || !periodId}
            className="flex items-center space-x-1"
          >
            <Upload className="h-4 w-4" />
            <span>Upload & Process</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
