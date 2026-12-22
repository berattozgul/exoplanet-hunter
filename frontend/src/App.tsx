import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ToastProvider } from './components/ui/ToastProvider';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExoplanetExplorerPage } from './pages/ExoplanetExplorerPage';
import { LightCurveAnalysisPage } from './pages/LightCurveAnalysisPage';
import { MachineLearningAnalysisPage } from './pages/MachineLearningAnalysisPage';
import { ResearchReportsPage } from './pages/ResearchReportsPage';
import { TransitDetectionPage } from './pages/TransitDetectionPage';

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="explorer" element={<ExoplanetExplorerPage />} />
            <Route path="light-curve" element={<LightCurveAnalysisPage />} />
            <Route
              path="transit-detection"
              element={<TransitDetectionPage />}
            />
            <Route
              path="ml-analysis"
              element={<MachineLearningAnalysisPage />}
            />
            <Route path="reports" element={<ResearchReportsPage />} />
            <Route path="about" element={<AboutProjectPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
