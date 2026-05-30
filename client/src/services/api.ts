import axios, { AxiosInstance, AxiosError } from "axios";
import toast from "react-hot-toast";
import { sanitizeErrorMessage } from "../utils/formatNotification";
import {
  PreThesisTopic,
  PreThesisApplication,
  PreThesis,
  PreThesisSubmission,
  PreThesisSubmissionFormData,
  RegistrationStatus,
  ApplicationFormData,
  TopicFormData,
  DashboardStats,
  PaginatedResponse,
  Period,
  PeriodStats,
  PeriodFormData,
  TopicTemplate,
  TopicTemplateFormData,
  Thesis,
  ThesisSubmission,
  ThesisStatus,
  ThesisStats,
  BatchRequirement,
  CreateBatchRequirementDto,
  UpdateBatchRequirementDto,
  FilterBatchRequirementsDto,
  CreateManualThesisData,
  StudentContactData,
  Domain,
  DomainGroup,
  InstructorProfile,
  ThesisReviewer,
  ReviewerSuggestion,
  ThesisGradeSummary,
  DefenseCommittee,
  PeriodGradeSummaryItem,
  MyPendingGrades,
  BulkAssignReviewerResponse,
  CommitteeCriterion,
  ReviewerPlan,
} from "../types";
import type {
  CourseType,
  CourseEnrollment,
  EnrollmentBatch,
  VerificationDiscrepancy,
  DiscrepancyType,
  DiscrepancyStatus,
  DiscrepancyAction,
  DiscrepancyStatistics,
  EnrollmentPaginatedResponse,
} from "../types/enrollment";

// API Configuration
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

// Response Types
interface AuthResponse {
  access_token: string;
  user: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    role: string;
    major?: string;
    program?: string;
  };
}

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor to handle errors
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<{ message?: string; error?: string }>) => {
    // Handle specific error cases
    if (error.response?.status === 401) {
      // Unauthorized - clear token and let React Router handle redirect
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");

      // Dispatch custom event to notify AuthContext of logout
      window.dispatchEvent(new Event("auth-logout"));

      // Only show toast if we're not already on the login page
      if (!window.location.pathname.includes("/login")) {
        toast.error("Session expired. Please log in again.");
      }

      // Don't force redirect here - let React Router's ProtectedRoute handle it
      // This prevents navigation issues and allows proper React state cleanup
    } else if (error.response?.status === 403) {
      toast.error("You do not have permission to perform this action.");
    } else if (error.response?.status === 404) {
      toast.error("Resource not found.");
    } else if (error.response?.status === 409) {
      const raw = error.response?.data?.message || "Conflict error occurred.";
      toast.error(sanitizeErrorMessage(raw));
    } else if (error.response?.status === 500) {
      toast.error("Server error. Please try again later.");
    } else if (error.code === "ERR_NETWORK") {
      toast.error("Network error. Please check your connection.");
    } else if (error.response?.data?.message) {
      // Show server error message if available
      const raw = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(", ")
        : error.response.data.message;
      toast.error(sanitizeErrorMessage(raw));
    }
    return Promise.reject(error);
  },
);

// Auth APIs
export const authService = {
  async login(email: string, password: string): Promise<AuthResponse> {
    console.log("authService.login called with email:", email);
    const response = await apiClient.post<AuthResponse>("/auth/login", {
      email,
      password,
    });
    console.log("API response:", response);
    console.log("Response data:", response.data);
    console.log("Response status:", response.status);

    const data = response.data;

    // Check if response.data has access_token or if it's nested
    console.log("Checking for access_token:", data.access_token);
    console.log("Full data object:", JSON.stringify(data, null, 2));

    if (data.access_token) {
      // Normalize role to lowercase before storing
      const normalizedUser = {
        ...data.user,
        role: data.user.role.toLowerCase(),
      };
      localStorage.setItem("auth_token", data.access_token);
      localStorage.setItem("user", JSON.stringify(normalizedUser));
      // Return normalized data
      data.user = normalizedUser;
      localStorage.setItem("user", JSON.stringify(data.user));
      console.log("Stored token and user in localStorage");
    } else {
      console.error("No access_token in response data");
    }

    return data;
  },

  async getProfile(): Promise<any> {
    const response = await apiClient.get("/auth/profile");
    const profile = response.data;
    // Normalize role to lowercase
    return {
      ...profile,
      role: profile.role.toLowerCase(),
    };
  },

  logout() {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
  },
};

