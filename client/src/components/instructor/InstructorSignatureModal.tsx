import { useState, useRef, useEffect } from 'react';
import { Thesis, RegistrationFormSignatureStatus } from '../../types';
import { registrationFormService } from '../../services/api';
import Modal from '../common/Modal';
import Button from '../common/Button';
import SignatureCanvas from '../common/SignatureCanvas';
import { FileText, User, Users, CheckCircle, AlertCircle, Download } from 'lucide-react';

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

  useEffect(() => {
    if (!isOpen) {
      setShowSignatureCanvas(false);
    }
  }, [isOpen]);

  const handleUploadSignature = async () => {
    if (!signatureRef.current) return;

    if (signatureRef.current.isEmpty()) {
      return;
    }

    setLoading(true);
    try {
      const blob = await signatureRef.current.toBlob();
      await registrationFormService.uploadInstructorSignature(thesis.id, blob);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to upload signature:', error);
    } finally {
      setLoading(false);
    }
  };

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
            {/* Student 1 */}
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-gray-700">Student 1</p>
                <p className="text-base text-gray-900">{thesis.student1Name}</p>
                <p className="text-sm text-gray-600">{thesis.student1UserId}</p>
              </div>
            </div>

            {/* Student 2 */}
            {thesis.student2Id && (
              <div className="flex items-start gap-3">
                <Users className="h-5 w-5 text-gray-400 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-gray-700">Student 2</p>
                  <p className="text-base text-gray-900">{thesis.student2Name}</p>
                  <p className="text-sm text-gray-600">{thesis.student2UserId}</p>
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
            {/* Student 1 */}
            <div className="flex items-center gap-2">
              {signatureStatus?.student1Signed ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
              )}
              <span className={`text-sm ${signatureStatus?.student1Signed ? 'text-green-700' : 'text-gray-600'}`}>
                Student 1: {signatureStatus?.student1Signed ? 'Completed' : 'Pending'}
              </span>
              {signatureStatus?.student1SignedAt && (
                <span className="text-xs text-gray-500 ml-auto">
                  {new Date(signatureStatus.student1SignedAt).toLocaleDateString()}
                </span>
              )}
            </div>

            {/* Student 2 (if team) */}
            {signatureStatus?.hasSecondStudent && (
              <div className="flex items-center gap-2">
                {signatureStatus?.student2Signed ? (
                  <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                ) : (
                  <AlertCircle className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                )}
                <span className={`text-sm ${signatureStatus?.student2Signed ? 'text-green-700' : 'text-gray-600'}`}>
                  Student 2: {signatureStatus?.student2Signed ? 'Completed' : 'Pending'}
                </span>
                {signatureStatus?.student2SignedAt && (
                  <span className="text-xs text-gray-500 ml-auto">
                    {new Date(signatureStatus.student2SignedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            )}

            {/* Instructor */}
            <div className="flex items-center gap-2">
              {signatureStatus?.instructorSigned ? (
                <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600" strokeWidth={1.5} />
              )}
              <span className={`text-sm ${signatureStatus?.instructorSigned ? 'text-green-700' : 'text-amber-700'}`}>
                Instructor: {signatureStatus?.instructorSigned ? 'Completed' : 'Required'}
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
        {!showSignatureCanvas && (
          <div className="pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await registrationFormService.downloadFormWithoutSignatures(thesis.id);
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
