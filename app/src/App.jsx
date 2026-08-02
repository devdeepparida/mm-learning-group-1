import { Navigate, Route, Routes } from 'react-router-dom';
import CheckinPage from './pages/CheckinPage';
import StatusPage from './pages/StatusPage';
import BoardPage from './pages/BoardPage';
import DemoPage from './pages/DemoPage';

// Router setup (T14). Decision: the original Vite scaffold demo page isn't
// part of any CRA-189 requirement, so rather than deleting it we moved it
// to /demo (kept reachable, harmless reference) and made "/" redirect to
// /checkin — the feature's actual entry point — so the app's root URL
// takes a patient straight to the check-in flow instead of the counter
// demo.
function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/checkin" replace />} />
      <Route path="/checkin" element={<CheckinPage />} />
      <Route path="/status/:ticketId" element={<StatusPage />} />
      <Route path="/board/:queueId" element={<BoardPage />} />
      <Route path="/demo" element={<DemoPage />} />
    </Routes>
  )
}

export default App