// Period APIs (Thesis Periods)
export const periodService = {
  async getAll(status?: string): Promise<Period[]> {
    const params = status ? `?status=${status}` : "";
    const response = await apiClient.get<Period[]>(`/periods${params}`);
    return response.data;
  },

  async getCurrent(): Promise<Period | null> {
    try {
      const response = await apiClient.get<Period>("/periods/current");
      return response.data;
    } catch {
      return null;
    }
  },

  async getById(id: string): Promise<Period> {
    const response = await apiClient.get<Period>(`/periods/${id}`);
    return response.data;
  },

  async getByCode(code: string): Promise<Period> {
    const response = await apiClient.get<Period>(`/periods/code/${code}`);
    return response.data;
  },

  async getStats(id: string): Promise<{ period: Period; stats: PeriodStats }> {
    const response = await apiClient.get<{ period: Period; stats: PeriodStats }>(`/periods/${id}/stats`);
    return response.data;
  },

  async create(data: PeriodFormData): Promise<Period> {
    const response = await apiClient.post<Period>("/periods", data);
    toast.success("Period created successfully!");
    return response.data;
  },

  async update(id: string, data: Partial<PeriodFormData>): Promise<Period> {
    const response = await apiClient.patch<Period>(`/periods/${id}`, data);
    toast.success("Period updated successfully!");
    return response.data;
  },

  async transition(id: string, targetStatus: string): Promise<Period> {
    const response = await apiClient.patch<Period>(
      `/periods/${id}/transition`,
      {
        targetStatus,
      },
    );
    toast.success(`Period transitioned to ${targetStatus}`);
    return response.data;
  },

  async setCurrent(id: string): Promise<Period> {
    const response = await apiClient.post<Period>(`/periods/${id}/set-current`);
    toast.success("Period set as current!");
    return response.data;
  },

  async archive(id: string): Promise<Period> {
    const response = await apiClient.post<Period>(`/periods/${id}/archive`);
    toast.success("Period archived successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/periods/${id}`);
    toast.success("Period deleted!");
  },
};
// Backward compatibility alias
export const semesterService = periodService;

// Pre-Thesis Topic Template APIs
export const templateService = {
  async getAll(includeInactive = false): Promise<TopicTemplate[]> {
    const params = includeInactive ? "?includeInactive=true" : "";
    const response = await apiClient.get<TopicTemplate[]>(
      `/pre-thesis-topic-templates${params}`,
    );
    return response.data;
  },

  async getById(id: string): Promise<TopicTemplate> {
    const response = await apiClient.get<TopicTemplate>(
      `/pre-thesis-topic-templates/${id}`,
    );
    return response.data;
  },

  async create(data: TopicTemplateFormData): Promise<TopicTemplate> {
    const response = await apiClient.post<TopicTemplate>(
      "/pre-thesis-topic-templates",
      data,
    );
    toast.success("Template created successfully!");
    return response.data;
  },

  async update(
    id: string,
    data: Partial<TopicTemplateFormData>,
  ): Promise<TopicTemplate> {
    const response = await apiClient.patch<TopicTemplate>(
      `/pre-thesis-topic-templates/${id}`,
      data,
    );
    toast.success("Template updated successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/pre-thesis-topic-templates/${id}`);
    toast.success("Template deleted!");
  },

  async cloneToPeriod(
    templateId: string,
    periodId: string,
    maxStudents?: number,
  ): Promise<PreThesisTopic> {
    const response = await apiClient.post<PreThesisTopic>(
      `/pre-thesis-topic-templates/${templateId}/clone`,
      {
        periodId,
        maxStudents,
      },
    );
    toast.success("Topic created from template!");
    return response.data;
  },

  async cloneBulk(
    sourceTopicIds: string[],
    targetPeriodId: string,
  ): Promise<any> {
    const response = await apiClient.post(
      "/pre-thesis-topic-templates/clone-bulk",
      {
        sourceTopicIds,
        targetPeriodId,
      },
    );
    toast.success(`${response.data.cloned} topic(s) cloned successfully!`);
    return response.data;
  },
};

// Pre-Thesis Topic APIs
export const topicService = {
  async getAll(filters?: {
    semester?: string;
    periodId?: string;
    topicType?: string;
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<PreThesisTopic>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    // Set default pagination
    if (!params.has("page")) params.append("page", "1");
    if (!params.has("limit")) params.append("limit", "100");

    const response = await apiClient.get<PaginatedResponse<PreThesisTopic>>(
      `/pre-thesis-topics?${params.toString()}`,
    );
    return response.data;
  },

  async getById(id: string): Promise<PreThesisTopic> {
    const response = await apiClient.get<PreThesisTopic>(
      `/pre-thesis-topics/${id}`,
    );
    return response.data;
  },

  async getByInstructor(periodId?: string): Promise<PreThesisTopic[]> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<PreThesisTopic[]>(
      `/pre-thesis-topics/my-topics${params}`,
    );
    return response.data;
  },

  async create(data: TopicFormData): Promise<PreThesisTopic> {
    const response = await apiClient.post<PreThesisTopic>(
      "/pre-thesis-topics",
      data,
    );
    toast.success("Topic created successfully!");
    return response.data;
  },

  async update(
    id: string,
    data: Partial<TopicFormData>,
  ): Promise<PreThesisTopic> {
    const response = await apiClient.patch<PreThesisTopic>(
      `/pre-thesis-topics/${id}`,
      data,
    );
    toast.success("Topic updated successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/pre-thesis-topics/${id}`);
    toast.success("Topic deleted successfully!");
  },

  // Admin endpoints
  async adminGetAll(filters?: {
    periodId?: string;
    topicType?: string;
    status?: string;
    instructorId?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
  }): Promise<PaginatedResponse<PreThesisTopic>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    if (!params.has("page")) params.append("page", "1");
    if (!params.has("limit")) params.append("limit", "20");
    const response = await apiClient.get<PaginatedResponse<PreThesisTopic>>(
      `/pre-thesis-topics/admin/all?${params.toString()}`,
    );
    return response.data;
  },

  async adminGetStats(
    periodId: string,
  ): Promise<{
    total: number;
    active: number;
    inactive: number;
    full: number;
    thesisType: number;
    capstoneType: number;
  }> {
    const response = await apiClient.get(
      `/pre-thesis-topics/admin/stats?periodId=${periodId}`,
    );
    return response.data;
  },

  async adminUpdate(
    id: string,
    data: Partial<TopicFormData & { status?: string }>,
  ): Promise<PreThesisTopic> {
    const response = await apiClient.patch<PreThesisTopic>(
      `/pre-thesis-topics/admin/${id}`,
      data,
    );
    toast.success("Topic updated successfully!");
    return response.data;
  },

  async adminDeactivate(id: string): Promise<PreThesisTopic> {
    const response = await apiClient.patch<PreThesisTopic>(
      `/pre-thesis-topics/admin/${id}/deactivate`,
    );
    toast.success("Topic deactivated successfully!");
    return response.data;
  },

  async adminDelete(id: string): Promise<void> {
    await apiClient.delete(`/pre-thesis-topics/admin/${id}`);
    toast.success("Topic deleted successfully!");
  },
};

// Admin Pre-Thesis Management APIs
export const adminPreThesisService = {
  async getAll(filters?: {
    periodId?: string;
    instructorId?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
  }): Promise<PaginatedResponse<PreThesis>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    if (!params.has("page")) params.append("page", "1");
    if (!params.has("limit")) params.append("limit", "20");
    const response = await apiClient.get<PaginatedResponse<PreThesis>>(
      `/pre-thesis/admin/all?${params.toString()}`,
    );
    return response.data;
  },

  async getStats(
    periodId: string,
  ): Promise<{
    total: number;
    withSubmissions: number;
    withoutSubmissions: number;
  }> {
    const response = await apiClient.get(
      `/pre-thesis/admin/stats?periodId=${periodId}`,
    );
    return response.data;
  },
};

// Pre-Thesis Application APIs
export const applicationService = {
  /**
   * Get application statistics for a period (Admin only)
   * GET /pre-thesis-applications/stats
   */
  async getStats(periodId: string) {
    const response = await apiClient.get(`/pre-thesis-applications/stats?periodId=${periodId}`);
    return response.data;
  },

  /**
   * Get all applications (Admin only)
   * GET /pre-thesis-applications
   */
  async getAll(filters?: {
    status?: string;
    topicId?: string;
    periodId?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<PaginatedResponse<PreThesisApplication>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    // Set default pagination
    if (!params.has("page")) params.append("page", "1");
    if (!params.has("limit")) params.append("limit", "100");

    const response = await apiClient.get<
      PaginatedResponse<PreThesisApplication>
    >(`/pre-thesis-applications?${params.toString()}`);
    return response.data;
  },

  /**
   * Get student's own applications
   * GET /pre-thesis-applications/my
   */
  async getByStudent(periodId?: string): Promise<PreThesisApplication[]> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<PreThesisApplication[]>(
      `/pre-thesis-applications/student${params}`,
    );
    return response.data;
  },

  /**
   * Get instructor's applications (with optional filters)
   * GET /pre-thesis-applications/instructor/applications
   */
  async getInstructorApplications(filters?: {
    status?: string;
    periodId?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<PaginatedResponse<PreThesisApplication>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    // Set default pagination
    if (!params.has("page")) params.append("page", "1");
    if (!params.has("limit")) params.append("limit", "100");

    const response = await apiClient.get<
      PaginatedResponse<PreThesisApplication>
    >(`/pre-thesis-applications/instructor?${params.toString()}`);
    return response.data;
  },

  /**
   * Get pending reviews for instructor (convenience method)
   * GET /pre-thesis-applications/instructor/applications?status=PENDING_INSTRUCTOR_REVIEW
   */
  async getPendingReviews(periodId?: string): Promise<PreThesisApplication[]> {
    const response = await this.getInstructorApplications({
      status: "PENDING_INSTRUCTOR_REVIEW",
      periodId,
      limit: 100,
    });
    return response.data;
  },

  /**
   * Get instructor's accepted/verified students (convenience method)
   * GET /pre-thesis-applications/instructor/applications
   */
  async getMyStudents(periodId?: string): Promise<PreThesisApplication[]> {
    const response = await this.getInstructorApplications({
      periodId,
      limit: 100,
    });
    return response.data;
  },

  /**
   * Get application detail for instructor (with submissions)
   * GET /pre-thesis-applications/:id/instructor-detail
   */
  async getDetailForInstructor(
    applicationId: string,
  ): Promise<PreThesisApplication> {
    const response = await apiClient.get<PreThesisApplication>(
      `/pre-thesis-applications/${applicationId}/instructor-detail`,
    );
    return response.data;
  },

  /**
   * Apply for a pre-thesis topic
   * POST /pre-thesis-applications/apply
   * Note: No toast here - the ApplicationModal handles success feedback with a dedicated success screen
   */
  async create(data: ApplicationFormData): Promise<PreThesisApplication> {
    const payload = {
      topicId: data.topicId,
      motivationLetter: data.motivationLetter,
    };

    const response = await apiClient.post<PreThesisApplication>(
      "/pre-thesis-applications/apply",
      payload,
    );
    return response.data;
  },

  /**
   * Review an application (Instructor)
   * POST /pre-thesis-applications/review
   */
  async updateStatus(
    applicationId: string,
    status: RegistrationStatus,
    comment?: string,
  ): Promise<PreThesisApplication> {
    const response = await apiClient.post<PreThesisApplication>(
      `/pre-thesis-applications/review`,
      {
        applicationId,
        decision: status === "INSTRUCTOR_ACCEPTED" ? "ACCEPT" : "REJECT",
        comment,
      },
    );
    return response.data;
  },

  /**
   * Bulk review applications (Instructor)
   * POST /pre-thesis-applications/bulk-review
   */
  async bulkReview(
    applicationIds: string[],
    decision: 'ACCEPT' | 'REJECT',
    comment?: string,
  ): Promise<{ succeeded: string[]; failed: { id: string; reason: string }[] }> {
    const response = await apiClient.post<{ succeeded: string[]; failed: { id: string; reason: string }[] }>(
      `/pre-thesis-applications/bulk-review`,
      { applicationIds, decision, comment },
    );
    const { succeeded, failed } = response.data;
    if (succeeded.length > 0) {
      toast.success(`${succeeded.length} application${succeeded.length !== 1 ? 's' : ''} ${decision === 'ACCEPT' ? 'accepted' : 'denied'}`);
    }
    if (failed.length > 0) {
      toast.error(`${failed.length} application${failed.length !== 1 ? 's' : ''} failed`);
    }
    return response.data;
  },

  /**
   * Revoke an application (Admin)
   * POST /pre-thesis-applications/:id/revoke
   */
  async revoke(id: string, comment?: string): Promise<PreThesisApplication> {
    const response = await apiClient.post<PreThesisApplication>(
      `/pre-thesis-applications/${id}/revoke`,
      { comment },
    );
    toast.success("Application revoked successfully");
    return response.data;
  },

  /**
   * Withdraw/delete an application (Student)
   * DELETE /pre-thesis-applications/:id
   */
  async withdraw(id: string): Promise<void> {
    await apiClient.delete(`/pre-thesis-applications/${id}`);
    toast.success("Application withdrawn successfully");
  },

  /**
   * Delete an application (Admin)
   * DELETE /pre-thesis-applications/:id
   */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/pre-thesis-applications/${id}`);
    toast.success("Application deleted successfully");
  },

  /**
   * Get application detail with submissions (Student)
   * GET /pre-thesis-applications/:id/detail
   */
  async getDetail(applicationId: string): Promise<PreThesisApplication> {
    const response = await apiClient.get<PreThesisApplication>(
      `/pre-thesis-applications/${applicationId}/detail`,
    );
    return response.data;
  },

  /**
   * Admin update a pre-thesis application
   * PATCH /pre-thesis-applications/admin/:id
   */
  async adminUpdate(
    id: string,
    data: { adminComment: string }
  ): Promise<PreThesisApplication> {
    const response = await apiClient.patch<PreThesisApplication>(
      `/pre-thesis-applications/admin/${id}`,
      data,
    );
    toast.success("Comment saved");
    return response.data;
  },

};

// Pre-Thesis APIs (verified pre-thesis records with submissions)
export const preThesisService = {
  async getMyPreThesis(periodId?: string): Promise<PreThesis | null> {
    try {
      const params = periodId ? `?periodId=${periodId}` : "";
      const response = await apiClient.get<PreThesis>(
        `/pre-thesis/my${params}`,
      );
      return response.data;
    } catch {
      return null;
    }
  },

  async getById(id: string): Promise<PreThesis> {
    const response = await apiClient.get<PreThesis>(`/pre-thesis/${id}`);
    return response.data;
  },

  async submitDeliverable(
    preThesisId: string,
    data: PreThesisSubmissionFormData,
  ): Promise<PreThesisSubmission> {
    const formData = new FormData();
    formData.append("type", data.type);

    if (data.type === "REPORT" && data.file) {
      formData.append("file", data.file);
    } else if (data.type === "REPOSITORY") {
      if (data.repositoryUrl) {
        formData.append("repositoryUrl", data.repositoryUrl);
      }
      if (data.repositoryName) {
        formData.append("repositoryName", data.repositoryName);
      }
    }

    if (data.description) {
      formData.append("description", data.description);
    }

    const response = await apiClient.post<PreThesisSubmission>(
      `/pre-thesis/${preThesisId}/submissions`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    toast.success("Submission uploaded successfully!");
    return response.data;
  },

  async getSubmissions(preThesisId: string): Promise<PreThesisSubmission[]> {
    const response = await apiClient.get<PreThesisSubmission[]>(
      `/pre-thesis/${preThesisId}/submissions`,
    );
    return response.data;
  },

  async deleteSubmission(
    preThesisId: string,
    submissionId: string,
  ): Promise<void> {
    await apiClient.delete(
      `/pre-thesis/${preThesisId}/submissions/${submissionId}`,
    );
    toast.success("Submission deleted successfully!");
  },

  async downloadFile(submissionId: string): Promise<Blob> {
    const response = await axios.get(
      `${API_BASE_URL}/pre-thesis/files/${submissionId}`,
      {
        responseType: "blob",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
        },
      },
    );
    return response.data;
  },

  async getInstructorPreTheses(periodId?: string): Promise<PreThesis[]> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<PreThesis[]>(
      `/pre-thesis/instructor/students${params}`,
    );
    return response.data;
  },
};

// Reports APIs
export const reportService = {
  async getSummary(): Promise<DashboardStats> {
    const response = await apiClient.get<DashboardStats>("/reports/summary");
    return response.data;
  },

  async getInstructorLoad(): Promise<any[]> {
    const response = await apiClient.get("/reports/instructor-load");
    return response.data;
  },

  async getDepartmentStats(department?: string): Promise<any> {
    const params = department ? `?department=${department}` : "";
    const response = await apiClient.get(`/reports/department-stats${params}`);
    return response.data;
  },

  async exportToExcel(
    type: "topics" | "registrations" | "instructor-load",
  ): Promise<Blob> {
    const response = await axios.get(
      `${API_BASE_URL}/reports/export?type=${type}`,
      {
        responseType: "blob",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
        },
      },
    );
    return response.data;
  },
};

// Thesis APIs
export const thesisService = {
  // Student endpoints
  async getMyThesis(periodId?: string): Promise<Thesis | null> {
    try {
      const params = periodId ? `?periodId=${periodId}` : "";
      const response = await apiClient.get<Thesis>(
        `/thesis/my-thesis${params}`,
      );
      return response.data;
    } catch {
      return null;
    }
  },

  async getById(id: string): Promise<Thesis> {
    const response = await apiClient.get<Thesis>(`/thesis/${id}`);
    return response.data;
  },

  async uploadReport(
    thesisId: string,
    data: { file: File; description?: string },
  ): Promise<ThesisSubmission> {
    const formData = new FormData();
    formData.append("file", data.file);
    formData.append("type", "REPORT");
    if (data.description) {
      formData.append("description", data.description);
    }

    const response = await apiClient.post<ThesisSubmission>(
      `/thesis/${thesisId}/submit`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    toast.success("Report submitted successfully!");
    return response.data;
  },

  async addRepository(
    thesisId: string,
    data: {
      repositoryUrl: string;
      repositoryName?: string;
      description?: string;
    },
  ): Promise<ThesisSubmission> {
    const response = await apiClient.post<ThesisSubmission>(
      `/thesis/${thesisId}/submit`,
      {
        type: "REPOSITORY",
        repositoryUrl: data.repositoryUrl,
        repositoryName: data.repositoryName,
        description: data.description,
      },
    );
    toast.success("Repository added successfully!");
    return response.data;
  },

  async getSubmissions(
    thesisId: string,
  ): Promise<ThesisSubmission[]> {
    const response = await apiClient.get<ThesisSubmission[]>(
      `/thesis/${thesisId}/submissions`,
    );
    return response.data;
  },

  async deleteSubmission(
    thesisId: string,
    submissionId: string,
  ): Promise<void> {
    await apiClient.delete(`/thesis/${thesisId}/submissions/${submissionId}`);
    toast.success("Submission deleted!");
  },

  async updateThesis(
    thesisId: string,
    data: { notes?: string; customTitle?: string },
  ): Promise<Thesis> {
    const response = await apiClient.patch<Thesis>(`/thesis/${thesisId}`, data);
    return response.data;
  },

  // Download file
  async downloadFile(submissionId: string): Promise<Blob> {
    const response = await axios.get(
      `${API_BASE_URL}/thesis/files/${submissionId}`,
      {
        responseType: "blob",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
        },
      },
    );
    return response.data;
  },

  // Instructor endpoints
  async getInstructorStudents(
    periodId?: string,
    status?: ThesisStatus,
  ): Promise<Thesis[]> {
    const params = new URLSearchParams();
    if (periodId) params.append("periodId", periodId);
    if (status) params.append("status", status);
    const queryString = params.toString();
    const response = await apiClient.get<Thesis[]>(
      `/thesis/instructor/students${queryString ? `?${queryString}` : ""}`,
    );
    return response.data;
  },

  async getStudentThesis(thesisId: string): Promise<Thesis> {
    const response = await apiClient.get<Thesis>(
      `/thesis/instructor/students/${thesisId}`,
    );
    return response.data;
  },

  // Admin endpoints
  async getAllTheses(filters?: {
    periodId?: string;
    status?: ThesisStatus;
    enrollmentStatus?: import("../types").ThesisEnrollmentStatus;
    instructorId?: string;
    reviewerId?: string;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<PaginatedResponse<Thesis>> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          params.append(key, String(value));
        }
      });
    }
    const response = await apiClient.get<PaginatedResponse<Thesis>>(
      `/thesis/admin/all?${params.toString()}`,
    );
    return response.data;
  },

  async bulkMarkSubmitted(
    thesisIds: string[],
  ): Promise<{ succeeded: string[]; failed: { id: string; reason: string }[] }> {
    const response = await apiClient.post<{
      succeeded: string[];
      failed: { id: string; reason: string }[];
    }>("/thesis/admin/bulk-submitted", { thesisIds });
    const count = response.data.succeeded.length;
    if (count > 0) {
      toast.success(`${count} thesis(es) marked as submitted.`);
    }
    return response.data;
  },

  async markCompleted(thesisId: string): Promise<Thesis> {
    const response = await apiClient.post<Thesis>(
      `/thesis/admin/${thesisId}/complete`,
    );
    toast.success("Thesis marked as completed!");
    return response.data;
  },

  async markDropped(thesisId: string): Promise<Thesis> {
    const response = await apiClient.post<Thesis>(
      `/thesis/instructor/${thesisId}/drop`,
    );
    toast.success("Thesis marked as dropped.");
    return response.data;
  },

  async getStats(periodId: string): Promise<ThesisStats> {
    const response = await apiClient.get<ThesisStats>(
      `/thesis/admin/stats?semesterId=${periodId}`,
    );
    return response.data;
  },

  // Admin enrollment verification endpoints
  async getEnrollmentStats(
    periodId: string,
  ): Promise<import("../types").ThesisEnrollmentStats> {
    const response = await apiClient.get<import("../types").ThesisEnrollmentStats>(
      "/thesis/admin/enrollment-stats",
      { params: { periodId } },
    );
    return response.data;
  },

  async verifyEnrollment(
    thesisId: string,
    data: {
      status: import("../types").ThesisEnrollmentStatus;
      adminComment?: string;
      creditsVerified?: number;
    },
  ): Promise<Thesis> {
    const response = await apiClient.post<Thesis>(
      `/thesis/admin/${thesisId}/verify-enrollment`,
      data,
    );
    toast.success("Thesis enrollment verified successfully!");
    return response.data;
  },

  async revokeEnrollment(thesisId: string, comment?: string): Promise<Thesis> {
    const response = await apiClient.post<Thesis>(
      `/thesis/admin/${thesisId}/revoke-enrollment`,
      { comment },
    );
    toast.success("Thesis enrollment revoked!");
    return response.data;
  },

  async bulkRevokeEnrollments(
    thesisIds: string[],
    comment?: string,
  ): Promise<{ revoked: number }> {
    const response = await apiClient.post<{ revoked: number }>(
      "/thesis/admin/bulk-revoke-enrollment",
      { thesisIds, comment },
    );
    toast.success(`${response.data.revoked} enrollment(s) revoked.`);
    return response.data;
  },

  async lookupStudent(userId: string): Promise<{ id: string; userId: string; fullName: string }> {
    const response = await apiClient.get(`/thesis/student-lookup/${encodeURIComponent(userId)}`);
    return response.data;
  },

  // New: Manual thesis creation (instructor-created)
  async createManual(data: CreateManualThesisData): Promise<Thesis> {
    const response = await apiClient.post<Thesis>("/thesis", data);
    toast.success("Thesis project created successfully!");
    return response.data;
  },

  // New: Update student contact information
  async updateStudentContact(
    thesisId: string,
    data: StudentContactData,
  ): Promise<Thesis> {
    const response = await apiClient.patch<Thesis>(
      `/thesis/${thesisId}/info`,
      data,
    );
    toast.success("Contact information updated successfully!");
    return response.data;
  },

  // New: Update thesis info (title, goals, requirements, contact info)
  async updateThesisInfo(
    thesisId: string,
    data: import("../types").UpdateThesisInfoData,
  ): Promise<Thesis> {
    const response = await apiClient.patch<Thesis>(
      `/thesis/${thesisId}/info`,
      data,
    );
    toast.success("Thesis information updated successfully!");
    return response.data;
  },

  // Admin: update thesis info without membership check
  async adminUpdateThesisInfo(
    thesisId: string,
    data: import("../types").UpdateThesisInfoData,
  ): Promise<Thesis> {
    const response = await apiClient.patch<Thesis>(
      `/thesis/admin/${thesisId}/info`,
      data,
    );
    toast.success("Thesis information updated");
    return response.data;
  },
};

// Document Generation Service
export const documentService = {
  /**
   * Download topic registration form for a verified registration
   * @param registrationId - UUID of the registration
   * @returns Blob containing the DOCX file
   */
  async downloadTopicRegistrationForm(registrationId: string): Promise<void> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/documents/registration/${registrationId}/topic-registration-form`,
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
          },
        },
      );

      // Extract filename from Content-Disposition header or use default
      const contentDisposition = response.headers["content-disposition"];
      let filename = "topic-registration.docx";
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Document downloaded successfully!");
    } catch (error) {
      toast.error("Failed to download document");
      throw error;
    }
  },

  /**
   * List available document templates (Admin only)
   * @returns Array of template filenames
   */
  async listTemplates(): Promise<string[]> {
    const response = await apiClient.get<{ templates: string[] }>(
      "/documents/templates",
    );
    return response.data.templates;
  },
};

