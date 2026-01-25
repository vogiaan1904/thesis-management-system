import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { useThesisById, useUpdateStudentContact } from '../../hooks/useThesis';
import type { StudentContactData } from '../../types';
import Button from '../../components/common/Button';

export default function EditThesisContact() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { data: thesis, isLoading } = useThesisById(id!);
  const updateMutation = useUpdateStudentContact();

  // Form state
  const [personalEmail, setPersonalEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (thesis) {
      setPersonalEmail(thesis.student1PersonalEmail || '');
      setPhone(thesis.student1Phone || '');
    }
  }, [thesis]);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phoneNumber: string): boolean => {
    // Accept 10-15 digits, with optional country code prefix
    const phoneRegex = /^[\d\s\-+()]{10,15}$/;
    return phoneRegex.test(phoneNumber);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!personalEmail.trim()) {
      newErrors.personalEmail = 'Personal email is required';
    } else if (!validateEmail(personalEmail.trim())) {
      newErrors.personalEmail = 'Please enter a valid email address';
    }

    if (!phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!validatePhone(phone.trim())) {
      newErrors.phone = 'Please enter a valid phone number (10-15 digits)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const data: StudentContactData = {
      personalEmail: personalEmail.trim(),
      phone: phone.trim(),
    };

    try {
      await updateMutation.mutateAsync({ thesisId: id!, data });
      navigate(`/student/thesis/${id}`);
    } catch (error) {
      console.error('Failed to update contact info:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
          <p className="text-sm text-red-800">Thesis not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate(`/student/thesis/${id}`)}
          className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-1" strokeWidth={1.5} />
          Back to Thesis
        </button>
        <h1 className="text-2xl font-semibold text-gray-900">Edit Contact Information</h1>
        <p className="mt-1 text-sm text-gray-600">
          Update your personal email and phone number
        </p>
      </div>

      {/* Thesis Info (Read-only) */}
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 mb-6">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Thesis Information</h3>
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-gray-600">Project Title:</span>
            <span className="ml-2 text-gray-900 font-medium">{thesis.thesisTitle}</span>
          </div>
          <div>
            <span className="text-gray-600">Student ID:</span>
            <span className="ml-2 text-gray-900">{thesis.student1Id}</span>
          </div>
          <div>
            <span className="text-gray-600">Student Name:</span>
            <span className="ml-2 text-gray-900">{thesis.student1Name}</span>
          </div>
        </div>
      </div>

      {/* Contact Form */}
      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6 mb-6">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Contact Information</h3>

          <div className="space-y-4">
            {/* Personal Email */}
            <div>
              <label htmlFor="personalEmail" className="block text-sm font-medium text-gray-700 mb-2">
                Personal Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                </div>
                <input
                  type="email"
                  id="personalEmail"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                  className={`w-full pl-10 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                    errors.personalEmail ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="your.email@example.com"
                />
              </div>
              {errors.personalEmail ? (
                <p className="mt-1 text-sm text-red-600">{errors.personalEmail}</p>
              ) : (
                <p className="mt-1 text-xs text-gray-500">
                  Enter your personal email address for communication outside of the university
                  system
                </p>
              )}
            </div>

            {/* Phone Number */}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                </div>
                <input
                  type="tel"
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`w-full pl-10 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent ${
                    errors.phone ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="+84 123 456 789"
                />
              </div>
              {errors.phone ? (
                <p className="mt-1 text-sm text-red-600">{errors.phone}</p>
              ) : (
                <p className="mt-1 text-xs text-gray-500">
                  Enter your phone number for direct contact (10-15 digits)
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(`/student/thesis/${id}`)}
            disabled={updateMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save Contact Information'}
          </Button>
        </div>
      </form>
    </div>
  );
}
