import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import ErrorBoundary from "./components/ErrorBoundary";
import Preloader from "./components/Preloader";
import WorkspaceLayout from "./components/WorkspaceLayout";
import { ThemeProvider } from "./context/ThemeContext";
import ComparePage from "./pages/ComparePage";
import DashboardPage from "./pages/DashboardPage";
import HistoryPage from "./pages/HistoryPage";
import LandingPage from "./pages/LandingPage";
import ResultsPage from "./pages/ResultsPage";
import UploadPage from "./pages/UploadPage";

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0.94, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function AppRoutes() {
  const location = useLocation();
  return (
    <Routes location={location} key={location.pathname}>
      <Route
        path="/"
        element={
          <PageTransition>
            <LandingPage />
          </PageTransition>
        }
      />
      <Route
        path="/dashboard"
        element={
          <WorkspaceLayout>
            <PageTransition>
              <DashboardPage />
            </PageTransition>
          </WorkspaceLayout>
        }
      />
      <Route
        path="/upload"
        element={
          <WorkspaceLayout>
            <PageTransition>
              <UploadPage />
            </PageTransition>
          </WorkspaceLayout>
        }
      />
      <Route
        path="/results/:id"
        element={
          <WorkspaceLayout>
            <PageTransition>
              <ResultsPage />
            </PageTransition>
          </WorkspaceLayout>
        }
      />
      <Route
        path="/compare"
        element={
          <WorkspaceLayout>
            <PageTransition>
              <ComparePage />
            </PageTransition>
          </WorkspaceLayout>
        }
      />
      <Route
        path="/history"
        element={
          <WorkspaceLayout>
            <PageTransition>
              <HistoryPage />
            </PageTransition>
          </WorkspaceLayout>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <Preloader />
            <AppRoutes />
          </BrowserRouter>
        </MotionConfig>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