// Thesis Registration Form Signature Service
export const registrationFormService = {
  async uploadStudentSignature(
    thesisId: string,
    signatureBlob: Blob,
  ): Promise<void> {
    const formData = new FormData();
    formData.append(
      "signature",
      signatureBlob,
      "student-signature.png",
    );

    await apiClient.post(
      `/thesis-registration-forms/${thesisId}/student-signature`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    toast.success("Signature uploaded successfully!");
  },

  async uploadInstructorSignature(
    thesisId: string,
    signatureBlob: Blob,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("signature", signatureBlob, "instructor-signature.png");

    await apiClient.post(
      `/thesis-registration-forms/${thesisId}/instructor-signature`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    toast.success("Instructor signature uploaded successfully!");
  },

  async getSignatureStatus(
    thesisId: string,
  ): Promise<import("../types").RegistrationFormSignatureStatus> {
    const response = await apiClient.get(
      `/thesis-registration-forms/${thesisId}/status`,
    );
    return response.data;
  },

  async downloadFormWithoutSignatures(thesisId: string): Promise<void> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/thesis-registration-forms/${thesisId}/download/base`,
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
          },
        },
      );

      const contentDisposition = response.headers["content-disposition"];
      let filename = "topic-registration-unsigned.docx";
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Registration form downloaded successfully!");
    } catch (error) {
      toast.error("Failed to download form");
      throw error;
    }
  },

  async downloadFormWithSignatures(thesisId: string): Promise<void> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/thesis-registration-forms/${thesisId}/download/signed`,
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
          },
        },
      );

      const contentDisposition = response.headers["content-disposition"];
      let filename = "topic-registration-signed.docx";
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Signed registration form downloaded successfully!");
    } catch (error) {
      toast.error("Failed to download signed form");
      throw error;
    }
  },

  async deleteStudentSignature(
    thesisId: string,
  ): Promise<void> {
    await apiClient.delete(
      `/thesis-registration-forms/${thesisId}/student-signature`,
    );
    toast.success("Signature deleted successfully!");
  },

  async deleteInstructorSignature(thesisId: string): Promise<void> {
    await apiClient.delete(
      `/thesis-registration-forms/${thesisId}/instructor-signature`,
    );
    toast.success("Instructor signature deleted successfully!");
  },
};

