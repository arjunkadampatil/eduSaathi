import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

// One mutation for admin actions: calls the API, refreshes the given queries and toasts the result.
export function useAdminAction(invalidate = []) {
  const toast = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }) => api[method](path, body),
    onSuccess: (_data, { success }) => {
      invalidate.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
      if (success) toast.success(success);
    },
    onError: (err) => toast.error(err.message),
  });
}
