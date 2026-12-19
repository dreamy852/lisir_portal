import React from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {Toaster} from 'sonner';
import {SiteProvider} from './context/SiteContext';
import {PublicLayout} from './components/layout/PublicLayout';
import {AdminLayout} from './components/layout/AdminLayout';
import {HomePage} from './pages/public/HomePage';
import {AboutPage} from './pages/public/AboutPage';
import {PhilosophyPage} from './pages/public/PhilosophyPage';
import {CoursesPage} from './pages/public/CoursesPage';
import {CourseDetailPage} from './pages/public/CourseDetailPage';
import {CalendarPage} from './pages/public/CalendarPage';
import {RegisterPage} from './pages/public/RegisterPage';
import {RegistrationStatusPage} from './pages/public/RegistrationStatusPage';
import {FaqPage} from './pages/public/FaqPage';
import {ContactPage} from './pages/public/ContactPage';
import {PrivacyPage} from './pages/public/PrivacyPage';
import {AdminOverviewPage} from './pages/admin/AdminOverviewPage';
import {AdminCoursesPage} from './pages/admin/AdminCoursesPage';
import {AdminCalendarPage} from './pages/admin/AdminCalendarPage';
import {AdminRegistrationsPage} from './pages/admin/AdminRegistrationsPage';
import {AdminPaymentsPage} from './pages/admin/AdminPaymentsPage';
import {AdminCmsPage} from './pages/admin/AdminCmsPage';
import {AdminAnnouncementsPage} from './pages/admin/AdminAnnouncementsPage';
import {AdminSettingsPage} from './pages/admin/AdminSettingsPage';

export default function App() {
  return (
    <SiteProvider>
      <BrowserRouter>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/philosophy" element={<PhilosophyPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:slug" element={<CourseDetailPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/registration-status" element={<RegistrationStatusPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="courses" element={<AdminCoursesPage />} />
            <Route path="calendar" element={<AdminCalendarPage />} />
            <Route path="registrations" element={<AdminRegistrationsPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="cms" element={<AdminCmsPage />} />
            <Route path="announcements" element={<AdminAnnouncementsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SiteProvider>
  );
}
