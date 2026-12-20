import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './lib/auth.tsx';
import { ToastProvider } from './components/toast.tsx';
import { AdminLayout, RequireAuth, SiteLayout } from './components/layouts.tsx';
import { PageLoading } from './components/ui.tsx';
import { ExamBankPage } from './pages/candidate/ExamBank.tsx';
import { LoginPage, RegisterPage } from './pages/candidate/Auth.tsx';
import { InstructionPage } from './pages/candidate/Instruction.tsx';

const ExamRoomPage = lazy(() => import('./pages/candidate/ExamRoom.tsx'));
const ResultPage = lazy(() => import('./pages/candidate/Result.tsx'));
const ReviewPage = lazy(() => import('./pages/candidate/Review.tsx'));
const HistoryPage = lazy(() => import('./pages/candidate/History.tsx'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard.tsx'));
const AdminExams = lazy(() => import('./pages/admin/Exams.tsx'));
const AdminUpload = lazy(() => import('./pages/admin/Upload.tsx'));
const AdminImportJob = lazy(() => import('./pages/admin/ImportJob.tsx'));
const AdminEditor = lazy(() => import('./pages/admin/Editor.tsx'));
const AdminPreview = lazy(() => import('./pages/admin/Preview.tsx'));
const AdminAttempts = lazy(() => import('./pages/admin/Attempts.tsx'));
const AdminAttemptDetail = lazy(() => import('./pages/admin/AttemptDetail.tsx'));
const AdminUsers = lazy(() => import('./pages/admin/Users.tsx'));
const AdminAudit = lazy(() => import('./pages/admin/Audit.tsx'));
const AdminSystem = lazy(() => import('./pages/admin/System.tsx'));

function NotFound() {
    return (
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
            <div className="text-5xl font-bold text-navy-200">404</div>
            <h1 className="mt-2 text-lg font-semibold text-navy-900">Không tìm thấy trang</h1>
            <Link to="/" className="btn-secondary mt-5">
                Về ngân hàng đề
            </Link>
        </div>
    );
}

export function App() {
    return (
        <MotionConfig reducedMotion="user">
            <AuthProvider>
                <ToastProvider>
                    <BrowserRouter>
                        <Suspense fallback={<PageLoading />}>
                            <Routes>
                                {/* Phòng thi và xem trước: toàn màn hình, không có thanh điều hướng của trang */}
                                <Route
                                    path="/thi/:attemptId"
                                    element={
                                        <RequireAuth role="candidate">
                                            <ExamRoomPage />
                                        </RequireAuth>
                                    }
                                />
                                <Route
                                    path="/quan-tri/de-thi/:examId/xem-truoc"
                                    element={
                                        <RequireAuth role="admin">
                                            <AdminPreview />
                                        </RequireAuth>
                                    }
                                />
                                <Route element={<SiteLayout />}>
                                    <Route path="/" element={<ExamBankPage />} />
                                    <Route path="/dang-nhap" element={<LoginPage />} />
                                    <Route path="/dang-ky" element={<RegisterPage />} />
                                    <Route path="/de/:examId" element={<InstructionPage />} />
                                    <Route path="/ket-qua/:attemptId" element={<RequireAuth><ResultPage /></RequireAuth>} />
                                    <Route path="/xem-lai/:attemptId" element={<RequireAuth><ReviewPage /></RequireAuth>} />
                                    <Route path="/lich-su" element={<RequireAuth role="candidate"><HistoryPage /></RequireAuth>} />
                                    <Route path="*" element={<NotFound />} />
                                </Route>
                                <Route path="/quan-tri" element={<AdminLayout />}>
                                    <Route index element={<AdminDashboard />} />
                                    <Route path="de-thi" element={<AdminExams />} />
                                    <Route path="de-thi/:examId" element={<AdminEditor />} />
                                    <Route path="tai-de" element={<AdminUpload />} />
                                    <Route path="nhap/:jobId" element={<AdminImportJob />} />
                                    <Route path="ket-qua" element={<AdminAttempts />} />
                                    <Route path="ket-qua/:attemptId" element={<AdminAttemptDetail />} />
                                    <Route path="nguoi-dung" element={<AdminUsers />} />
                                    <Route path="nhat-ky" element={<AdminAudit />} />
                                    <Route path="he-thong" element={<AdminSystem />} />
                                    <Route path="*" element={<NotFound />} />
                                </Route>
                            </Routes>
                        </Suspense>
                    </BrowserRouter>
                </ToastProvider>
            </AuthProvider>
        </MotionConfig>
    );
}
