import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { batchRequirementService } from "../services/api";
import {
  FilterBatchRequirementsDto,
  BatchRequirementLookupDto,
  CreateBatchRequirementDto,
  UpdateBatchRequirementDto,
} from "../types";

/**
 * Hook to fetch all batch requirements
 */
export function useBatchRequirements(filters?: FilterBatchRequirementsDto) {
  return useQuery({
    queryKey: ["batch-requirements", filters],
    queryFn: async () => {
      return await batchRequirementService.getAll(filters);
    },
    enabled: true,
  });
}

/**
 * Hook to fetch a single batch requirement by ID
 */
export function useBatchRequirement(id: string) {
  return useQuery({
    queryKey: ["batch-requirement", id],
    queryFn: async () => {
      return await batchRequirementService.getById(id);
    },
    enabled: !!id,
  });
}

/**
 * Hook to lookup batch requirement by batch year, major, and program
 */
export function useBatchRequirementLookup(params: BatchRequirementLookupDto) {
  return useQuery({
    queryKey: ["batch-requirement-lookup", params],
    queryFn: async () => {
      return await batchRequirementService.lookup(params);
    },
    enabled: !!(params.batchYear && params.major),
  });
}

/**
 * Hook to create a new batch requirement
 */
export function useCreateBatchRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateBatchRequirementDto) => {
      return await batchRequirementService.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-requirements"] });
    },
  });
}

/**
 * Hook to create batch requirements for all majors at once
 */
export function useCreateBatchYear() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (batchYear: number) => {
      return await batchRequirementService.createBatch(batchYear);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-requirements"] });
    },
  });
}

/**
 * Hook to update a batch requirement
 */
export function useUpdateBatchRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateBatchRequirementDto;
    }) => {
      return await batchRequirementService.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-requirements"] });
      queryClient.invalidateQueries({ queryKey: ["batch-requirement"] });
    },
  });
}

/**
 * Hook to delete a batch requirement
 */
export function useDeleteBatchRequirement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await batchRequirementService.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-requirements"] });
    },
  });
}
