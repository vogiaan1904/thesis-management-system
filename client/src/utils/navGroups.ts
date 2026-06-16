import {
  Calendar,
  BookOpen,
  BookTemplate,
  ClipboardList,
  User,
  GraduationCap,
  FileText,
  FileEdit,
  AlertTriangle,
  Users,
  Calculator,
  Database,
  Search,
  Globe,
  UserCheck,
  FileStack,
  PenLine,
  Shield,
  type LucideIcon,
} from 'lucide-react';

export interface NavLink {
  path: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label?: string;
  links: NavLink[];
}

export function getNavGroups(role: string): NavGroup[] {
  switch (role) {
    case 'student':
      return [
        {
          links: [
            { path: '/student/topics', label: 'Pre-Thesis Topics', icon: Search },
            { path: '/student', label: 'Pre-Thesis Applications', icon: FileText },
            { path: '/student/my-pre-thesis', label: 'My Pre-Thesis', icon: GraduationCap },
            { path: '/student/my-thesis', label: 'My Thesis', icon: FileEdit },
          ],
        },
      ];
    case 'instructor':
      return [
        {
          label: 'Topics',
          links: [
            { path: '/instructor/topics', label: 'My Semester Topics', icon: BookOpen },
            { path: '/instructor/templates', label: 'My Topic Templates', icon: BookTemplate },
          ],
        },
        {
          label: 'Pre-Thesis',
          links: [
            { path: '/instructor/applications', label: 'Applications', icon: ClipboardList },
            { path: '/instructor/pre-thesis-students', label: 'Student Pre-Theses', icon: FileText },
          ],
        },
        {
          label: 'Thesis',
          links: [
            { path: '/instructor/student-theses', label: 'Student Theses', icon: Users },
            { path: '/instructor/grading', label: 'Grading', icon: PenLine },
          ],
        },
        {
          links: [
            { path: '/instructor/profile', label: 'My Profile', icon: User },
          ],
        },
      ];
    case 'admin':
      return [
        {
          label: 'Setup',
          links: [
            { path: '/admin/semesters', label: 'Periods', icon: Calendar },
            { path: '/admin/batch-requirements', label: 'Batch Credit Req.', icon: Calculator },
            { path: '/admin/domains', label: 'Research Domains', icon: Globe },
            { path: '/admin/instructors', label: 'Instructor Directory', icon: UserCheck },
          ],
        },
        {
          label: 'Pre-Thesis',
          links: [
            { path: '/admin/pre-thesis-topics', label: 'Topics', icon: BookOpen },
            { path: '/admin', label: 'Applications', icon: ClipboardList },
            { path: '/admin/pre-thesis-management', label: 'Pre-Thesis Management', icon: GraduationCap },
          ],
        },
        {
          label: 'Verification',
          links: [
            { path: '/admin/course-enrollments', label: 'Course Enrollments', icon: Database },
            { path: '/admin/verification-discrepancies', label: 'Discrepancies', icon: AlertTriangle },
          ],
        },
        {
          label: 'Thesis',
          links: [
            { path: '/admin/thesis-management', label: 'Thesis Management', icon: FileStack },
            { path: '/admin/defense-councils', label: 'Defense Committees', icon: Shield },
          ],
        },
      ];
    default:
      return [];
  }
}

interface Breadcrumb {
  group?: string;
  label: string;
}

const DETAIL_ROUTES: Array<{ prefix: string; group?: string; label: string }> = [
  { prefix: '/instructor/topics/create', group: 'Topics', label: 'Create Topic' },
  { prefix: '/instructor/topics/', group: 'Topics', label: 'Topic Detail' },
  { prefix: '/instructor/templates/create', group: 'Topics', label: 'Create Template' },
  { prefix: '/instructor/templates/', group: 'Topics', label: 'Template Detail' },
  { prefix: '/instructor/thesis/', group: 'Thesis', label: 'Student Theses' },
  { prefix: '/instructor/create-thesis', group: 'Thesis', label: 'Create Thesis' },
  { prefix: '/instructor/pre-thesis/', group: 'Pre-Thesis', label: 'Student Pre-Theses' },
  { prefix: '/admin/thesis/', group: 'Thesis', label: 'Thesis Management' },
  { prefix: '/student/pre-thesis/', label: 'My Pre-Thesis' },
  { prefix: '/thesis/', label: 'Thesis' },
];

export function getPageBreadcrumb(pathname: string, role: string): Breadcrumb | null {
  const groups = getNavGroups(role);

  for (const group of groups) {
    for (const link of group.links) {
      if (pathname === link.path) {
        return { group: group.label, label: link.label };
      }
    }
  }

  for (const route of DETAIL_ROUTES) {
    if (pathname === route.prefix || pathname.startsWith(route.prefix)) {
      return { group: route.group, label: route.label };
    }
  }

  let best: Breadcrumb | null = null;
  let bestLen = 0;
  for (const group of groups) {
    for (const link of group.links) {
      if (pathname.startsWith(link.path + '/') && link.path.length > bestLen) {
        bestLen = link.path.length;
        best = { group: group.label, label: link.label };
      }
    }
  }

  return best;
}
