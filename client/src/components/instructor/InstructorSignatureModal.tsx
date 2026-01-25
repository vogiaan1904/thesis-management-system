import { useState, useRef, useEffect } from 'react';
import { Thesis } from '../../types';
import { registrationFormService } from '../../services/api';
import Modal from '../common/Modal';
import Button from '../common/Button';
import SignatureCanvas from '../common/SignatureCanvas';
import { FileText, User, Users, CheckCircle, AlertCircle, Download } from 'lucide-react';
import toast from 'react-hot-toast';

interface InstructorSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
  signatureStatus?: {
    studentSigned: boolean;
    instructorSigned: boolean;
    studentSignedAt?: Date | string | null;
    instructorSignedAt?: Date | string | null;
    bothSigned: boolean;
  };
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

  useEffect(() => {
    if (!isOpen) {
      setShowSignatureCanvas(false);
    }
  }, [isOpen]);

  const handleUploadSignature = async () => {
    if (!signatureRef.current) return;
    if (!thesis.registrationId) {
      toast.error('Registration ID not available');
      return;
    }

    if (signatureRef.current.isEmpty()) {
      toast.error('Please draw your signature first');
      return;
    }

    setLoading(true);
    try {
      const blob = await signatureRef.current.toBlob();
      await registrationFormService.uploadInstructorSignature(thesis.registrationId, blob);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to upload signature:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSignature = async () => {
    if (!thesis.registrationId) {
      toast.error('Registration ID not available');
      return;
    }
    if (!confirm('Are you sure you want to delete your signature? You can re-sign later.')) {
      return;
    }

    setLoading(true);
    try {
      await registrationFormService.deleteInstructorSignature(thesis.registrationId);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to delete signature:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadForm = async () => {
    if (!thesis.registrationId) {
      toast.error('Registration ID not available');
      return;
    }
    setLoading(true);
    try {
      await registrationFormService.downloadFormWithSignatures(thesis.registrationId);
    } catch (error) {
      console.error('Failed to download form:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sign Registration Form"
      size="2xl"
    >
      <div className="space-y-6">
        {/* Thesis Info */}
        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
          <div className="space-y-3">
            {/* Student */}
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-gray-700">Student</p>
                <p className="text-base text-gray-900">{thesis.registration?.student?.fullName}</p>
                <p className="text-sm text-gray-600">{thesis.registration?.student?.userId}</p>
              </div>
            </div>

            {/* Team Member */}
            {thesis.teamMemberId && (
              <div className="flex items-start gap-3">
                <Users className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-gray-700">Team Member</p>
                  <p className="text-base text-gray-900">{thesis.teamMemberName}</p>
                  <p className="text-sm text-gray-600">{thesis.teamMemberId}</p>
                </div>
              </div>
            )}

            {/* Project Title */}
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-gray-700">Thesis Project</p>
                <p className="text-base text-gray-900">{thesis.thesisTitle || 'Untitled'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Signature Status */}
        <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
          <h4 className="text-sm font-medium text-amber-900 mb-3">Signature Status</h4>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {signatureStatus?.studentSigned ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <span className={`text-sm ${signatureStatus?.studentSigned ? 'text-green-700' : 'text-gray-600'}`}>
                Student signature: {signatureStatus?.studentSigned ? 'Completed' : 'Pending'}
              </span>
              {signatureStatus?.studentSignedAt && (
                <span className="text-xs text-gray-500 ml-auto">
                  {new Date(signatureStatus.studentSignedAt).toLocaleDateString()}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {signatureStatus?.instructorSigned ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600" strokeWidth={1.5} />
              )}
              <span className={`text-sm ${signatureStatus?.instructorSigned ? 'text-green-700' : 'text-amber-700'}`}>
                Instructor signature: {signatureStatus?.instructorSigned ? 'Completed' : 'Required'}
              </span>
              {signatureStatus?.instructorSignedAt && (
                <span className="text-xs text-gray-500 ml-auto">
                  {new Date(signatureStatus.instructorSignedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions based on signature status */}
        {signatureStatus?.instructorSigned ? (
          // Already signed - show options to delete or download
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" strokeWidth={1.5} />
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-900">You have signed this form</p>
                  <p className="text-sm text-green-700 mt-1">
                    Signed on {signatureStatus.instructorSignedAt ? new Date(signatureStatus.instructorSignedAt).toLocaleDateString() : 'Unknown date'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleDeleteSignature}
                disabled={loading}
                className="flex-1"
              >
                Delete & Re-sign
              </Button>
              <Button
                variant="secondary"
                onClick={handleDownloadForm}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} />
                <span>Download Form</span>
              </Button>
            </div>
          </div>
        ) : showSignatureCanvas ? (
          // Show signature canvas
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Draw Your Signature
              </label>
              <SignatureCanvas ref={signatureRef} />
              <p className="text-xs text-gray-500 mt-2">
                Use your mouse or touchpad to draw your signature above.
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSignatureCanvas(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleUploadSignature}
                disabled={loading}
                isLoading={loading}
                className="flex-1"
              >
                Save Signature
              </Button>
            </div>
          </div>
        ) : (
          // Show button to start signing
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-amber-900">Your signature is required</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Please sign the registration form to complete the approval process.
                  </p>
                </div>
              </div>
            </div>

            <Button
              onClick={() => setShowSignatureCanvas(true)}
              className="w-full"
            >
              Add Your Signature
            </Button>
          </div>
        )}

        {/* Download unsigned form option */}
        {!showSignatureCanvas && thesis.registrationId && (
          <div className="pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={async () => {
                if (!thesis.registrationId) return;
                try {
                  await registrationFormService.downloadFormWithoutSignatures(thesis.registrationId);
                } catch (error) {
                  console.error('Failed to download form:', error);
                }
              }}
              className="w-full text-sm"
            >
              Download Unsigned Form
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
