import { Outlet } from 'react-router';
import BottomNavigation from '../../components/common/BottomNavigation.jsx';

export default function MainLayout() {
  return (
    <div className="flex h-full flex-col">
      <main className="flex-1 overflow-y-auto px-5 pt-[calc(var(--safe-top)+1.25rem)] pb-6">
        <div className="page-in mx-auto max-w-xl">
          <Outlet />
        </div>
      </main>
      <BottomNavigation />
    </div>
  );
}
