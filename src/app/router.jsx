import { Navigate } from 'react-router';
import AlarmListPage from '../features/alarm/AlarmListPage.jsx';
import CreateAlarmPage from '../features/alarm/CreateAlarmPage.jsx';
import EditAlarmPage from '../features/alarm/EditAlarmPage.jsx';
import HomePage from '../features/home/HomePage.jsx';
import OnboardingPage from '../features/onboarding/OnboardingPage.jsx';
import SettingsPage from '../features/settings/SettingsPage.jsx';
import BedtimePage from '../features/sleep/BedtimePage.jsx';
import SleepDashboard from '../features/sleep/SleepDashboard.jsx';
import SleepReportPage from '../features/sleep/SleepReportPage.jsx';
import SleepSoundsPage from '../features/sleep/SleepSoundsPage.jsx';
import StatisticsPage from '../features/statistics/StatisticsPage.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import RootLayout from './layouts/RootLayout.jsx';
import RouteError from './RouteError.jsx';

export const routes = [
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/alarms', element: <AlarmListPage /> },
      { path: '/alarms/new', element: <CreateAlarmPage /> },
      { path: '/alarms/:id', element: <EditAlarmPage /> },
      { path: '/sleep/sounds', element: <SleepSoundsPage /> },
      { path: '/sleep/bedtime', element: <BedtimePage /> },
      { path: '/sleep/:id', element: <SleepReportPage /> },
      {
        element: <MainLayout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/sleep', element: <SleepDashboard /> },
          { path: '/statistics', element: <StatisticsPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];
