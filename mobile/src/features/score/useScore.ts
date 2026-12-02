import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { scoreApi } from '@/api/score';
import { useAuth } from '@/features/auth/AuthProvider';

export function useScoreApi() {
  const { request, user } = useAuth();
  return { api: useMemo(() => scoreApi(request), [request]), userId: user?.id };
}

// The key starts with 'assessments', so recording or deleting a result refreshes the score too.
export function useScore() {
  const { api, userId } = useScoreApi();
  return useQuery({ queryKey: ['assessments', 'score', userId], queryFn: api.score, enabled: !!userId });
}
