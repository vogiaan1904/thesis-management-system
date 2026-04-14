import React from 'react';
import type { CourseType, DiscrepancyType, DiscrepancyStatus } from '../types/enrollment';
import type { RegistrationType } from '../types';

/**
 * Get course type badge component
 * @param type - Course type (PRE_THESIS or THESIS)
 * @returns Badge component
 */
export const getCourseTypeBadge = (type: CourseType) => {
  if (type === 'PRE_THESIS') {
    return (
      <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-100 text-blue-800 rounded-md">
        Pre-Thesis
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 text-[11px] font-medium bg-purple-100 text-purple-800 rounded-md">
      Thesis
    </span>
  );
};

/**
 * Get registration type badge component
 * @param type - Registration type (PRE_THESIS_APPLICATION or THESIS_REGISTRATION)
 * @returns Badge component
 */
export const getRegistrationTypeBadge = (type: RegistrationType) => {
  if (type === 'PRE_THESIS_APPLICATION') {
    return (
      <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-100 text-blue-800 rounded-md">
        Pre-Thesis Application
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 text-[11px] font-medium bg-purple-100 text-purple-800 rounded-md">
      Thesis Registration
    </span>
  );
};

/**
 * Get discrepancy type badge component
 * @param type - Discrepancy type
 * @returns Badge component
 */
export const getDiscrepancyTypeBadge = (type: DiscrepancyType) => {
  if (type === 'STUDENT_IN_EDUSOFT_NOT_TMS') {
    return (
      <span className="px-2 py-0.5 text-[11px] font-medium bg-amber-100 text-amber-800 rounded-md">
        In EDUSoft, Not in TMS
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 text-[11px] font-medium bg-red-100 text-red-800 rounded-md">
      In TMS, Not in EDUSoft
    </span>
  );
};

/**
 * Get discrepancy status badge component
 * @param status - Discrepancy status
 * @returns Badge component
 */
export const getDiscrepancyStatusBadge = (status: DiscrepancyStatus) => {
  switch (status) {
    case 'PENDING':
      return (
        <span className="px-2 py-0.5 text-[11px] font-medium bg-gray-100 text-gray-800 rounded-md">
          Pending
        </span>
      );
    case 'RESOLVED':
      return (
        <span className="px-2 py-0.5 text-[11px] font-medium bg-green-100 text-green-800 rounded-md">
          Resolved
        </span>
      );
    case 'IGNORED':
      return (
        <span className="px-2 py-0.5 text-[11px] font-medium bg-gray-100 text-gray-600 rounded-md">
          Ignored
        </span>
      );
    default:
      return null;
  }
};

/**
 * Get course type color class
 * @param type - Course type
 * @returns Tailwind color class
 */
export const getCourseTypeColor = (type: CourseType): string => {
  return type === 'PRE_THESIS' ? 'blue' : 'purple';
};

/**
 * Get discrepancy type color class
 * @param type - Discrepancy type
 * @returns Tailwind color class
 */
export const getDiscrepancyTypeColor = (type: DiscrepancyType): string => {
  return type === 'STUDENT_IN_EDUSOFT_NOT_TMS' ? 'amber' : 'red';
};
