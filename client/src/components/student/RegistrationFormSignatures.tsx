import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Edit3,
  Check,
  Loader2,
  PenLine,
} from 'lucide-react';
import { registrationFormService } from '../../services/api';
import SignatureCanvas, {
  SignatureCanvasRef,
} from '../common/SignatureCanvas';
import Button from '../common/Button';

interface RegistrationFormSignaturesProps {
  thesisId: string;
  studentNumber: 1 | 2;
  hasSecondStudent: boolean;
}

export default function RegistrationFormSignatures({
  thesisId,
  studentNumber,
  hasSecondStudent,
}: RegistrationFormSignaturesProps) {
  const queryClient = useQueryClient();
  const signatureCanvasRef = useRef<SignatureCanvasRef>(null);
  const [isSigningMode, setIsSigningMode] = useState(false);

  // Fetch signature status
  const {
    data: signatureStatus,
    isLoading,
  } = useQuery({
    queryKey: ['registration-form-signatures', thesisId],
    queryFn: () => registrationFormService.getSignatureStatus(thesisId),
    enabled: !!thesisId,
  });

  // Upload signature mutation
  const uploadSignatureMutation = useMutation({
    mutationFn: async (signatureBlob: Blob) => {
      await registrationFormService.uploadStudentSignature(
        thesisId,
        signatureBlob,
        studentNumber,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['registration-form-signatures', thesisId],
      });
      setIsSigningMode(false);
      signatureCanvasRef.current?.clear();
    },
  });

  // Delete signature mutation
  const deleteSignatureMutation = useMutation({
    mutationFn: async () => {
      await registrationFormService.deleteStudentSignature(thesisId, studentNumber);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['registration-form-signatures', thesisId],
      });
    },
  });

  const handleSaveSignature = async () => {
    if (!signatureCanvasRef.current) return;

    if (signatureCanvasRef.current.isEmpty()) {
      alert('Please draw your signature first');
      return;
    }

    const blob = await signatureCanvasRef.current.toBlob();
    uploadSignatureMutation.mutate(blob);
  };

  const handleCancelSigning = () => {
    signatureCanvasRef.current?.clear();
    setIsSigningMode(false);
  };

  const handleDeleteSignature = () => {
    if (
      confirm(
        'Are you sure you want to delete your signature? You will need to sign again.',
      )
    ) {
      deleteSignatureMutation.mutate();
    }
  };

  const handleDownloadBase = async () => {
    await registrationFormService.downloadFormWithoutSignatures(thesisId);
  };

  const handleDownloadSigned = async () => {
    await registrationFormService.downloadFormWithSignatures(thesisId);
  };

  // Whether the current student has signed
  const currentStudentSigned =
    studentNumber === 1
      ? signatureStatus?.student1Signed
      : signatureStatus?.student2Signed;

  const currentStudentSignedAt =
    studentNumber === 1
      ? signatureStatus?.student1SignedAt
      : signatureStatus?.student2SignedAt;

  const hasAnySignature =
    signatureStatus?.student1Signed ||
    signatureStatus?.student2Signed ||
    signatureStatus?.instructorSigned;

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-[#7C2946]" />
          <span className="ml-2 text-sm text-gray-500">Loading signatures...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">Registration Form</h2>
      </div>

      <div className="px-6 py-4">
        {/* All signed notice */}
        {signatureStatus?.allSigned && (
          <div className="flex items-center gap-2 px-3 py-2 mb-4 rounded-lg border border-gray-200 bg-gray-50">
            <Check className="h-3.5 w-3.5 text-green-600 flex-shrink-0" strokeWidth={2} />
            <p className="text-xs text-gray-600">All signatures collected — form is ready for download.</p>
          </div>
        )}

        {/* Your Signature + Download — side by side */}
        <div className="grid grid-cols-2 gap-5">
          {/* Your Signature */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Your Signature (Student {studentNumber})
            </p>

            {!currentStudentSigned && !isSigningMode && (
              <div className="rounded-lg border-2 border-dashed border-gray-300 py-6 text-center">
                <PenLine className="w-6 h-6 text-gray-300 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-xs text-gray-500 mb-2">
                  You haven't signed yet.
                </p>
                <button
                  onClick={() => setIsSigningMode(true)}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#7C2946] border border-[#7C2946]/20 bg-[#7C2946]/5 rounded-lg hover:bg-[#7C2946]/10 transition-colors"
                >
                  <Edit3 className="w-3 h-3 mr-1.5" strokeWidth={1.5} />
                  Add Signature
                </button>
              </div>
            )}

            {currentStudentSigned && !isSigningMode && (
              <div className="rounded-lg border border-gray-200 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-green-100">
                      <Check className="w-3 h-3 text-green-600" strokeWidth={2.5} />
                    </span>
                    <span className="text-sm text-gray-700">
                      Signed
                      {currentStudentSignedAt && (
                        <span className="text-gray-400 ml-1">
                          on {new Date(currentStudentSignedAt).toLocaleDateString()}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setIsSigningMode(true)}
                      className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                    >
                      Re-sign
                    </button>
                    <button
                      onClick={handleDeleteSignature}
                      disabled={deleteSignatureMutation.isPending}
                      className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isSigningMode && (
              <div className="space-y-3">
                <div className="rounded-lg border border-gray-200 overflow-hidden">
                  <SignatureCanvas
                    ref={signatureCanvasRef}
                    width={600}
                    height={200}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleSaveSignature}
                    disabled={uploadSignatureMutation.isPending}
                    size="sm"
                  >
                    {uploadSignatureMutation.isPending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Signature'
                    )}
                  </Button>
                  <button
                    onClick={handleCancelSigning}
                    disabled={uploadSignatureMutation.isPending}
                    className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Download Options */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">
              Download
            </p>
            <div className="flex flex-col items-start gap-2">
              <button
                onClick={handleDownloadBase}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                Unsigned Form
              </button>
              <button
                onClick={handleDownloadSigned}
                disabled={!hasAnySignature}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7C2946] bg-[#7C2946]/5 border border-[#7C2946]/20 rounded-lg hover:bg-[#7C2946]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                With Signatures
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              {signatureStatus?.allSigned
                ? 'All signatures collected — download the complete form.'
                : hasAnySignature
                  ? 'Partial signatures available. Missing signatures will be blank.'
                  : 'No signatures yet. Download the unsigned form to preview.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
