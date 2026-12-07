import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { Dashboard } from './pages/Dashboard';
import { InterviewHistory } from './pages/InterviewHistory';
import { LiveInterview } from './pages/LiveInterview';
import { Performance } from './pages/Performance';
import { PracticeInterview } from './pages/PracticeInterview';
import { QuestionBank } from './pages/QuestionBank';
import { ResumeAnalyzer } from './pages/ResumeAnalyzer';
import { Settings } from './pages/Settings';
import { TopicLearning } from './pages/TopicLearning';
import { Training } from './pages/Training';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Full-screen live interview and final report experiences */}
        <Route
          path="/practice-interview/live/:interviewId"
          element={<LiveInterview mode="live" />}
        />
        <Route
          path="/practice-interview/report/:interviewId"
          element={<LiveInterview mode="report" />}
        />

        {/* Persistent sidebar application pages */}
        <Route
          path="/"
          element={
            <AppLayout>
              <Dashboard />
            </AppLayout>
          }
        />
        <Route
          path="/training"
          element={
            <AppLayout>
              <Training />
            </AppLayout>
          }
        />
        <Route
          path="/training/topic/:topicId"
          element={
            <AppLayout>
              <TopicLearning />
            </AppLayout>
          }
        />
        <Route
          path="/question-bank"
          element={
            <AppLayout>
              <QuestionBank />
            </AppLayout>
          }
        />
        <Route
          path="/practice-interview"
          element={
            <AppLayout>
              <PracticeInterview />
            </AppLayout>
          }
        />
        <Route
          path="/resume-analyzer"
          element={
            <AppLayout>
              <ResumeAnalyzer />
            </AppLayout>
          }
        />
        <Route
          path="/performance"
          element={
            <AppLayout>
              <Performance />
            </AppLayout>
          }
        />
        <Route
          path="/history"
          element={
            <AppLayout>
              <InterviewHistory />
            </AppLayout>
          }
        />
        <Route
          path="/settings"
          element={
            <AppLayout>
              <Settings />
            </AppLayout>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
