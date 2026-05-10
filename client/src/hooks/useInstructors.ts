import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorService } from "../services/api";

export function useInstructors(periodId?: string) {
  return useQuery({
    queryKey: ["instructors", periodId],
    queryFn: () => instructorService.getAll(periodId),
  });
}

export function useSearchInstructors(search: string, enabled: boolean = true) {
  return useQuery({
    queryKey: ["instructors", "search", search],
    queryFn: () => instructorService.getAll(undefined, search),
    enabled: enabled && search.trim().length > 0,
  });
}

export function useInstructorProfile() {
  return useQuery({
    queryKey: ["instructor-profile"],
    queryFn: () => instructorService.getProfile(),
  });
}

export function useUpdateInstructorProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { academicTitle?: string; domainIds?: string[] }) =>
      instructorService.updateProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructor-profile"] });
      queryClient.invalidateQueries({ queryKey: ["instructors"] });
    },
  });
}

export function useAdminUpdateInstructor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        fullName?: string;
        email?: string;
        academicTitle?: string;
        domainIds?: string[];
      };
    }) => instructorService.adminUpdate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructors"] });
    },
  });
}

export function usePreRegisterInstructor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      userId: string;
      fullName: string;
      email: string;
      academicTitle?: string;
    }) => instructorService.preRegister(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["instructors"] });
    },
  });
}
