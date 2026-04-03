import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { PeriodProvider } from "./contexts/PeriodContext";
import ErrorBoundary from "./components/common/ErrorBoundary";
import Layout from "./components/common/Layout";
import Login from "./pages/Login";
import AuthCallback from "./pages/AuthCallback";
import MyPreThesis from "./pages/student/MyPreThesis";
import MyPreThesisDetail from "./pages/student/MyPreThesisDetail";
import BrowsePreThesisTopics from "./pages/student/BrowsePreThesisTopics";
import MyThesis from "./pages/student/MyThesis";
import PreThesisDetail from "./pages/student/PreThesisDetail";
import EditThesisInfo from "./pages/common/EditThesisInfo";
import InstructorApplications from "./pages/instructor/InstructorApplications";
import InstructorStudentTheses from "./pages/instructor/InstructorStudentTheses";
import InstructorPreThesisStudents from "./pages/instructor/InstructorPreThesisStudents";
import InstructorTopics from "./pages/instructor/InstructorTopics";
import CreateTopic from "./pages/instructor/CreateTopic";
import MyTopics from "./pages/instructor/MyTopics";
import CreateThesis from "./pages/instructor/CreateThesis";
import InstructorPreThesisDetail from "./pages/instructor/InstructorPreThesisDetail";
import InstructorThesisDetail from "./pages/instructor/InstructorThesisDetail";
import InstructorProfilePage from "./pages/instructor/InstructorProfile";
import InstructorGrading from "./pages/instructor/InstructorGrading";
import PreThesisApplications from "./pages/admin/PreThesisApplications";
import ThesisEnrollments from "./pages/admin/ThesisEnrollments";
import ThesisManagement from "./pages/admin/ThesisManagement";
import SemesterManagement from "./pages/admin/SemesterManagement";
import BatchRequirements from "./pages/admin/BatchRequirements";
import CourseEnrollments from "./pages/admin/CourseEnrollments";
import VerificationDiscrepancies from "./pages/admin/VerificationDiscrepancies";
import DomainManagement from "./pages/admin/DomainManagement";
import InstructorDirectory from "./pages/admin/InstructorDirectory";
import GradeSummary from "./pages/admin/GradeSummary";
import ReviewerAssignment from "./pages/admin/ReviewerAssignment";
import DefenseCouncils from "./pages/admin/DefenseCouncils";

// Configure React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
}

function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  // Show loading spinner while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // If not loading and no user, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/auth/callback" element={<AuthCallback />} />

      {/* Student Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <Layout>
              <MyPreThesis />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/topics"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <Layout>
              <BrowsePreThesisTopics />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/my-pre-thesis"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <Layout>
              <MyPreThesisDetail />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/my-thesis"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <Layout>
              <MyThesis />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/pre-thesis/:id"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <Layout>
              <PreThesisDetail />
            </Layout>
          </ProtectedRoute>
        }
      />
      {/* Common Thesis Edit Route - accessible by students and instructors */}
      <Route
        path="/thesis/:id/edit"
        element={
          <ProtectedRoute allowedRoles={["student", "instructor"]}>
            <Layout>
              <EditThesisInfo />
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Instructor Routes */}
      <Route
        path="/instructor"
        element={<Navigate to="/instructor/applications" replace />}
      />
      <Route
        path="/instructor/applications"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorApplications />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/pre-thesis-students"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorPreThesisStudents />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/student-theses"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorStudentTheses />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/topics"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorTopics />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/topics/create"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <CreateTopic />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/templates"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <MyTopics />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/pre-thesis/:id"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorPreThesisDetail />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/thesis/:id"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorThesisDetail />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/create-thesis"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <CreateThesis />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/grading"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorGrading />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor/profile"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <Layout>
              <InstructorProfilePage />
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <PreThesisApplications />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/thesis-enrollments"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <ThesisEnrollments />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/thesis-management"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <ThesisManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/semesters"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <SemesterManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/batch-requirements"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <BatchRequirements />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/course-enrollments"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <CourseEnrollments />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/verification-discrepancies"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <VerificationDiscrepancies />
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/domains"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <DomainManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/instructors"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <InstructorDirectory />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/grade-summary"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <GradeSummary />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reviewer-assignment"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <ReviewerAssignment />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/defense-councils"
        element={
          <ProtectedRoute allowedRoles={["admin", "department"]}>
            <Layout>
              <DefenseCouncils />
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route
        path="/"
        element={
          user ? (
            <Navigate
              to={
                user.role.toLowerCase() === "student"
                  ? "/student"
                  : user.role.toLowerCase() === "instructor"
                    ? "/instructor"
                    : "/admin"
              }
              replace
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* 404 */}
      <Route
        path="*"
        element={
          <Layout>
            <div className="text-center py-20">
              <h2 className="text-2xl font-semibold text-gray-700">
                Page Not Found
              </h2>
            </div>
          </Layout>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <PeriodProvider>
              <AppRoutes />
              <Toaster
                position="top-right"
                gutter={8}
                containerStyle={{
                  top: 70, // 56px navbar + 14px gap — prevents overlap with navbar
                }}
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: "#ffffff",
                    color: "#111827",
                    fontSize: "13px",
                    fontWeight: "400",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.10), 0 1px 3px rgba(0,0,0,0.08)",
                    maxWidth: "340px",
                    lineHeight: "1.45",
                    borderLeft: "3px solid transparent",
                  },
                  success: {
                    duration: 3000,
                    style: {
                      borderLeftColor: "#16a34a",
                    },
                    iconTheme: {
                      primary: "#16a34a",
                      secondary: "#ffffff",
                    },
                  },
                  error: {
                    duration: 5000,
                    style: {
                      borderLeftColor: "#7C2946",
                    },
                    iconTheme: {
                      primary: "#7C2946",
                      secondary: "#ffffff",
                    },
                  },
                }}
              />
            </PeriodProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
