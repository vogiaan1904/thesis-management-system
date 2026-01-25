import axios, { AxiosInstance, AxiosError } from "axios";
import toast from "react-hot-toast";
import {
  ThesisTopic,
  ThesisApplication,
  RegistrationStatus,
  ApplicationFormData,
  TopicFormData,
  DashboardStats,
  PaginatedResponse,
  Period,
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
  BatchRequirementLookupDto,
  CreateManualThesisData,
  StudentContactData,
} from "../types";
import type {
  CourseType,
  CourseEnrollment,
  EnrollmentBatch,
  VerificationDiscrepancy,
  DiscrepancyType,
  DiscrepancyStatus,
  DiscrepancyStatistics,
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
      const message =
        error.response?.data?.message || "Conflict error occurred.";
      toast.error(message);
    } else if (error.response?.status === 500) {
      toast.error("Server error. Please try again later.");
    } else if (error.code === "ERR_NETWORK") {
      toast.error("Network error. Please check your connection.");
    } else if (error.response?.data?.message) {
      // Show server error message if available
      const message = Array.isArray(error.response.data.message)
        ? error.response.data.message.join(", ")
        : error.response.data.message;
      toast.error(message);
    }
    return Promise.reject(error);
  },
);

// Auth APIs
export const authService = {
  async login(userId: string, password: string): Promise<AuthResponse> {
    console.log("authService.login called with userId:", userId);
    const response = await apiClient.post<AuthResponse>("/auth/login", {
      userId,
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

  async register(data: {
    userId: string;
    email: string;
    password: string;
    fullName: string;
    role: string;
    major?: string;
  }): Promise<any> {
    const response = await apiClient.post("/auth/register", data);
    return response.data;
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

  async getStats(id: string): Promise<any> {
    const response = await apiClient.get(`/periods/${id}/stats`);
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

// Topic Template APIs
export const templateService = {
  async getAll(includeInactive = false): Promise<TopicTemplate[]> {
    const params = includeInactive ? "?includeInactive=true" : "";
    const response = await apiClient.get<TopicTemplate[]>(
      `/topic-templates${params}`,
    );
    return response.data;
  },

  async getById(id: string): Promise<TopicTemplate> {
    const response = await apiClient.get<TopicTemplate>(
      `/topic-templates/${id}`,
    );
    return response.data;
  },

  async create(data: TopicTemplateFormData): Promise<TopicTemplate> {
    const response = await apiClient.post<TopicTemplate>(
      "/topic-templates",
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
      `/topic-templates/${id}`,
      data,
    );
    toast.success("Template updated successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/topic-templates/${id}`);
    toast.success("Template deleted!");
  },

  async cloneToPeriod(
    templateId: string,
    periodId: string,
    maxStudents?: number,
  ): Promise<ThesisTopic> {
    const response = await apiClient.post<ThesisTopic>(
      `/topic-templates/${templateId}/clone`,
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
    const response = await apiClient.post("/topic-templates/clone-bulk", {
      sourceTopicIds,
      targetPeriodId,
    });
    toast.success(`${response.data.cloned} topic(s) cloned successfully!`);
    return response.data;
  },
};

// Topic APIs
export const topicService = {
  async getAll(filters?: {
    semester?: string;
    periodId?: string;
    topicType?: string;
    programType?: string;
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ThesisTopic>> {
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

    const response = await apiClient.get<PaginatedResponse<ThesisTopic>>(
      `/topics?${params.toString()}`,
    );
    return response.data;
  },

  async getById(id: string): Promise<ThesisTopic> {
    const response = await apiClient.get<ThesisTopic>(`/topics/${id}`);
    return response.data;
  },

  async getByInstructor(periodId?: string): Promise<ThesisTopic[]> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<ThesisTopic[]>(
      `/topics/my-topics${params}`,
    );
    return response.data;
  },

  async create(data: TopicFormData): Promise<ThesisTopic> {
    const response = await apiClient.post<ThesisTopic>("/topics", data);
    toast.success("Topic created successfully!");
    return response.data;
  },

  async update(id: string, data: Partial<TopicFormData>): Promise<ThesisTopic> {
    const response = await apiClient.patch<ThesisTopic>(`/topics/${id}`, data);
    toast.success("Topic updated successfully!");
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/topics/${id}`);
    toast.success("Topic deleted successfully!");
  },
};

// Application/Registration APIs
export const applicationService = {
  async getAll(filters?: {
    status?: string;
    topicId?: string;
    periodId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ThesisApplication>> {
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

    const response = await apiClient.get<PaginatedResponse<ThesisApplication>>(
      `/registrations?${params.toString()}`,
    );
    return response.data;
  },

  async getByStudent(periodId?: string): Promise<ThesisApplication[]> {
    const params = periodId ? `?periodId=${periodId}` : "";
    const response = await apiClient.get<ThesisApplication[]>(
      `/registrations/my-applications${params}`,
    );
    return response.data;
  },

  async getPendingReviews(): Promise<ThesisApplication[]> {
    const response = await apiClient.get<ThesisApplication[]>(
      "/registrations/pending-reviews",
    );
    return response.data;
  },

  async getMyStudents(): Promise<ThesisApplication[]> {
    const response = await apiClient.get<ThesisApplication[]>(
      "/registrations/my-students",
    );
    return response.data;
  },

  async create(data: ApplicationFormData): Promise<ThesisApplication> {
    // TODO: Handle file upload separately if transcriptFile is provided
    const payload = {
      topicId: data.topicId,
      thesisTitle: data.thesisTitle,
      thesisGoals: data.thesisGoals,
      thesisRequirements: data.thesisRequirements,
      teamMember2Id: data.teamMember2Id,
      teamMember2Name: data.teamMember2Name,
      motivationLetter: data.motivationLetter,
      transcriptUrl: undefined, // File upload should be handled separately
    };

    const response = await apiClient.post<ThesisApplication>(
      "/registrations/apply",
      payload,
    );
    toast.success("Application submitted successfully!");
    return response.data;
  },

  async updateStatus(
    registrationId: string,
    status: RegistrationStatus,
    comment?: string,
  ): Promise<ThesisApplication> {
    const response = await apiClient.post<ThesisApplication>(
      "/registrations/review",
      {
        registrationId,
        decision: status === "INSTRUCTOR_ACCEPTED" ? "ACCEPT" : "REJECT",
        comment,
      },
    );
    return response.data;
  },

  async update(
    id: string,
    data: Partial<ApplicationFormData>,
  ): Promise<ThesisApplication> {
    const response = await apiClient.patch<ThesisApplication>(
      `/registrations/${id}`,
      data,
    );
    return response.data;
  },

  async withdraw(id: string): Promise<void> {
    await apiClient.delete(`/registrations/${id}`);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/registrations/${id}`);
    toast.success("Registration deleted successfully");
  },
};

// Verification APIs
export const verificationService = {
  async uploadFile(file: File, semester: string): Promise<any> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("semester", semester);

    const response = await apiClient.post("/verification/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  async getHistory(): Promise<any[]> {
    const response = await apiClient.get("/verification/history");
    return response.data;
  },

  async getLatest(): Promise<any> {
    const response = await apiClient.get("/verification/latest");
    return response.data;
  },

  async getBatch(batchId: string): Promise<any> {
    const response = await apiClient.get(`/verification/${batchId}`);
    return response.data;
  },

  async reprocessBatch(batchId: string): Promise<any> {
    const response = await apiClient.post(`/verification/process/${batchId}`);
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
    data: { file: File; phase: 1 | 2; description?: string },
  ): Promise<ThesisSubmission> {
    const formData = new FormData();
    formData.append("file", data.file);
    formData.append("type", "REPORT");
    formData.append("phase", String(data.phase));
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
      phase: 1 | 2;
      repositoryUrl: string;
      repositoryName?: string;
      description?: string;
    },
  ): Promise<ThesisSubmission> {
    const response = await apiClient.post<ThesisSubmission>(
      `/thesis/${thesisId}/submit`,
      {
        type: "REPOSITORY",
        phase: data.phase,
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
    phase?: number,
  ): Promise<ThesisSubmission[]> {
    const params = phase ? `?phase=${phase}` : "";
    const response = await apiClient.get<ThesisSubmission[]>(
      `/thesis/${thesisId}/submissions${params}`,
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
    search?: string;
    page?: number;
    limit?: number;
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

  async markCompleted(thesisId: string): Promise<Thesis> {
    const response = await apiClient.post<Thesis>(
      `/thesis/admin/${thesisId}/complete`,
    );
    toast.success("Thesis marked as completed!");
    return response.data;
  },

  async getStats(periodId: string): Promise<ThesisStats> {
    const response = await apiClient.get<ThesisStats>(
      `/thesis/admin/stats?periodId=${periodId}`,
    );
    return response.data;
  },

  // New: Manual thesis creation (instructor-created)
  async createManual(data: CreateManualThesisData): Promise<Thesis> {
    const response = await apiClient.post<Thesis>("/thesis/create-manual", data);
    toast.success("Thesis project created successfully!");
    return response.data;
  },

  // New: Update student contact information
  async updateStudentContact(
    thesisId: string,
    data: StudentContactData,
  ): Promise<Thesis> {
    const response = await apiClient.put<Thesis>(
      `/thesis/${thesisId}/student-contact`,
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

// Registration Form Signature Service
export const registrationFormService = {
  /**
   * Upload student signature for a registration form
   * @param registrationId - UUID of the registration
   * @param signatureBlob - PNG blob from canvas
   */
  async uploadStudentSignature(
    registrationId: string,
    signatureBlob: Blob,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("signature", signatureBlob, "student-signature.png");

    await apiClient.post(
      `/registration-forms/${registrationId}/student-signature`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    toast.success("Student signature uploaded successfully!");
  },

  /**
   * Upload instructor signature for a registration form
   * @param registrationId - UUID of the registration
   * @param signatureBlob - PNG blob from canvas
   */
  async uploadInstructorSignature(
    registrationId: string,
    signatureBlob: Blob,
  ): Promise<void> {
    const formData = new FormData();
    formData.append("signature", signatureBlob, "instructor-signature.png");

    await apiClient.post(
      `/registration-forms/${registrationId}/instructor-signature`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    toast.success("Instructor signature uploaded successfully!");
  },

  /**
   * Get signature status for a registration form
   * @param registrationId - UUID of the registration
   */
  async getSignatureStatus(
    registrationId: string,
  ): Promise<import("../types").RegistrationFormSignatureStatus> {
    const response = await apiClient.get(
      `/registration-forms/${registrationId}/status`,
    );
    return response.data;
  },

  /**
   * Download registration form without signatures
   * @param registrationId - UUID of the registration
   */
  async downloadFormWithoutSignatures(registrationId: string): Promise<void> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/registration-forms/${registrationId}/download/base`,
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
          },
        },
      );

      // Extract filename from Content-Disposition header
      const contentDisposition = response.headers["content-disposition"];
      let filename = "topic-registration-unsigned.docx";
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

      toast.success("Registration form downloaded successfully!");
    } catch (error) {
      toast.error("Failed to download form");
      throw error;
    }
  },

  /**
   * Download registration form with signatures
   * @param registrationId - UUID of the registration
   */
  async downloadFormWithSignatures(registrationId: string): Promise<void> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/registration-forms/${registrationId}/download/signed`,
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
          },
        },
      );

      // Extract filename from Content-Disposition header
      const contentDisposition = response.headers["content-disposition"];
      let filename = "topic-registration-signed.docx";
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

      toast.success("Signed registration form downloaded successfully!");
    } catch (error) {
      toast.error("Failed to download signed form");
      throw error;
    }
  },

  /**
   * Delete student signature from a registration form
   * @param registrationId - UUID of the registration
   */
  async deleteStudentSignature(registrationId: string): Promise<void> {
    await apiClient.delete(
      `/registration-forms/${registrationId}/student-signature`,
    );
    toast.success("Student signature deleted successfully!");
  },

  /**
   * Delete instructor signature from a registration form
   * @param registrationId - UUID of the registration
   */
  async deleteInstructorSignature(registrationId: string): Promise<void> {
    await apiClient.delete(
      `/registration-forms/${registrationId}/instructor-signature`,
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

  async getById(id: string): Promise<BatchRequirement> {
    const response = await apiClient.get<BatchRequirement>(
      `/batch-requirements/${id}`,
    );
    return response.data;
  },

  async lookup(
    params: BatchRequirementLookupDto,
  ): Promise<BatchRequirement | null> {
    const response = await apiClient.get<BatchRequirement | null>(
      "/batch-requirements/lookup",
      { params },
    );
    return response.data;
  },

  async create(data: CreateBatchRequirementDto): Promise<BatchRequirement> {
    const response = await apiClient.post<BatchRequirement>(
      "/batch-requirements",
      data,
    );
    toast.success("Batch requirement created successfully!");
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
    formData.append("courseType", courseType);

    const response = await apiClient.post<EnrollmentBatch>(
      "/course-enrollments/upload",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    toast.success("Excel file uploaded successfully!");
    return response.data;
  },

  async getBatches(
    periodId?: string,
    courseType?: CourseType,
  ): Promise<EnrollmentBatch[]> {
    const response = await apiClient.get<EnrollmentBatch[]>(
      "/course-enrollments/batches",
      {
        params: { periodId, courseType },
      },
    );
    return response.data;
  },

  async getEnrollments(
    periodId?: string,
    courseType?: CourseType,
    batchId?: string,
  ): Promise<CourseEnrollment[]> {
    const response = await apiClient.get<CourseEnrollment[]>(
      "/course-enrollments",
      {
        params: { periodId, courseType, batchId },
      },
    );
    return response.data;
  },

  async reprocessBatch(batchId: string): Promise<EnrollmentBatch> {
    const response = await apiClient.post<EnrollmentBatch>(
      `/course-enrollments/batches/${batchId}/reprocess`,
    );
    toast.success("Batch reprocessing started!");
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
  }): Promise<VerificationDiscrepancy[]> {
    const response = await apiClient.get<VerificationDiscrepancy[]>(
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

  async ignore(id: string): Promise<VerificationDiscrepancy> {
    const response = await apiClient.put<VerificationDiscrepancy>(
      `/verification-discrepancies/${id}/ignore`,
    );
    toast.success("Discrepancy ignored!");
    return response.data;
  },
};

// Export the API client for custom requests
export default apiClient;
