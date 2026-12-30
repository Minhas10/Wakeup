import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** Back to the screen before, or Home if this was the first screen. */
export function useGoBack() {
  const navigate = useNavigate();
  const { key } = useLocation();
  return useCallback(() => (key === 'default' ? navigate('/', { replace: true }) : navigate(-1)), [key, navigate]);
}
