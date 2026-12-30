import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import AppProvider from './providers/AppProvider.jsx';
import { routes } from './router.jsx';

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
