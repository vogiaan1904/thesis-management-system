import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Download,
  Edit3,
  Trash2,
  CheckCircle,
  Circle,
  Loader2,
} from 'lucide-react';
import { registrationFormService } from '../../services/api';
import SignatureCanvas, {
  SignatureCanvasRef,
} from '../common/SignatureCanvas';
import { Card, CardHeader, CardBody } from '../common/Card';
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
      <Card>
        <CardBody>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-[#7C2946]" />
            <span className="ml-2 text-gray-600">Loading signature status...</span>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-semibold text-gray-900">
          Registration Form & Signatures
        </h2>
      </CardHeader>
      <CardBody>
        <div className="space-y-6">
          {/* Signature Status */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              Signature Status
            </h3>
            <div className="space-y-2">
              {/* Student 1 */}
              <div className="flex items-center space-x-2">
                {signatureStatus?.student1Signed ? (
                  <CheckCircle className="w-5 h-5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <Circle className="w-5 h-5 text-gray-400" strokeWidth={1.5} />
                )}
                <span className="text-sm text-gray-700">
                  Student 1 Signature
                  {signatureStatus?.student1SignedAt && (
                    <span className="text-gray-500 ml-2">
                      (signed on{' '}
                      {new Date(signatureStatus.student1SignedAt).toLocaleDateString()})
                    </span>
                  )}
                </span>
              </div>

              {/* Student 2 (only if team project) */}
              {hasSecondStudent && (
                <div className="flex items-center space-x-2">
                  {signatureStatus?.student2Signed ? (
                    <CheckCircle className="w-5 h-5 text-green-600" strokeWidth={1.5} />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-400" strokeWidth={1.5} />
                  )}
                  <span className="text-sm text-gray-700">
                    Student 2 Signature
                    {signatureStatus?.student2SignedAt && (
                      <span className="text-gray-500 ml-2">
                        (signed on{' '}
                        {new Date(signatureStatus.student2SignedAt).toLocaleDateString()})
                      </span>
                    )}
                  </span>
                </div>
              )}

              {/* Instructor */}
              <div className="flex items-center space-x-2">
                {signatureStatus?.instructorSigned ? (
                  <CheckCircle className="w-5 h-5 text-green-600" strokeWidth={1.5} />
                ) : (
                  <Circle className="w-5 h-5 text-gray-400" strokeWidth={1.5} />
                )}
                <span className="text-sm text-gray-700">
                  Instructor Signature
                  {signatureStatus?.instructorSignedAt && (
                    <span className="text-gray-500 ml-2">
                      (signed on{' '}
                      {new Date(
                        signatureStatus.instructorSignedAt,
                      ).toLocaleDateString()}
                      )
                    </span>
                  )}
                </span>
              </div>
            </div>
            {signatureStatus?.allSigned && (
              <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded text-sm text-green-700">
                All signatures collected - ready for download
              </div>
            )}
          </div>

          {/* Current Student Signature Section */}
          <div>
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              Your Signature (Student {studentNumber})
            </h3>

            {!currentStudentSigned && !isSigningMode && (
              <div className="text-center py-6 bg-blue-50 border border-blue-200 rounded-lg">
                <FileText className="w-12 h-12 text-blue-400 mx-auto mb-3" />
                <p className="text-sm text-gray-700 mb-4">
                  You haven't signed the registration form yet.
                </p>
                <Button
                  onClick={() => setIsSigningMode(true)}
                  className="inline-flex items-center"
                >
                  <Edit3 className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Add Your Signature
                </Button>
              </div>
            )}

            {currentStudentSigned && !isSigningMode && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-5 h-5 text-green-600" strokeWidth={1.5} />
                    <span className="text-sm text-green-700">
                      You have signed this registration form
                      {currentStudentSignedAt && (
                        <span className="text-green-600 ml-1">
                          on {new Date(currentStudentSignedAt).toLocaleDateString()}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setIsSigningMode(true)}
                      className="text-sm text-[#7C2946] hover:text-[#5a1d33] flex items-center"
                    >
                      <Edit3 className="w-4 h-4 mr-1" strokeWidth={1.5} />
                      Re-sign
                    </button>
                    <button
                      onClick={handleDeleteSignature}
                      disabled={deleteSignatureMutation.isPending}
                      className="text-sm text-[#7C2946] hover:text-[#631d38] flex items-center disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4 mr-1" strokeWidth={1.5} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {isSigningMode && (
              <div className="space-y-4">
                <SignatureCanvas
                  ref={signatureCanvasRef}
                  width={600}
                  height={200}
                />
                <div className="flex space-x-3">
                  <Button
                    onClick={handleSaveSignature}
                    disabled={uploadSignatureMutation.isPending}
                    className="flex-1"
                  >
                    {uploadSignatureMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 mr-2" strokeWidth={1.5} />
                        Save Signature
                      </>
                    )}
                  </Button>
                  <button
                    onClick={handleCancelSigning}
                    disabled={uploadSignatureMutation.isPending}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-normal text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Download Options */}
          <div>
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              Download Options
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleDownloadBase}
                className="flex items-center justify-center space-x-2 px-4 py-3 bg-white border-2 border-gray-300 rounded-lg text-sm font-normal text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                <span>Download Unsigned Form</span>
              </button>
              <button
                onClick={handleDownloadSigned}
                disabled={!hasAnySignature}
                className="flex items-center justify-center space-x-2 px-4 py-3 bg-[#7C2946] text-white rounded-lg text-sm font-normal hover:bg-[#6a2039] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                <span>Download with Signatures</span>
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {signatureStatus?.allSigned
                ? 'Download the fully signed form with all signatures.'
                : hasAnySignature
                  ? 'Download the form with available signatures (partial).'
                  : 'The signed form will include any available signatures when downloaded.'}
            </p>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