// Batch Requirement APIs
export const batchRequirementService = {
  async getAll(
    filters?: FilterBatchRequirementsDto,
  ): Promise<BatchRequirement[]> {
    const response = await apiClient.get<BatchRequirement[]>(
      "/batch-requirements",
      { params: filters },
    );
    return response.data;
  },

  async create(data: CreateBatchRequirementDto): Promise<BatchRequirement> {
    const response = await apiClient.post<BatchRequirement>(
      "/batch-requirements",
      data,
    );
    toast.success(
      `Credit requirement created for ${data.major} batch ${data.batchYear}`,
    );
    return response.data;
  },

  async createBatch(batchYear: number): Promise<BatchRequirement[]> {
    const response = await apiClient.post<BatchRequirement[]>(
      "/batch-requirements/batch",
      { batchYear },
    );
    toast.success(
      `Batch requirements created for all majors (Batch ${batchYear})`,
    );
    return response.data;
  },

  async update(
    id: string,
    data: UpdateBatchRequirementDto,
  ): Promise<BatchRequirement> {
    const response = await apiClient.patch<BatchRequirement>(
      `/batch-requirements/${id}`,
      data,
    );
    toast.success("Batch requirement updated successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/batch-requirements/${id}`);
    toast.success("Batch requirement deleted successfully!");
  },

  async deleteBatch(batchYear: number): Promise<void> {
    await apiClient.delete(`/batch-requirements/batch/${batchYear}`);
    toast.success(
      `All requirements for Batch ${batchYear} deleted successfully!`,
    );
  },
};

// Course Enrollments APIs
export const courseEnrollmentService = {
  async uploadExcel(
    periodId: string,
    courseType: CourseType,
    file: File,
  ): Promise<EnrollmentBatch> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("periodId", periodId);

    // Use different endpoints based on course type
    const endpoint =
      courseType === "PRE_THESIS"
        ? "/course-enrollments/pre-thesis/upload"
        : "/course-enrollments/thesis/upload";

    const response = await apiClient.post<EnrollmentBatch>(endpoint, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    toast.success("Excel file uploaded successfully!");
    return response.data;
  },

  async getBatches(
    periodId?: string,
    courseType?: CourseType,
    page?: number,
    limit?: number,
  ): Promise<EnrollmentPaginatedResponse<EnrollmentBatch>> {
    const response = await apiClient.get<EnrollmentPaginatedResponse<EnrollmentBatch>>(
      "/course-enrollments/batches",
      {
        params: { periodId, courseType, page, limit },
      },
    );
    return response.data;
  },

  async getEnrollments(
    periodId?: string,
    courseType?: CourseType,
    batchId?: string,
    page?: number,
    limit?: number,
    search?: string,
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
    creditsFilter?: 'all' | 'no_credits' | 'has_credits',
  ): Promise<EnrollmentPaginatedResponse<CourseEnrollment>> {
    const response = await apiClient.get<EnrollmentPaginatedResponse<CourseEnrollment>>(
      "/course-enrollments",
      {
        params: {
          periodId,
          courseType,
          batchId,
          page,
          limit,
          search: search || undefined,
          sortBy: sortBy || undefined,
          sortOrder: sortOrder || undefined,
          creditsFilter: creditsFilter && creditsFilter !== 'all' ? creditsFilter : undefined,
        },
      },
    );
    return response.data;
  },

  async bulkDelete(ids: string[]): Promise<{ deleted: number }> {
    const response = await apiClient.delete("/course-enrollments/bulk", {
      data: { ids },
    });
    toast.success(`${response.data.deleted} enrollment(s) deleted.`);
    return response.data;
  },

  async bulkUpdateCredits(
    ids: string[],
    credits: number,
  ): Promise<{ updated: number; reverified: number }> {
    const response = await apiClient.patch("/course-enrollments/bulk-credits", {
      ids,
      credits,
    });
    toast.success(`Credits updated for ${response.data.updated} enrollment(s).`);
    return response.data;
  },

  async updateCredits(
    enrollmentId: string,
    credits: number,
  ): Promise<{ courseEnrollment: CourseEnrollment; summary: { updatedEnrollments: number; status: string } }> {
    const response = await apiClient.patch(
      `/course-enrollments/${enrollmentId}/credits`,
      { credits },
    );
    toast.success("Credits updated and verification re-triggered.");
    return response.data;
  },
};

// Verification Discrepancies APIs
export const verificationDiscrepancyService = {
  async getAll(filters?: {
    periodId?: string;
    courseType?: CourseType;
    status?: DiscrepancyStatus;
    discrepancyType?: DiscrepancyType;
    search?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<EnrollmentPaginatedResponse<VerificationDiscrepancy>> {
    const response = await apiClient.get<EnrollmentPaginatedResponse<VerificationDiscrepancy>>(
      "/verification-discrepancies",
      { params: filters },
    );
    return response.data;
  },

  async getStatistics(periodId: string): Promise<DiscrepancyStatistics> {
    const response = await apiClient.get<DiscrepancyStatistics>(
      "/verification-discrepancies/statistics",
      {
        params: { periodId },
      },
    );
    return response.data;
  },

  async resolve(
    id: string,
    resolution: string,
  ): Promise<VerificationDiscrepancy> {
    const response = await apiClient.put<VerificationDiscrepancy>(
      `/verification-discrepancies/${id}/resolve`,
      {
        resolution,
      },
    );
    toast.success("Discrepancy resolved successfully!");
    return response.data;
  },

  async resolveWithAction(
    id: string,
    action: DiscrepancyAction,
    resolution: string,
  ): Promise<VerificationDiscrepancy> {
    const response = await apiClient.put<VerificationDiscrepancy>(
      `/verification-discrepancies/${id}/resolve`,
      { resolution, action },
    );
    const messages: Record<DiscrepancyAction, string> = {
      RESOLVE: "Discrepancy resolved successfully!",
      IGNORE: "Discrepancy ignored!",
      REMOVE_APPLICATION: "Application revoked and discrepancy resolved.",
      GRANT_EXEMPTION: "Exemption granted and discrepancy resolved.",
      AWAITING_STUDENT: "Note saved. Awaiting student action.",
    };
    toast.success(messages[action]);
    return response.data;
  },

  async addNote(
    id: string,
    note: string,
  ): Promise<VerificationDiscrepancy> {
    const response = await apiClient.put<VerificationDiscrepancy>(
      `/verification-discrepancies/${id}/add-note`,
      { note },
    );
    toast.success("Note saved. Awaiting student action.");
    return response.data;
  },

  async ignore(id: string): Promise<VerificationDiscrepancy> {
    const response = await apiClient.put<VerificationDiscrepancy>(
      `/verification-discrepancies/${id}/ignore`,
    );
    toast.success("Discrepancy ignored!");
    return response.data;
  },

  async bulkResolve(
    ids: string[],
    resolution: string,
  ): Promise<{ resolved: number }> {
    const response = await apiClient.post("/verification-discrepancies/bulk-resolve", {
      ids,
      resolution,
    });
    toast.success(`${response.data.resolved} discrepancy(ies) resolved.`);
    return response.data;
  },

  async bulkIgnore(ids: string[]): Promise<{ ignored: number }> {
    const response = await apiClient.post("/verification-discrepancies/bulk-ignore", {
      ids,
    });
    toast.success(`${response.data.ignored} discrepancy(ies) ignored.`);
    return response.data;
  },

  async bulkAction(
    ids: string[],
    action: DiscrepancyAction,
    resolution?: string,
  ): Promise<{ count: number }> {
    const response = await apiClient.post<{ count: number }>(
      "/verification-discrepancies/bulk-action",
      { ids, action, resolution },
    );
    const messages: Record<DiscrepancyAction, string> = {
      RESOLVE: `${response.data.count} discrepancy(ies) resolved.`,
      IGNORE: `${response.data.count} discrepancy(ies) ignored.`,
      REMOVE_APPLICATION: `${response.data.count} application(s) revoked.`,
      GRANT_EXEMPTION: `${response.data.count} exemption(s) granted.`,
      AWAITING_STUDENT: `Note added to ${response.data.count} discrepancy(ies).`,
    };
    toast.success(messages[action]);
    return response.data;
  },
};

// ============ Notifications ============
import type { AppNotification } from "../types/notification";

export const notificationService = {
  async getNotifications(filters?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<PaginatedResponse<AppNotification>> {
    const params = new URLSearchParams();
    if (filters?.page) params.append("page", String(filters.page));
    if (filters?.limit) params.append("limit", String(filters.limit));
    if (filters?.unreadOnly) params.append("unreadOnly", "true");
    const response = await apiClient.get<PaginatedResponse<AppNotification>>(
      `/notifications?${params.toString()}`
    );
    return response.data;
  },

  async getUnreadCount(): Promise<number> {
    const response = await apiClient.get<{ count: number }>(
      "/notifications/unread-count"
    );
    return response.data.count;
  },

  async markAsRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
  },
};

// ============ DOMAIN SERVICE ============

export const domainService = {
  async getAll(params: {
    includeInactive?: boolean;
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<PaginatedResponse<Domain>> {
    const query = new URLSearchParams();
    if (params.includeInactive) query.set('includeInactive', 'true');
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);
    const response = await apiClient.get<PaginatedResponse<Domain>>(
      `/domains?${query.toString()}`
    );
    return response.data;
  },

  async search(query: string): Promise<Domain[]> {
    const response = await apiClient.get<PaginatedResponse<Domain>>(
      `/domains?search=${encodeURIComponent(query)}&limit=20`
    );
    return response.data.data;
  },

  async getOne(id: string): Promise<Domain> {
    const response = await apiClient.get<Domain>(`/domains/${id}`);
    return response.data;
  },

  async create(data: { name: string }): Promise<Domain> {
    const response = await apiClient.post<Domain>("/domains", data);
    toast.success("Domain created");
    return response.data;
  },

  async update(
    id: string,
    data: { name?: string; isActive?: boolean }
  ): Promise<Domain> {
    const response = await apiClient.patch<Domain>(`/domains/${id}`, data);
    toast.success("Domain updated");
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/domains/${id}`);
    toast.success("Domain deactivated");
  },

  async requestDomain(data: { name: string; reason?: string }): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>("/domains/request", data);
    toast.success("Domain request submitted to admin");
    return response.data;
  },
};

// ============ DOMAIN GROUP SERVICE ============

export const domainGroupService = {
  async getAll(params: {
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<PaginatedResponse<DomainGroup>> {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const response = await apiClient.get<PaginatedResponse<DomainGroup>>(
      `/domain-groups?${query.toString()}`
    );
    return response.data;
  },

  async getOne(id: string): Promise<DomainGroup> {
    const response = await apiClient.get<DomainGroup>(`/domain-groups/${id}`);
    return response.data;
  },

  async create(data: { name: string; description?: string; domainIds?: string[] }): Promise<DomainGroup> {
    const response = await apiClient.post<DomainGroup>("/domain-groups", data);
    toast.success("Domain group created");
    return response.data;
  },

  async update(id: string, data: { name?: string; description?: string; domainIds?: string[] }): Promise<DomainGroup> {
    const response = await apiClient.patch<DomainGroup>(`/domain-groups/${id}`, data);
    toast.success("Domain group updated");
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/domain-groups/${id}`);
    toast.success("Domain group deleted");
  },

  async addDomains(groupId: string, domainIds: string[]): Promise<DomainGroup> {
    const response = await apiClient.post<DomainGroup>(`/domain-groups/${groupId}/domains`, { domainIds });
    toast.success("Domains added to group");
    return response.data;
  },

  async removeDomains(groupId: string, domainIds: string[]): Promise<DomainGroup> {
    const response = await apiClient.delete<DomainGroup>(`/domain-groups/${groupId}/domains`, {
      data: { domainIds },
    });
    toast.success("Domains removed from group");
    return response.data;
  },
};

// ============ INSTRUCTOR SERVICE ============

export const instructorService = {
  async getAll(periodId?: string, search?: string): Promise<InstructorProfile[]> {
    const params: Record<string, string> = {};
    if (periodId) params.periodId = periodId;
    if (search?.trim()) params.search = search.trim();
    const response = await apiClient.get<InstructorProfile[]>("/instructors", {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return response.data;
  },

  async getProfile(): Promise<InstructorProfile> {
    const response = await apiClient.get<InstructorProfile>(
      "/instructors/profile"
    );
    return response.data;
  },

  async updateProfile(data: {
    academicTitle?: string;
    domainIds?: string[];
  }): Promise<InstructorProfile> {
    const response = await apiClient.patch<InstructorProfile>(
      "/instructors/profile",
      data
    );
    toast.success("Profile updated");
    return response.data;
  },

  async preRegister(data: {
    userId: string;
    fullName: string;
    email: string;
    academicTitle?: string;
  }): Promise<InstructorProfile> {
    const response = await apiClient.post<InstructorProfile>(
      "/instructors/pre-register",
      data
    );
    toast.success("Instructor pre-registered");
    return response.data;
  },

  async adminUpdate(
    id: string,
    data: {
      fullName?: string;
      email?: string;
      academicTitle?: string;
      domainIds?: string[];
    }
  ): Promise<InstructorProfile> {
    const response = await apiClient.patch<InstructorProfile>(
      `/instructors/admin/${id}`,
      data
    );
    toast.success("Instructor updated");
    return response.data;
  },

  async saveSignature(signatureBlob: Blob): Promise<void> {
    const formData = new FormData();
    formData.append("signature", signatureBlob, "signature.png");
    await apiClient.post("/instructors/saved-signature", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  async getSavedSignature(): Promise<Blob | null> {
    try {
      const response = await apiClient.get("/instructors/saved-signature", {
        responseType: "blob",
      });
      if (response.status === 204 || !response.data || (response.data as Blob).size === 0) {
        return null;
      }
      return response.data;
    } catch {
      return null;
    }
  },

  async deleteSavedSignature(): Promise<void> {
    await apiClient.delete("/instructors/saved-signature");
  },
};

// ============ THESIS REVIEWER SERVICE ============

export const thesisReviewerService = {
  async assign(data: {
    thesisId: string;
    reviewerId: string;
  }): Promise<ThesisReviewer> {
    const response = await apiClient.post<ThesisReviewer>(
      "/thesis-reviewers",
      data
    );
    toast.success("Reviewer assigned");
    return response.data;
  },

  async remove(thesisId: string): Promise<void> {
    await apiClient.delete(`/thesis-reviewers/${thesisId}`);
    toast.success("Reviewer removed");
  },

  async getReviewer(thesisId: string): Promise<ThesisReviewer | null> {
    const response = await apiClient.get<ThesisReviewer | null>(
      `/thesis-reviewers/thesis/${thesisId}`
    );
    return response.data;
  },

  async getSuggestions(thesisId: string): Promise<ReviewerSuggestion[]> {
    const response = await apiClient.get<ReviewerSuggestion[]>(
      `/thesis-reviewers/suggestions/${thesisId}`
    );
    return response.data;
  },

  async getWorkload(
    periodId?: string
  ): Promise<
    { reviewer: { id: string; fullName: string }; thesisCount: number }[]
  > {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get(`/thesis-reviewers/workload${params}`);
    return response.data;
  },

  async bulkAssign(data: {
    thesisIds: string[];
    reviewerId: string;
  }): Promise<BulkAssignReviewerResponse> {
    const response = await apiClient.post<BulkAssignReviewerResponse>(
      "/thesis-reviewers/bulk-assign",
      data
    );
    const { succeeded, failed } = response.data;
    if (succeeded.length > 0) {
      toast.success(`Reviewer assigned to ${succeeded.length} thesis(es)`);
    }
    if (failed.length > 0) {
      toast.error(`${failed.length} thesis(es) failed assignment`);
    }
    return response.data;
  },

  async getBulkSuggestions(
    thesisIds: string[]
  ): Promise<ReviewerSuggestion[]> {
    const response = await apiClient.get<ReviewerSuggestion[]>(
      `/thesis-reviewers/bulk-suggestions?thesisIds=${thesisIds.join(",")}`
    );
    return response.data;
  },

  async generatePlan(data: {
    periodId: string;
    maxReviewLoad?: number;
    balanceWeight?: number;
    availableReviewerIds?: string[];
  }): Promise<ReviewerPlan> {
    const response = await apiClient.post<ReviewerPlan>(
      "/thesis-reviewers/generate-plan",
      data
    );
    return response.data;
  },

  async applyPlan(data: {
    periodId: string;
    assignments: { thesisId: string; reviewerId: string }[];
  }): Promise<BulkAssignReviewerResponse> {
    const response = await apiClient.post<BulkAssignReviewerResponse>(
      "/thesis-reviewers/apply-plan",
      data
    );
    const { succeeded, failed } = response.data;
    if (succeeded.length > 0) {
      toast.success(
        `Reviewer plan applied: ${succeeded.length} assignment(s) created`
      );
    }
    if (failed.length > 0) {
      toast.error(`${failed.length} assignment(s) failed`);
    }
    return response.data;
  },

  async saveDraft(data: {
    periodId: string;
    assignments: { thesisId: string; reviewerId: string }[];
    config?: { maxReviewLoad?: number; availableReviewerIds?: string[] };
  }): Promise<void> {
    await apiClient.post("/thesis-reviewers/draft", data);
  },

  async getDraft(periodId: string): Promise<import("../types").ReviewerPlanDraft | null> {
    const response = await apiClient.get<import("../types").ReviewerPlanDraft | null>(
      `/thesis-reviewers/draft?periodId=${periodId}`
    );
    return response.data;
  },

  async deleteDraft(periodId: string): Promise<void> {
    await apiClient.delete(`/thesis-reviewers/draft?periodId=${periodId}`);
    toast.success("Draft discarded");
  },
};

// ============ THESIS GRADE SERVICE ============

export const thesisGradeService = {
  async submitSupervisorGrade(data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }): Promise<void> {
    await apiClient.post("/thesis-grades/supervisor", data);
    toast.success("Supervisor grade submitted");
  },

  async submitReviewerGrade(data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }): Promise<void> {
    await apiClient.post("/thesis-grades/reviewer", data);
    toast.success("Reviewer grade submitted");
  },

  async submitCouncilGrade(data: {
    thesisId: string;
    criteria: { criterionIndex: number; score: number }[];
    comment?: string;
  }): Promise<void> {
    await apiClient.post("/thesis-grades/council", data);
    toast.success("Committee grade submitted");
  },

  async getGradingCriteria(): Promise<CommitteeCriterion[]> {
    const response = await apiClient.get<CommitteeCriterion[]>(
      "/thesis-grades/grading-criteria"
    );
    return response.data;
  },

  async getMyGrades(periodId?: string): Promise<MyPendingGrades> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<MyPendingGrades>(
      `/thesis-grades/my-grades${params}`
    );
    return response.data;
  },

  async getGrades(thesisId: string): Promise<ThesisGradeSummary> {
    const response = await apiClient.get<ThesisGradeSummary>(
      `/thesis-grades/thesis/${thesisId}`
    );
    return response.data;
  },

  async getPeriodSummary(
    periodId: string
  ): Promise<PeriodGradeSummaryItem[]> {
    const response = await apiClient.get<PeriodGradeSummaryItem[]>(
      `/thesis-grades/period-summary?periodId=${periodId}`
    );
    return response.data;
  },
};

// ============ DEFENSE COMMITTEE SERVICE ============

export const defenseCommitteeService = {
  async create(data: {
    periodId: string;
    name: string;
    members: { userId: string; role: string }[];
  }): Promise<DefenseCommittee> {
    const response = await apiClient.post<DefenseCommittee>(
      "/defense-councils",
      data
    );
    toast.success("Defense committee created");
    return response.data;
  },

  async getByPeriod(periodId: string): Promise<DefenseCommittee[]> {
    const response = await apiClient.get<DefenseCommittee[]>(
      `/defense-councils?periodId=${periodId}`
    );
    return response.data;
  },

  async getOne(id: string): Promise<DefenseCommittee> {
    const response = await apiClient.get<DefenseCommittee>(
      `/defense-councils/${id}`
    );
    return response.data;
  },

  async assignTheses(
    committeeId: string,
    thesisIds: string[]
  ): Promise<void> {
    await apiClient.post(`/defense-councils/${committeeId}/assign-theses`, {
      thesisIds,
    });
    toast.success("Theses assigned to committee");
  },

  async removeThesis(committeeId: string, thesisId: string): Promise<void> {
    await apiClient.delete(
      `/defense-councils/${committeeId}/theses/${thesisId}`
    );
    toast.success("Thesis removed from committee");
  },

  async remove(committeeId: string): Promise<void> {
    await apiClient.delete(`/defense-councils/${committeeId}`);
    toast.success("Committee deleted");
  },

  async getSuggestions(
    periodId: string
  ): Promise<import("../types").CommitteeMemberSuggestion[]> {
    const response = await apiClient.get<
      import("../types").CommitteeMemberSuggestion[]
    >(`/defense-councils/suggestions?periodId=${periodId}`);
    return response.data;
  },

  async getGenerationOverview(
    periodId: string
  ): Promise<import("../types").GenerationOverview> {
    const response = await apiClient.get<
      import("../types").GenerationOverview
    >(`/defense-councils/generation-overview?periodId=${periodId}`);
    return response.data;
  },

  async generateDraft(data: {
    periodId: string;
    maxThesesPerCouncil?: number;
    councilSize?: number;
    chairCandidates?: { userId: string; maxCouncils?: number }[];
  }): Promise<import("../types").GenerateDraftResponse> {
    const response = await apiClient.post<import("../types").GenerateDraftResponse>(
      "/defense-councils/generate",
      data
    );
    return response.data;
  },

  async checkFeasibility(data: {
    periodId: string;
    maxThesesPerCouncil?: number;
    councilSize?: number;
    chairCandidates?: { userId: string; maxCouncils?: number }[];
  }): Promise<{
    feasible: boolean;
    reasons: string[];
    councilEstimate: number;
    eligibleThesesCount: number;
  }> {
    const response = await apiClient.post<{
      feasible: boolean;
      reasons: string[];
      councilEstimate: number;
      eligibleThesesCount: number;
    }>("/defense-councils/check-feasibility", data);
    return response.data;
  },

  async saveDraft(data: {
    periodId: string;
    committees: { name: string; members: { userId: string; role: string }[]; thesisIds: string[] }[];
    config?: { maxThesesPerCouncil?: number; councilSize?: number };
  }): Promise<void> {
    await apiClient.post("/defense-councils/draft", data);
    toast.success("Committee suggestion draft saved");
  },

  async getDraft(periodId: string): Promise<import("../types").CommitteeDraft | null> {
    const response = await apiClient.get<import("../types").CommitteeDraft | null>(
      `/defense-councils/draft?periodId=${periodId}`
    );
    return response.data;
  },

  async deleteDraft(periodId: string): Promise<void> {
    await apiClient.delete(`/defense-councils/draft?periodId=${periodId}`);
    toast.success("Draft discarded");
  },

  async bulkCreate(data: {
    periodId: string;
    councils: {
      name: string;
      members: { userId: string; role: string }[];
      thesisIds: string[];
    }[];
  }): Promise<import("../types").DefenseCommittee[]> {
    const response = await apiClient.post<import("../types").DefenseCommittee[]>(
      "/defense-councils/bulk-create",
      data
    );
    toast.success(`${data.councils.length} committees created successfully`);
    return response.data;
  },
};

// Export the API client for custom requests
export default apiClient;
