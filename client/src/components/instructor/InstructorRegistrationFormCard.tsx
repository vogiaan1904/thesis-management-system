import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle, AlertCircle, Download, Edit3, Loader2, PenLine } from 'lucide-react';
import { instructorService, registrationFormService } from '../../services/api';
import SignatureCanvas, { SignatureCanvasRef } from '../common/SignatureCanvas';
import Button from '../common/Button';

interface InstructorRegistrationFormCardProps {
  thesisId: string;
}

export default function InstructorRegistrationFormCard({
  thesisId,
}: InstructorRegistrationFormCardProps) {
  const queryClient = useQueryClient();
  const signatureCanvasRef = useRef<SignatureCanvasRef>(null);
  const [isSigningMode, setIsSigningMode] = useState(false);
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [savedSignatureUrl, setSavedSignatureUrl] = useState<string | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const { data: signatureStatus, isLoading } = useQuery({
    queryKey: ['registration-form-signatures', thesisId],
    queryFn: () => registrationFormService.getSignatureStatus(thesisId),
    enabled: !!thesisId,
  });

  const instructorSigned = signatureStatus?.instructorSigned;

  useEffect(() => {
    if (instructorSigned) {
      if (savedSignatureUrl) {
        URL.revokeObjectURL(savedSignatureUrl);
        setSavedSignatureUrl(null);
      }
      return;
    }
    let cancelled = false;
    setLoadingSaved(true);
    instructorService
      .getSavedSignature()
      .then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          setSavedSignatureUrl(URL.createObjectURL(blob));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSaved(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instructorSigned]);

  useEffect(() => {
    return () => {
      if (savedSignatureUrl) URL.revokeObjectURL(savedSignatureUrl);
    };
  }, [savedSignatureUrl]);

  const uploadSignature = useMutation({
    mutationFn: async (blob: Blob) => {
      if (saveAsDefault) {
        await instructorService.saveSignature(blob);
      }
      await registrationFormService.uploadInstructorSignature(thesisId, blob);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registration-form-signatures', thesisId] });
      setIsSigningMode(false);
      setSaveAsDefault(false);
      signatureCanvasRef.current?.clear();
    },
  });

  const useSavedSignature = useMutation({
    mutationFn: async () => {
      if (!savedSignatureUrl) return;
      const response = await fetch(savedSignatureUrl);
      const blob = await response.blob();
      await registrationFormService.uploadInstructorSignature(thesisId, blob);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registration-form-signatures', thesisId] });
    },
  });

  const deleteSignature = useMutation({
    mutationFn: () => registrationFormService.deleteInstructorSignature(thesisId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registration-form-signatures', thesisId] });
    },
  });

  const handleSaveDrawnSignature = async () => {
    if (!signatureCanvasRef.current || signatureCanvasRef.current.isEmpty()) return;
    const blob = await signatureCanvasRef.current.toBlob();
    uploadSignature.mutate(blob);
  };

  const handleCancelSigning = () => {
    signatureCanvasRef.current?.clear();
    setIsSigningMode(false);
    setSaveAsDefault(false);
  };

  const handleDeleteSignature = () => {
    if (!confirm('Are you sure you want to delete your signature? You can re-sign later.')) return;
    deleteSignature.mutate();
  };

  const handleDownloadUnsigned = () => registrationFormService.downloadFormWithoutSignatures(thesisId);
  const handleDownloadSigned = () => registrationFormService.downloadFormWithSignatures(thesisId);

  const formatDate = (d?: string | Date | null) => (d ? new Date(d).toLocaleDateString() : null);

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#7C2946]" />
          <span className="ml-2 text-sm text-gray-500">Loading signatures...</span>
        </div>
      </div>
    );
  }

  if (!signatureStatus) return null;

  const hasAnySignature = signatureStatus.studentSigned || signatureStatus.instructorSigned;

  const statusRows = [
    {
      key: 'student',
      label: 'Student',
      signed: signatureStatus.studentSigned,
      signedAt: signatureStatus.studentSignedAt,
      isYou: false,
    },
    {
      key: 'instructor',
      label: 'Instructor',
      signed: signatureStatus.instructorSigned,
      signedAt: signatureStatus.instructorSignedAt,
      isYou: true,
    },
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">Registration Form</h2>
      </div>

      <div className="px-6 py-4 space-y-5">
        {signatureStatus.allSigned && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50">
            <Check className="h-3.5 w-3.5 text-[#7C2946] flex-shrink-0" strokeWidth={2} />
            <p className="text-xs text-gray-600">All signatures collected — form is ready for download.</p>
          </div>
        )}

        {/* Signature Status */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-2">Signature Status</p>
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="divide-y divide-gray-100">
              {statusRows.map((row) => (
                <div key={row.key} className="flex items-center justify-between px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    {row.signed ? (
                      <CheckCircle className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
                    ) : (
                      <AlertCircle
                        className={`h-3.5 w-3.5 ${row.isYou ? 'text-[#7C2946]' : 'text-gray-300'}`}
                        strokeWidth={1.5}
                      />
                    )}
                    <span className="text-sm text-gray-700">
                      {row.label}
                      {row.isYou && <span className="text-xs text-gray-400 ml-1">(you)</span>}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      row.signed ? 'text-[#7C2946]' : row.isYou ? 'text-[#7C2946]' : 'text-gray-400'
                    }`}
                  >
                    {row.signed
                      ? formatDate(row.signedAt) || 'Signed'
                      : row.isYou
                        ? 'Required'
                        : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Signing mode — full width canvas */}
        {isSigningMode ? (
          <div>
            <p className="text-xs font-medium text-gray-500 mb-2">Draw Your Signature</p>
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <SignatureCanvas ref={signatureCanvasRef} width={600} height={200} />
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              Use your mouse or touchpad to draw your signature above.
            </p>
            <label className="flex items-center gap-2 cursor-pointer mt-3">
              <input
                type="checkbox"
                checked={saveAsDefault}
                onChange={(e) => setSaveAsDefault(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-[#7C2946] focus:ring-[#7C2946]"
              />
              <span className="text-xs text-gray-600">Save as my default signature</span>
            </label>
            <div className="flex items-center gap-3 mt-3">
              <Button
                onClick={handleSaveDrawnSignature}
                disabled={uploadSignature.isPending}
                isLoading={uploadSignature.isPending}
                size="sm"
              >
                Save Signature
              </Button>
              <button
                type="button"
                onClick={handleCancelSigning}
                disabled={uploadSignature.isPending}
                className="text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5">
            {/* Your Signature */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-3">Your Signature</p>

              {instructorSigned ? (
                <div className="rounded-lg border border-gray-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#7C2946]/10 flex-shrink-0">
                        <Check className="w-3 h-3 text-[#7C2946]" strokeWidth={2.5} />
                      </span>
                      <span className="text-sm text-gray-700 truncate">
                        Signed
                        {signatureStatus.instructorSignedAt && (
                          <span className="text-gray-400 ml-1">
                            on {formatDate(signatureStatus.instructorSignedAt)}
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      onClick={handleDeleteSignature}
                      disabled={deleteSignature.isPending}
                      className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors disabled:opacity-50 flex-shrink-0"
                    >
                      Delete & Re-sign
                    </button>
                  </div>
                </div>
              ) : loadingSaved ? (
                <div className="rounded-lg border border-gray-200 p-3 flex items-center gap-2 text-xs text-gray-400">
                  <Loader2 className="w-3 h-3 animate-spin text-[#7C2946]" />
                  Checking for saved signature...
                </div>
              ) : savedSignatureUrl ? (
                <div className="rounded-lg border border-gray-200 p-3 space-y-2">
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
                      onClick={() => useSavedSignature.mutate()}
                      disabled={useSavedSignature.isPending}
                      isLoading={useSavedSignature.isPending}
                    >
                      Use Saved Signature
                    </Button>
                    <button
                      type="button"
                      onClick={() => setIsSigningMode(true)}
                      className="text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
                    >
                      Draw New Instead
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border-2 border-dashed border-gray-300 py-6 text-center">
                  <PenLine className="w-6 h-6 text-gray-300 mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-xs text-gray-500 mb-2">You haven't signed yet.</p>
                  <button
                    onClick={() => setIsSigningMode(true)}
                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#7C2946] border border-[#7C2946]/20 bg-[#7C2946]/5 rounded-lg hover:bg-[#7C2946]/10 transition-colors"
                  >
                    <Edit3 className="w-3 h-3 mr-1.5" strokeWidth={1.5} />
                    Add Signature
                  </button>
                </div>
              )}
            </div>

            {/* Download */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-3">Download</p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={handleDownloadUnsigned}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.5} />
                  Unsigned Form
                </button>
                <button
                  onClick={handleDownloadSigned}
                  disabled={!hasAnySignature}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#7C2946] bg-[#7C2946]/5 border border-[#7C2946]/20 rounded-lg hover:bg-[#7C2946]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.5} />
                  With Signatures
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                {signatureStatus.allSigned
                  ? 'All signatures collected — download the complete form.'
                  : hasAnySignature
                    ? 'Partial signatures available. Missing signatures will be blank.'
                    : 'No signatures yet. Download the unsigned form to preview.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
