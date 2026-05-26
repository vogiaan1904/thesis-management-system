import React from 'react';

/**
 * Maps known UPPER_CASE enum values to human-readable labels.
 * Add new entries here as new statuses are introduced.
 */
const STATUS_LABELS: Record<string, string> = {
  // Thesis statuses
  IN_PROGRESS: 'In Progress',
  SUBMITTED: 'Submitted',
  PHASE1_GRADING: 'Phase 1 Grading',
  ELIGIBLE_FOR_DEFENSE: 'Eligible for Defense',
  NOT_ELIGIBLE: 'Not Eligible',
  DEFENSE_SCHEDULED: 'Defense Scheduled',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
  DROPPED: 'Dropped',

  // Application / enrollment statuses
  PENDING_INSTRUCTOR_REVIEW: 'Pending Instructor Review',
  INSTRUCTOR_ACCEPTED: 'Instructor Accepted',
  INSTRUCTOR_DENIED: 'Instructor Denied',
  VERIFIED: 'Verified',
  INVALID_CREDITS: 'Invalid Credits',
  NOT_ENROLLED_EDUSOFT: 'Not Enrolled (EDUSoft)',
  ADMIN_REVOKED: 'Admin Revoked',
  PENDING_CREDIT_UPDATE: 'Pending Credit Update',
  PENDING_VERIFICATION: 'Pending Verification',

  // Period statuses
  PLANNING: 'Planning',
  REGISTRATION: 'Registration',
  REVIEW: 'Review',
  VERIFICATION: 'Verification',
  EXECUTION: 'Execution',
  ARCHIVED: 'Archived',

  // Course types
  PRE_THESIS: 'Pre-Thesis',
  THESIS: 'Thesis',

  // Batch statuses
  PROCESSING: 'Processing',
  PROCESSED: 'Processed',
  PARTIALLY_PROCESSED: 'Partially Processed',
};

/**
 * Regex to match UPPER_CASE_SNAKE tokens (2+ uppercase letters, may contain underscores and digits).
 * Must be a standalone word (bounded by word boundaries or punctuation).
 */
const ENUM_PATTERN = /\b([A-Z][A-Z0-9]+(?:_[A-Z0-9]+)*)\b/g;

/**
 * Converts a raw enum token to a human-readable label.
 * Uses the lookup table first, then falls back to title-casing snake_case enums.
 * Tokens containing digits (e.g. student IDs "ITCSIU22999", topic codes "S32526T001")
 * are returned unchanged so API-uppercase IDs stay uppercase.
 */
export function humanize(token: string): string {
  if (STATUS_LABELS[token]) return STATUS_LABELS[token];
  // Preserve IDs / codes — anything containing a digit is treated as an opaque identifier
  if (/\d/.test(token)) return token;
  // Fallback: split on underscores, title-case each word
  return token
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Sanitizes an error message string by replacing raw UPPER_CASE enum tokens
 * with human-readable equivalents. Returns a plain string (no JSX).
 * Use this in axios interceptors and other non-React contexts.
 */
export function sanitizeErrorMessage(message: string): string {
  ENUM_PATTERN.lastIndex = 0;
  return message.replace(ENUM_PATTERN, (match) => {
    const label = humanize(match);
    return label === match ? match : label;
  });
}

/**
 * Formats a notification message by replacing raw UPPER_CASE enum values
 * with bold, human-readable labels.
 *
 * Returns a ReactNode so it can be rendered directly in JSX.
 */
export function formatNotificationMessage(message: string): React.ReactNode {
  const parts: (string | React.ReactElement)[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Reset regex state
  ENUM_PATTERN.lastIndex = 0;

  while ((match = ENUM_PATTERN.exec(message)) !== null) {
    const token = match[1];
    const label = humanize(token);

    // If humanize returned the same token (single word like "OK"), skip bolding
    if (label === token) continue;

    // Add text before this match
    if (match.index > lastIndex) {
      parts.push(message.slice(lastIndex, match.index));
    }

    parts.push(
      <span key={match.index} className="font-semibold">
        {label}
      </span>,
    );

    lastIndex = match.index + match[0].length;
  }

  // If no matches found, return the original string
  if (parts.length === 0) return message;

  // Add remaining text
  if (lastIndex < message.length) {
    parts.push(message.slice(lastIndex));
  }

  return <>{parts}</>;
}
