import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Mail,
  Phone,
  User,
  FileText,
} from "lucide-react";
import { useThesisById, useUpdateThesisInfo } from "../../hooks/useThesis";
import { useAuth } from "../../contexts/AuthContext";
import { usePeriodChangeRedirect } from "../../hooks/usePeriodChangeRedirect";
import type { UpdateThesisInfoData } from "../../types";
import Button from "../../components/common/Button";
import LongTextArea from "../../components/common/LongTextArea";
import DomainSearchSelect from "../../components/instructor/DomainSearchSelect";

export default function EditThesisInfo() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: thesis, isLoading } = useThesisById(id!);
  const updateMutation = useUpdateThesisInfo();

  const isStudent = user?.role === "student";
  const isInstructor = user?.role === "instructor";

  // Redirect to appropriate page on period change
  usePeriodChangeRedirect(isStudent ? '/student/my-thesis' : '/instructor/student-theses');

  // Form state
  const [thesisTitle, setThesisTitle] = useState("");
  const [goals, setGoals] = useState("");
  const [agreedRequirements, setAgreedRequirements] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [domains, setDomains] = useState<{ id: string; name: string }[]>([]);

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (thesis) {
      setThesisTitle(thesis.thesisTitle || "");
      setGoals(thesis.goals || "");
      setAgreedRequirements(thesis.agreedRequirements || "");
      setStudentEmail(thesis.studentPersonalEmail || "");
      setStudentPhone(thesis.studentPhone || "");
      setDomains(thesis.domains || []);
    }
  }, [thesis]);

  const validateEmail = (email: string): boolean => {
    if (!email) return true; // Empty is valid (optional)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phoneNumber: string): boolean => {
    if (!phoneNumber) return true; // Empty is valid (optional)
    const phoneRegex = /^[\d\s\-+()]{10,15}$/;
    return phoneRegex.test(phoneNumber);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!thesisTitle.trim()) {
      newErrors.thesisTitle = "Thesis title is required";
    }

    if (studentEmail && !validateEmail(studentEmail.trim())) {
      newErrors.studentEmail = "Please enter a valid email address";
    }

    if (studentPhone && !validatePhone(studentPhone.trim())) {
      newErrors.studentPhone =
        "Please enter a valid phone number (10-15 digits)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const data: UpdateThesisInfoData = {
      thesisTitle: thesisTitle.trim(),
      goals: goals.trim() || undefined,
      agreedRequirements: agreedRequirements.trim() || undefined,
      studentPersonalEmail: studentEmail.trim() || undefined,
      studentPhone: studentPhone.trim() || undefined,
      ...(isInstructor && { domainIds: domains.map((d) => d.id) }),
    };

    try {
      await updateMutation.mutateAsync({ thesisId: id!, data });
      // Navigate back based on user role
      if (isStudent) {
        navigate("/student/my-thesis");
      } else if (isInstructor) {
        navigate("/instructor/student-theses");
      } else {
        navigate(-1);
      }
    } catch (error) {
      console.error("Failed to update thesis info:", error);
    }
  };

  const getBackPath = () => {
    if (isStudent) return "/student/my-thesis";
    if (isInstructor) return "/instructor/student-theses";
    return "/";
  };

  const getBackLabel = () => {
    if (isStudent) return "Back to My Thesis";
    if (isInstructor) return "Back to Student Theses";
    return "Back";
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-8"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2 mb-4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!thesis) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
          <p className="text-sm text-red-800">Thesis not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate(getBackPath())}
          className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-1" strokeWidth={1.5} />
          {getBackLabel()}
        </button>
        <h1 className="text-2xl font-semibold text-gray-900">
          Edit Thesis Information
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Update thesis project details and contact information
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Students Information & Contact */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Students</h3>

          {/* Student 1 */}
          <div className="mb-6">
            <div className="flex items-center space-x-2 mb-4">
              <div className="h-5 w-5 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
                <User className="h-3.5 w-3.5 text-[#7C2946]" strokeWidth={1.5} />
              </div>
              <h4 className="text-sm font-medium text-gray-900">Student</h4>
            </div>

            {/* Student 1 Info & Contact */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  </div>
                  <input
                    type="text"
                    value={thesis.studentName}
                    disabled
                    className="w-full pl-10 pr-3 py-2 text-sm border border-gray-200 rounded-md bg-gray-50 text-gray-600 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Student ID */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Student ID
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  </div>
                  <input
                    type="text"
                    value={thesis.studentUserId}
                    disabled
                    className="w-full pl-10 pr-3 py-2 text-sm border border-gray-200 rounded-md bg-gray-50 text-gray-600 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="studentEmail"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Personal Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                  </div>
                  <input
                    type="email"
                    id="studentEmail"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    className={`w-full pl-10 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                      errors.studentEmail
                        ? "border-red-300"
                        : "border-gray-300"
                    }`}
                    placeholder="student@gmail.com"
                  />
                </div>
                {errors.studentEmail && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.studentEmail}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label
                  htmlFor="studentPhone"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Phone Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone
                      className="h-4 w-4 text-gray-400"
                      strokeWidth={1.5}
                    />
                  </div>
                  <input
                    type="tel"
                    id="studentPhone"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    className={`w-full pl-10 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                      errors.studentPhone
                        ? "border-red-300"
                        : "border-gray-300"
                    }`}
                    placeholder="0901234567"
                  />
                </div>
                {errors.studentPhone && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.studentPhone}
                  </p>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Project Details */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center space-x-2 mb-4">
            <FileText className="h-5 w-5 text-[#7C2946]" strokeWidth={1.5} />
            <h3 className="text-sm font-medium text-gray-900">
              Thesis Details
            </h3>
          </div>

          <div className="space-y-4">
            {/* Thesis Title */}
            <div>
              <label
                htmlFor="thesisTitle"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Thesis Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="thesisTitle"
                value={thesisTitle}
                onChange={(e) => setThesisTitle(e.target.value)}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] ${
                  errors.thesisTitle ? "border-red-300" : "border-gray-300"
                }`}
                placeholder="Enter the thesis project title"
              />
              {errors.thesisTitle && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.thesisTitle}
                </p>
              )}
            </div>

            {/* Goals */}
            <LongTextArea
              id="goals"
              label="Goals and Objectives"
              value={goals}
              onChange={setGoals}
              placeholder="Describe the main objectives and goals of this thesis project. Include the scope, research questions, and expected outcomes."
              minRows={6}
              maxRows={15}
              helpText="Describe the scope, objectives, and expected outcomes of the thesis"
            />

            {/* Agreed Requirements */}
            <LongTextArea
              id="agreedRequirements"
              label="Requirements"
              value={agreedRequirements}
              onChange={setAgreedRequirements}
              placeholder="List the specific requirements, deliverables, and milestones for this thesis project."
              minRows={6}
              maxRows={15}
              helpText="List deliverables, technical requirements, and milestones"
            />
          </div>
        </div>

        {/* Research Domains (instructor only) */}
        {isInstructor && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-sm font-medium text-gray-900 mb-4">
              Research Domains
            </h3>
            <DomainSearchSelect
              selectedDomains={domains}
              onAdd={(domain) => setDomains((prev) => [...prev, domain])}
              onRemove={(id) => setDomains((prev) => prev.filter((d) => d.id !== id))}
            />
            <p className="mt-1 text-xs text-gray-500">
              Used for reviewer and committee member matching.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(getBackPath())}
            disabled={updateMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
