/**
 * Topic Availability Utilities
 * 
 * IMPORTANT: This module provides a centralized way to determine topic availability
 * by combining topic status, semester status, and registration periods.
 * 
 * Root Cause: Topic.status (ACTIVE/INACTIVE/FULL) is stored independently of
 * Semester.status (PLANNING/REGISTRATION/REVIEW/VERIFICATION/COMPLETED).
 * A topic can be marked "ACTIVE" in the database but should not be available
 * if the semester is completed or not in registration period.
 * 
 * Future Enhancement: Consider moving this logic to the backend to compute
 * an "effectiveStatus" field that combines both statuses.
 */

import { PreThesisTopic, Semester } from '../types';

export type EffectiveTopicStatus = 'AVAILABLE' | 'FULL' | 'INACTIVE' | 'SEMESTER_CLOSED';

export interface TopicAvailability {
  /** Whether students can apply to this topic */
  canApply: boolean;
  /** Effective status considering both topic and semester */
  effectiveStatus: EffectiveTopicStatus;
  /** Human-readable reason why topic is unavailable */
  unavailabilityReason?: string;
  /** Whether to show the topic as visually available (green badge) */
  showAsAvailable: boolean;
}

/**
 * Determines if a semester is in a state where students can register
 */
export function isSemesterOpenForRegistration(semester: Semester | null): boolean {
  if (!semester) return false;
  
  // Only REGISTRATION status allows new registrations
  if (semester.status !== 'REGISTRATION') return false;

  // Check date boundaries
  const now = new Date();
  const start = semester.registrationStartDate
    ? new Date(semester.registrationStartDate)
    : null;
  const end = semester.registrationEndDate
    ? new Date(semester.registrationEndDate)
    : null;

  if (start && now < start) return false;
  if (end && now > end) return false;

  return true;
}

/**
 * Returns true if the semester is in a state that could allow new registrations
 * (i.e. not yet in EXECUTION or ARCHIVED). Note: being open for registration also
 * requires isRegistrationOpen (status=REGISTRATION + within dates) — checked separately.
 */
export function isSemesterActive(semester: Semester | null): boolean {
  if (!semester) return false;
  return semester.status !== 'EXECUTION' && semester.status !== 'ARCHIVED';
}

/**
 * Get the effective availability status of a topic
 * This is the single source of truth for topic availability across the entire app
 */
export function getTopicAvailability(
  topic: PreThesisTopic,
  semester: Semester | null,
  isRegistrationOpen: boolean
): TopicAvailability {
  const availableSlots = topic.maxStudents - topic.currentStudents;
  const hasSlots = availableSlots > 0;

  // Check 1: Semester must not be in execution or beyond (registration is closed)
  if (!isSemesterActive(semester)) {
    return {
      canApply: false,
      effectiveStatus: 'SEMESTER_CLOSED',
      unavailabilityReason: semester?.status === 'EXECUTION'
        ? 'Registration is closed — semester is in execution phase'
        : 'This semester has ended',
      showAsAvailable: false,
    };
  }

  // Check 2: Topic must have an ACTIVE status in database
  if (topic.status === 'INACTIVE') {
    return {
      canApply: false,
      effectiveStatus: 'INACTIVE',
      unavailabilityReason: 'This topic is not currently active',
      showAsAvailable: false,
    };
  }

  // Check 3: Topic must have available slots
  if (!hasSlots) {
    return {
      canApply: false,
      effectiveStatus: 'FULL',
      unavailabilityReason: 'All slots for this topic are filled',
      showAsAvailable: false,
    };
  }

  // Check 4: Registration must be open (semester in REGISTRATION phase + within date range)
  if (!isRegistrationOpen) {
    return {
      canApply: false,
      effectiveStatus: 'SEMESTER_CLOSED',
      unavailabilityReason: 
        semester?.status === 'PLANNING' 
          ? 'Registration has not started yet'
          : semester?.status === 'REVIEW'
          ? 'Registration period has closed'
          : semester?.status === 'VERIFICATION'
          ? 'Registration period has closed'
          : 'Registration is not currently open',
      showAsAvailable: false,
    };
  }

  // All checks passed - topic is available
  return {
    canApply: true,
    effectiveStatus: 'AVAILABLE',
    showAsAvailable: true,
  };
}

/**
 * Get a status badge configuration for UI display
 */
export function getStatusBadgeConfig(availability: TopicAvailability) {
  switch (availability.effectiveStatus) {
    case 'AVAILABLE':
      return {
        label: 'Available',
        className: 'bg-green-100 text-green-800 border-green-200',
        icon: 'check',
      };
    case 'FULL':
      return {
        label: 'Full',
        className: 'bg-red-100 text-red-800 border-red-200',
        icon: 'x',
      };
    case 'INACTIVE':
      return {
        label: 'Inactive',
        className: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: 'circle',
      };
    case 'SEMESTER_CLOSED':
      return {
        label: 'Closed',
        className: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: 'lock',
      };
    default:
      return {
        label: 'Unknown',
        className: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: 'circle',
      };
  }
}

