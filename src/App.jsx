import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { ConfigProvider } from 'antd'
import { antdTheme } from './theme'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './routes/ProtectedRoute'
import PageGuard from './routes/PageGuard'
import AppLayout from './components/Layout'
import ErrorBoundary from './components/ErrorBoundary'
import ServerStatusBanner from './components/ServerStatusBanner'
import Login from './pages/Login'
import Colleges from './pages/Colleges'
import CollegeDetail from './pages/CollegeDetail'
import Events from './pages/Events'
import Positions from './pages/Positions'
import CandidateDetail from './pages/CandidateDetail'
import EventDetail from './pages/EventDetail'
import PublicApply from './pages/PublicApply'
import CandidatePortal from './pages/CandidatePortal'
import Analytics from './pages/Analytics'
import Offers from './pages/Offers'
import ImportCandidates from './pages/ImportCandidates'
import UserManagement from './pages/UserManagement'
import TemplatesDefaults from './pages/TemplatesDefaults'
import AuditLog from './pages/AuditLog'

// Only a failure that can pass is retried (no answer, or a 5xx); a 401, 404 or validation error fails at once.
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: (count, error) => count < 2 && (!error.response || error.response.status >= 500) } },
})

// A crash on one page clears when the route changes.
const RouteBoundary = ({ children }) => {
  const { pathname } = useLocation()
  const client = useQueryClient()
  return <ErrorBoundary resetKey={pathname} onReset={() => client.clear()}>{children}</ErrorBoundary>
}

// Every dialog sits in the middle of the window; one taller than it scrolls inside, so its title and
// buttons stay in view. (Modal.confirm calls don't read this and pass `centered` themselves.)
const MODAL_DEFAULTS = { centered: true, styles: { body: { maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' } } }

const P = ({ page, children }) => (
  <ProtectedRoute><AppLayout><PageGuard page={page}>{children}</PageGuard></AppLayout></ProtectedRoute>
)

// Anyone signed in, whatever pages their roles give.
const SignedIn = ({ children }) => <ProtectedRoute><AppLayout>{children}</AppLayout></ProtectedRoute>

// The audit log hangs off the CLEAR_DATA authority rather than a Page, matching the
// backend's /api/v1/admin/** rule — so it can't go through PageGuard.
const Admin = ({ children }) => {
  const { user } = useAuth()
  return (
    <ProtectedRoute>
      <AppLayout>{user?.canClearData ? children : <Navigate to="/" replace />}</AppLayout>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <ConfigProvider theme={antdTheme} modal={MODAL_DEFAULTS}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <ServerStatusBanner />
            <RouteBoundary>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/reset-password" element={<Login />} />
                <Route path="/apply/:token" element={<PublicApply />} />
                <Route path="/candidate" element={<CandidatePortal />} />
                <Route path="/" element={<Navigate to="/colleges" replace />} />
                <Route path="/colleges" element={<P page="COLLEGES"><Colleges /></P>} />
                <Route path="/colleges/:id" element={<P page="COLLEGES"><CollegeDetail /></P>} />
                <Route path="/events" element={<P page="EVENTS"><Events/></P>} />
                <Route path="/events/:id" element={<P page="EVENTS"><EventDetail /></P>} />
                <Route path="/positions" element={<P page="POSITIONS"><Positions /></P>} />
                <Route path="/offers" element={<P page="CANDIDATES"><Offers /></P>} />
                <Route path="/import" element={<P page="CANDIDATES"><ImportCandidates /></P>} />
                <Route path="/candidates/:id" element={<P page="CANDIDATES"><CandidateDetail /></P>} />
                <Route path="/analytics" element={<P page="ANALYTICS"><Analytics /></P>} />
                <Route path="/users" element={<P page="USER_MANAGEMENT"><UserManagement /></P>} />
                <Route path="/audit" element={<Admin><AuditLog /></Admin>} />
                <Route path="/templates" element={<SignedIn><TemplatesDefaults /></SignedIn>} />
              </Routes>
            </RouteBoundary>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ConfigProvider>
  )
}
