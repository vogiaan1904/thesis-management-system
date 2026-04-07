import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorService } from "../services/api";

export function useInstructors(periodId?: string) {
  return useQuery({
    queryKey: ["instructors", periodId],
    queryFn: () => instructorService.getAll(periodId),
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
