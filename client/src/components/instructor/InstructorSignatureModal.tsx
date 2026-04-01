import { useState, useRef, useEffect, useCallback } from 'react';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import { registrationFormService, instructorService } from '../../services/api';
import Modal from '../common/Modal';
import Button from '../common/Button';
import SignatureCanvas from '../common/SignatureCanvas';
import { CheckCircle, AlertCircle, Download, Trash2 } from 'lucide-react';

interface InstructorSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
  signatureStatus?: RegistrationFormSignatureStatus;
  onSuccess: () => void;
}

export default function InstructorSignatureModal({
  isOpen,
  onClose,
  thesis,
  signatureStatus,
  onSuccess,
}: InstructorSignatureModalProps) {
  const signatureRef = useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [showSignatureCanvas, setShowSignatureCanvas] = useState(false);
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [savedSignatureUrl, setSavedSignatureUrl] = useState<string | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Fetch saved signature when modal opens
  useEffect(() => {
    if (!isOpen) {
      setShowSignatureCanvas(false);
      setSaveAsDefault(false);
      if (savedSignatureUrl) {
        URL.revokeObjectURL(savedSignatureUrl);
        setSavedSignatureUrl(null);
      }
      return;
    }

    // Only fetch if instructor hasn't signed yet
    if (!signatureStatus?.instructorSigned) {
      setLoadingSaved(true);
      instructorService
        .getSavedSignature()
        .then((blob) => {
          if (blob && blob.size > 0) {
            setSavedSignatureUrl(URL.createObjectURL(blob));
          }
        })
        .finally(() => setLoadingSaved(false));
    }
  }, [isOpen, signatureStatus?.instructorSigned]);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (savedSignatureUrl) {
        URL.revokeObjectURL(savedSignatureUrl);
      }
    };
  }, [savedSignatureUrl]);

  const handleUploadSignature = async () => {
    if (!signatureRef.current) return;

    if (signatureRef.current.isEmpty()) {
      return;
    }

    setLoading(true);
    try {
      const blob = await signatureRef.current.toBlob();

      // Save as default if checkbox is checked
      if (saveAsDefault) {
        await instructorService.saveSignature(blob);
      }

      await registrationFormService.uploadInstructorSignature(thesis.id, blob);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to upload signature:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUseSavedSignature = useCallback(async () => {
    if (!savedSignatureUrl) return;

    setLoading(true);
    try {
      const response = await fetch(savedSignatureUrl);
      const blob = await response.blob();
      await registrationFormService.uploadInstructorSignature(thesis.id, blob);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to upload saved signature:', error);
    } finally {
      setLoading(false);
    }
  }, [savedSignatureUrl, thesis.id, onSuccess, onClose]);

  const handleDeleteSignature = async () => {
    if (!confirm('Are you sure you want to delete your signature? You can re-sign later.')) {
      return;
    }

    setLoading(true);
    try {
      await registrationFormService.deleteInstructorSignature(thesis.id);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to delete signature:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadForm = async () => {
    setLoading(true);
    try {
      await registrationFormService.downloadFormWithSignatures(thesis.id);
    } catch (error) {
      console.error('Failed to download form:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr?: string | Date | null) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString();
  };

  const signatureRows = [
    {
      label: 'Student 1',
      signed: signatureStatus?.student1Signed,
      signedAt: signatureStatus?.student1SignedAt,
      show: true,
    },
    {
      label: 'Student 2',
      signed: signatureStatus?.student2Signed,
      signedAt: signatureStatus?.student2SignedAt,
      show: !!signatureStatus?.hasSecondStudent,
    },
    {
      label: 'Instructor',
      signed: signatureStatus?.instructorSigned,
      signedAt: signatureStatus?.instructorSignedAt,
      show: true,
      isYou: true,
    },
  ].filter(r => r.show);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sign Registration Form"
      size="lg"
    >
      <div className="space-y-5">
        {/* Thesis Info — inline metadata */}
        <div>
          <h3 className="text-sm font-semibold text-gray-900 leading-snug">
            {thesis.thesisTitle || 'Untitled'}
          </h3>
          <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
            <span className="text-gray-600 font-medium">{thesis.student1UserId}</span>
            <span>{thesis.student1Name}</span>
            {thesis.student2Id && (
              <>
                <span>·</span>
                <span className="text-gray-600 font-medium">{thesis.student2UserId}</span>
                <span>{thesis.student2Name}</span>
              </>
            )}
          </div>
        </div>

        {/* Signature Status — bordered section */}
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Signature Status</p>
          </div>
          <div className="divide-y divide-gray-100">
            {signatureRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between px-4 py-2.5">
                <div className="flex items-center gap-2">
                  {row.signed ? (
                    <CheckCircle className="h-3.5 w-3.5 text-green-600" strokeWidth={1.5} />
                  ) : (
                    <AlertCircle className={`h-3.5 w-3.5 ${row.isYou ? 'text-[#7C2946]' : 'text-gray-300'}`} strokeWidth={1.5} />
                  )}
                  <span className="text-sm text-gray-700">
                    {row.label}
                    {row.isYou && <span className="text-xs text-gray-400 ml-1">(you)</span>}
                  </span>
                </div>
                <span className={`text-xs font-medium ${row.signed ? 'text-green-600' : row.isYou ? 'text-[#7C2946]' : 'text-gray-400'}`}>
                  {row.signed ? formatDate(row.signedAt) || 'Signed' : row.isYou ? 'Required' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Area */}
        {signatureStatus?.instructorSigned ? (
          /* Already signed state */
          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadForm}
              disabled={loading}
            >
              <Download className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
              Download Form
            </Button>
            <button
              onClick={handleDeleteSignature}
              disabled={loading}
              className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
            >
              <span className="flex items-center gap-1">
                <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                Delete & Re-sign
              </span>
            </button>
          </div>
        ) : showSignatureCanvas ? (
          /* Signature canvas — draw new */
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Draw Your Signature</p>
              <SignatureCanvas ref={signatureRef} />
              <p className="text-xs text-gray-400 mt-1.5">
                Use your mouse or touchpad to draw your signature above.
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsDefault}
                onChange={(e) => setSaveAsDefault(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-[#7C2946] focus:ring-[#7C2946]"
              />
              <span className="text-xs text-gray-600">Save as my default signature</span>
            </label>
            <div className="flex items-center gap-3">
              <Button
                onClick={handleUploadSignature}
                disabled={loading}
                isLoading={loading}
                size="sm"
              >
                Save Signature
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShowSignatureCanvas(false);
                  setSaveAsDefault(false);
                }}
                disabled={loading}
                className="text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          /* Not yet signed — show options */
          <div className="space-y-4">
            {/* Saved signature preview */}
            {loadingSaved ? (
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#7C2946]"></div>
                Checking for saved signature...
              </div>
            ) : savedSignatureUrl ? (
              <div className="rounded-lg border border-gray-200 p-4 space-y-3">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Saved Signature</p>
                <div className="bg-white border border-gray-100 rounded-md p-2 flex items-center justify-center">
                  <img
                    src={savedSignatureUrl}
                    alt="Saved signature"
                    className="max-h-[60px] object-contain"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    onClick={handleUseSavedSignature}
                    disabled={loading}
                    isLoading={loading}
                  >
                    Use Saved Signature
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowSignatureCanvas(true)}
                    className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                  >
                    Draw New Instead
                  </button>
                </div>
              </div>
            ) : null}

            {/* Draw new / download unsigned */}
            {!savedSignatureUrl && !loadingSaved && (
              <div className="flex items-center gap-3">
                <Button
                  size="sm"
                  onClick={() => setShowSignatureCanvas(true)}
                >
                  Add Your Signature
                </Button>
                <button
                  onClick={async () => {
                    try {
                      await registrationFormService.downloadFormWithoutSignatures(thesis.id);
                    } catch (error) {
                      console.error('Failed to download form:', error);
                    }
                  }}
                  className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors flex items-center gap-1"
                >
                  <Download className="h-3 w-3" strokeWidth={1.5} />
                  Download Unsigned Form
                </button>
              </div>
            )}

            {/* Show download unsigned when saved signature exists too */}
            {savedSignatureUrl && (
              <button
                onClick={async () => {
                  try {
                    await registrationFormService.downloadFormWithoutSignatures(thesis.id);
                  } catch (error) {
                    console.error('Failed to download form:', error);
                  }
                }}
                className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors flex items-center gap-1"
              >
                <Download className="h-3 w-3" strokeWidth={1.5} />
                Download Unsigned Form
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
