import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AccessGate } from '../features/access/AccessGate';
import { HomePage } from '../pages/HomePage';
import { LivePage } from '../pages/LivePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { StaticPage } from '../pages/StaticPage';
import { StudyFlow } from '../study/StudyFlow';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <AccessGate>
          <Routes>
            {/* Participants: the study flow. The URL never says which condition is shown. */}
            <Route path="/" element={<StudyFlow />} />
            {/* Researchers: overview + each condition on its own, for testing. */}
            <Route path="/onderzoek" element={<HomePage />} />
            <Route path="/live" element={<LivePage />} />
            <Route path="/static" element={<StaticPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AccessGate>
      </AppShell>
    </BrowserRouter>
  );
}
