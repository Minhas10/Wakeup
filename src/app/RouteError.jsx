import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import ErrorState from '../components/common/ErrorState.jsx';

export default function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    console.error('A screen crashed', error);
  }, [error]);
  return <ErrorState onRetry={() => window.location.assign('/')} />;
}
