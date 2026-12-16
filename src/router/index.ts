import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import type { UserRole } from '@/types/auth'
import { INTENDED_ROLE_KEY, LAST_ACTIVE_ROLE_KEY } from '@/config/features'
import { readPendingRegistrationRole } from '@/utils/verificationSession'
import { hasInstitutionAccess } from '@/utils/platformAccess'
import { applyRouteSeo } from '@/seo/routeSeo'
import type { PageSeo } from '@/seo/site'

declare module 'vue-router' {
  interface RouteMeta {
    guest?: boolean
    requiresAuth?: boolean
    role?: UserRole
    seo?: PageSeo
    /** Accès réservé aux comptes certifiés (super admin plateforme). */
    requiresCertified?: boolean
    /** Rôle au sein d’un établissement partenaire (dashboard /institution). */
    requiresInstitutionStaff?: boolean
    /** Accès au formulaire de profil sans qualité encore acquise. */
    profileCompletion?: boolean
    hideLayout?: boolean
    hideStudentFlowHeader?: boolean
    skeleton?: 'dashboard' | 'list' | 'detail' | 'form' | 'exam' | 'auth' | 'home'
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      meta: {
        seo: {
          title: 'LawApp50 - Créer des évaluations en ligne',
          description:
            'LawApp50 : créez des évaluations en ligne - QCM, devoirs, chrono et anti-triche. Partagez un code, suivez les résultats. Inscription enseignant gratuite.',
        },
      },
    },
    {
      path: '/legal/:slug',
      name: 'legal-document',
      component: () => import('@/views/legal/LegalDocumentView.vue'),
      meta: {
        seo: {
          title: 'Informations légales | LawApp50',
          description:
            'Politique de confidentialité, conditions d’utilisation, cookies et code de conduite LawApp50 (RGPD).',
        },
      },
    },
    {
      path: '/legal',
      redirect: '/legal/confidentialite',
    },
    {
      path: '/discover',
      name: 'discover',
      component: () => import('@/views/discover/DiscoverView.vue'),
      meta: {
        seo: {
          title: "Fil d'actualité | LawApp50",
          description:
            "Fil d'actualité LawApp50 : capsules juridiques courtes et quiz pour comprendre le droit, du lycée à la pratique.",
        },
      },
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/auth/LoginView.vue'),
      meta: {
        guest: true,
        hideLayout: true,
        seo: {
          title: 'Connexion LawApp50 | Espace enseignant et étudiant',
          description:
            'Connectez-vous à LawApp50 pour ouvrir votre espace enseignant ou étudiant et retrouver vos évaluations.',
        },
      },
    },
    {
      path: '/auth/google/callback',
      name: 'auth-google-callback',
      component: () => import('@/views/auth/GoogleCallbackView.vue'),
      meta: {
        guest: true,
        hideLayout: true,
        seo: {
          title: 'Connexion Google | LawApp50',
          description: 'Finalisation de la connexion Google à LawApp50.',
          index: false,
        },
      },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/auth/RegisterView.vue'),
      meta: {
        guest: true,
        hideLayout: true,
        seo: {
          title: 'Créer un compte pour vos évaluations | LawApp50',
          description:
            'Ouvrez un compte LawApp50 pour créer des évaluations, partager un code et suivre les passages de vos étudiants.',
        },
      },
    },
    {
      path: '/verify-email',
      name: 'verify-email',
      component: () => import('@/views/auth/VerifyEmailView.vue'),
      meta: { guest: true, hideLayout: true },
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('@/views/auth/ForgotPasswordView.vue'),
      meta: { guest: true, hideLayout: true },
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: () => import('@/views/auth/ResetPasswordView.vue'),
      meta: { guest: true, hideLayout: true },
    },
    {
      path: '/onboarding/profile',
      name: 'profile-onboarding',
      component: () => import('@/views/onboarding/ProfileOnboardingView.vue'),
      meta: { requiresAuth: true, profileCompletion: true, hideLayout: true },
    },
    {
      path: '/paiement',
      name: 'checkout',
      component: () => import('@/views/payment/CheckoutView.vue'),
      meta: {
        requiresAuth: true,
        hideLayout: true,
        skeleton: 'form',
        seo: {
          title: 'Paiement sécurisé | LawApp50',
          description: 'Finalisez votre abonnement LawApp50 : Mobile Money ou carte bancaire.',
          index: false,
        },
      },
    },
    {
      path: '/account',
      name: 'account',
      component: () => import('@/views/account/AccountSettingsView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/account/abonnement',
      name: 'account-subscription',
      component: () => import('@/views/account/SubscriptionView.vue'),
      meta: {
        requiresAuth: true,
        skeleton: 'form',
        seo: {
          title: 'Abonnement | LawApp50',
          description: 'Statut et historique de votre abonnement LawApp50.',
          index: false,
        },
      },
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/admin/AdminDashboardView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'dashboard' },
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      component: () => import('@/views/admin/AdminUsersView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'form' },
    },
    {
      path: '/admin/institutions',
      name: 'admin-institutions',
      component: () => import('@/views/admin/AdminInstitutionsView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'list' },
    },
    {
      path: '/admin/payments',
      name: 'admin-payments',
      component: () => import('@/views/admin/AdminPaymentsView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'list' },
    },
    {
      path: '/admin/catalog',
      name: 'admin-catalog',
      component: () => import('@/views/admin/AdminCatalogView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'list' },
    },
    {
      path: '/admin/evaluations',
      name: 'admin-evaluations',
      component: () => import('@/views/admin/AdminEvaluationsView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'list' },
    },
    {
      path: '/admin/submissions',
      name: 'admin-submissions',
      component: () => import('@/views/admin/AdminSubmissionsView.vue'),
      meta: { requiresAuth: true, requiresCertified: true, skeleton: 'list' },
    },
    {
      path: '/institution',
      name: 'institution-admin',
      component: () => import('@/views/institution/InstitutionDashboardView.vue'),
      meta: { requiresAuth: true, requiresInstitutionStaff: true, skeleton: 'dashboard' },
    },
    {
      path: '/institution/enseignants',
      name: 'institution-teachers',
      component: () => import('@/views/institution/InstitutionTeachersView.vue'),
      meta: { requiresAuth: true, requiresInstitutionStaff: true, skeleton: 'list' },
    },
    {
      path: '/institution/etudiants',
      name: 'institution-students',
      component: () => import('@/views/institution/InstitutionStudentsView.vue'),
      meta: { requiresAuth: true, requiresInstitutionStaff: true, skeleton: 'list' },
    },
    {
      path: '/institution/etablissement',
      name: 'institution-settings',
      component: () => import('@/views/institution/InstitutionSettingsView.vue'),
      meta: { requiresAuth: true, requiresInstitutionStaff: true, skeleton: 'form' },
    },
    {
      path: '/categories',
      redirect: '/admin',
    },
    {
      path: '/quiz',
      name: 'quiz-list',
      component: () => import('@/views/quiz/QuizListView.vue'),
      meta: {
        hideLayout: true,
        seo: {
          title: 'Quiz de droit | LawApp50',
          description:
            'Quiz LawApp50 : entraînez-vous avec des questions courtes, dans le prolongement de Droit Ludique.',
        },
      },
    },
    {
      path: '/quiz/create',
      name: 'quiz-create',
      component: () => import('@/views/quiz/QuizCreateView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'form' },
    },
    {
      path: '/quiz/simple/create',
      redirect: '/quiz/create',
    },
    {
      path: '/quiz/:id',
      name: 'quiz-play',
      component: () => import('@/views/quiz/QuizPlayView.vue'),
      meta: { requiresAuth: true, hideLayout: true },
    },
    {
      path: '/partner',
      name: 'partner-dashboard',
      component: () => import('@/views/partner/PartnerDashboardView.vue'),
      meta: {
        requiresAuth: true,
        skeleton: 'dashboard',
        seo: {
          title: 'Espace partenaire | LawApp50',
          description:
            'Publiez des capsules Droit Ludique et des documents dans la bibliothèque LawApp50.',
        },
      },
    },
    {
      path: '/documents',
      name: 'documents',
      component: () => import('@/views/documents/DocumentListView.vue'),
      meta: {
        seo: {
          title: 'Bibliothèque | LawApp50',
          description:
            'Bibliothèque LawApp50 : documents et ressources pour préparer et accompagner vos évaluations.',
        },
      },
    },
    {
      path: '/documents/create',
      name: 'documents-create',
      component: () => import('@/views/documents/DocumentCreateView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/documents/:id',
      name: 'documents-detail',
      component: () => import('@/views/documents/DocumentDetailView.vue'),
      meta: { requiresAuth: true, skeleton: 'detail' },
    },
    {
      path: '/teacher',
      name: 'teacher-dashboard',
      component: () => import('@/views/teacher/DashboardView.vue'),
      meta: { requiresAuth: true, role: 'teacher' },
    },
    {
      path: '/teacher/evaluations',
      name: 'teacher-evaluations',
      component: () => import('@/views/teacher/TeacherEvaluationsView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'list' },
    },
    {
      path: '/teacher/submissions',
      name: 'teacher-submissions',
      component: () => import('@/views/teacher/TeacherSubmissionsView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'list' },
    },
    {
      path: '/teacher/profile',
      name: 'teacher-profile',
      component: () => import('@/views/teacher/TeacherProfileView.vue'),
      meta: { requiresAuth: true, profileCompletion: true },
    },
    {
      path: '/teacher/create',
      name: 'teacher-create',
      component: () => import('@/views/teacher/CreateEvaluationView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'form' },
    },
    {
      path: '/teacher/evaluation/:id',
      name: 'teacher-evaluation',
      component: () => import('@/views/teacher/EvaluationDetailView.vue'),
      meta: { requiresAuth: true, role: 'teacher' },
    },
    {
      path: '/teacher/evaluation/:id/edit',
      name: 'teacher-edit',
      component: () => import('@/views/teacher/CreateEvaluationView.vue'),
      meta: { requiresAuth: true, role: 'teacher' },
    },
    {
      path: '/teacher/courses',
      name: 'teacher-courses',
      component: () => import('@/views/teacher/CoursesView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'list' },
    },
    {
      path: '/teacher/history',
      name: 'teacher-history',
      component: () => import('@/views/teacher/TeacherHistoryView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'list' },
    },
    {
      path: '/teacher/session/:sessionId',
      name: 'teacher-session',
      component: () => import('@/views/teacher/SessionDetailView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'detail' },
    },
    {
      path: '/teacher/evaluation/:evaluationId/submission/:submissionId',
      name: 'teacher-submission',
      component: () => import('@/views/teacher/SessionDetailView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'detail' },
    },
    {
      path: '/teacher/attendance',
      name: 'teacher-attendance',
      component: () => import('@/views/teacher/TeacherAttendanceView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'list' },
    },
    {
      path: '/teacher/courses/:id',
      name: 'teacher-course',
      component: () => import('@/views/teacher/CourseDetailView.vue'),
      meta: { requiresAuth: true, role: 'teacher', skeleton: 'detail' },
    },
    {
      path: '/teacher/courses/:id/presence/:sessionId',
      name: 'teacher-presence-live',
      component: () => import('@/views/teacher/TeacherPresenceLiveView.vue'),
      meta: { requiresAuth: true, role: 'teacher', hideLayout: true },
    },
    {
      path: '/presence/check-in',
      name: 'presence-check-in',
      component: () => import('@/views/presence/PresenceCheckInView.vue'),
      meta: { requiresAuth: true, role: 'student' },
    },
    {
      path: '/presence/check-in/late',
      name: 'presence-late-attempt',
      component: () => import('@/views/presence/PresenceLateAttemptView.vue'),
      meta: { requiresAuth: true, role: 'student' },
    },
    {
      path: '/presence/relay/:sessionId',
      name: 'presence-relay',
      component: () => import('@/views/presence/PresenceRelayDisplayView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true },
    },
    {
      path: '/student',
      name: 'student-dashboard',
      component: () => import('@/views/student/StudentDashboardView.vue'),
      meta: { requiresAuth: true, role: 'student', skeleton: 'dashboard' },
    },
    {
      path: '/student/profile',
      name: 'student-profile',
      component: () => import('@/views/student/StudentProfileView.vue'),
      meta: { requiresAuth: true, profileCompletion: true },
    },
    {
      path: '/student/history',
      name: 'student-history',
      component: () => import('@/views/student/StudentHistoryView.vue'),
      meta: { requiresAuth: true, role: 'student', skeleton: 'list' },
    },
    {
      path: '/student/calendar',
      name: 'student-calendar',
      component: () => import('@/views/student/StudentExamCalendarView.vue'),
      meta: { requiresAuth: true, role: 'student', skeleton: 'list' },
    },
    {
      path: '/student/attendance',
      name: 'student-attendance',
      component: () => import('@/views/student/StudentAttendanceView.vue'),
      meta: { requiresAuth: true, role: 'student', skeleton: 'list' },
    },
    {
      path: '/join/group',
      name: 'join-group',
      component: () => import('@/views/student/JoinCourseView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true },
    },
    {
      path: '/join/group/:code',
      redirect: (to) => ({ path: '/join/group', query: { code: String(to.params.code) } }),
    },
    {
      path: '/join/network',
      redirect: (to) =>
        to.params.code
          ? { path: '/join/group', query: { code: String(to.params.code) } }
          : '/join/group',
    },
    {
      path: '/join/network/:code',
      redirect: (to) => ({ path: '/join/group', query: { code: String(to.params.code) } }),
    },
    {
      path: '/join/course',
      redirect: '/join/group',
    },
    {
      path: '/join/course/:code',
      redirect: (to) => ({ path: '/join/group', query: { code: String(to.params.code) } }),
    },
    {
      path: '/join/tunnel',
      name: 'join-tunnel',
      component: () => import('@/views/student/JoinTunnelView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true },
    },
    {
      path: '/join/presence',
      redirect: '/join/tunnel',
    },
    {
      path: '/join/presence/:shareCode',
      name: 'join-presence',
      component: () => import('@/views/student/JoinTunnelView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true },
    },
    {
      path: '/join/eval/:code',
      redirect: (to) => ({ path: '/student', query: { code: String(to.params.code) } }),
    },
    {
      path: '/join',
      redirect: '/student',
    },
    {
      path: '/join/:code',
      redirect: (to) => ({ path: '/student', query: { code: String(to.params.code) } }),
    },
    {
      path: '/exam/:sessionId/intro',
      name: 'exam-intro',
      component: () => import('@/views/student/ExamIntroView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true, hideStudentFlowHeader: true },
    },
    {
      path: '/exam/:sessionId',
      name: 'exam',
      component: () => import('@/views/student/ExamView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true, hideStudentFlowHeader: true },
    },
    {
      path: '/exam/:sessionId/result',
      name: 'exam-result',
      component: () => import('@/views/student/ExamResultView.vue'),
      meta: { requiresAuth: true, role: 'student', hideLayout: true, hideStudentFlowHeader: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
  scrollBehavior(to, from, savedPosition) {
    // Retour navigateur uniquement si on change vraiment de page.
    if (savedPosition && from.name && to.name !== from.name) {
      return savedPosition
    }
    if (to.hash) {
      // Laisse HomeView monter la section async (#tarifs) avant le scroll.
      return new Promise((resolve) => {
        const tryScroll = (attempt = 0) => {
          const el = document.querySelector(to.hash)
          if (el) {
            resolve({ el: to.hash, behavior: 'smooth' })
            return
          }
          if (attempt >= 20) {
            resolve({ top: 0 })
            return
          }
          window.setTimeout(() => tryScroll(attempt + 1), 50)
        }
        window.setTimeout(() => tryScroll(), 0)
      })
    }
    // Toujours en haut à l’arrivée (instantané, évite de s’arrêter au milieu).
    return { top: 0, left: 0 }
  },
})

function hasQuality(auth: ReturnType<typeof useAuthStore>, role: UserRole): boolean {
  if (role === 'teacher') {
    return !!auth.currentUser?.hasTeacherProfile || auth.currentUser?.role === 'teacher'
  }
  return !!auth.currentUser?.hasStudentProfile || auth.currentUser?.role === 'student'
}

router.beforeEach((to, from) => {
  if (to.path !== from.path) {
    useUiStore().startRouteLoading()
  }

  const auth = useAuthStore()

  if (to.meta.guest && auth.isAuthenticated) {
    return auth.homePath()
  }

  if (to.name === 'profile-onboarding' && auth.isAuthenticated) {
    const u = auth.currentUser
    if (u?.hasTeacherProfile && u?.hasStudentProfile) {
      return auth.homePath()
    }
  }

  if (auth.isAuthenticated && auth.needsProfile) {
    const pendingRole = readPendingRegistrationRole(auth.currentUser?.email)
    if (pendingRole === 'teacher' && to.path.startsWith('/student/profile')) {
      return '/teacher/profile'
    }
    if (pendingRole === 'student' && to.path.startsWith('/teacher/profile')) {
      return '/student/profile'
    }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return {
      path: '/login',
      query: {
        redirect: to.fullPath,
        role: to.meta.role ?? (localStorage.getItem(INTENDED_ROLE_KEY) as string) ?? 'teacher',
      },
    }
  }

  if (to.meta.requiresCertified && auth.isAuthenticated && !auth.isCertified) {
    return '/account'
  }

  if (to.meta.requiresInstitutionStaff && auth.isAuthenticated && !hasInstitutionAccess(auth.currentUser)) {
    return '/account'
  }

  if (to.meta.profileCompletion && auth.isAuthenticated) {
    return true
  }

  if (to.meta.role && auth.isAuthenticated && !hasQuality(auth, to.meta.role)) {
    if (auth.needsProfile) {
      return to.meta.role === 'teacher' ? '/teacher/profile' : '/student/profile'
    }
    return auth.isTeacher ? '/teacher' : auth.isStudent ? '/student' : '/onboarding/profile'
  }

  return true
})

router.afterEach((to) => {
  applyRouteSeo(to)
  useUiStore().finishRouteLoading()
  const auth = useAuthStore()
  if (to.path.startsWith('/teacher')) {
    localStorage.setItem(INTENDED_ROLE_KEY, 'teacher')
    localStorage.setItem(LAST_ACTIVE_ROLE_KEY, 'teacher')
    auth.applyWorkspaceFromRoute('teacher')
  } else if (to.path.startsWith('/presence')) {
    localStorage.setItem(INTENDED_ROLE_KEY, 'student')
    localStorage.setItem(LAST_ACTIVE_ROLE_KEY, 'student')
    auth.applyWorkspaceFromRoute('student')
  } else if (to.path.startsWith('/student')) {
    localStorage.setItem(INTENDED_ROLE_KEY, 'student')
    localStorage.setItem(LAST_ACTIVE_ROLE_KEY, 'student')
    auth.applyWorkspaceFromRoute('student')
  }
})

export default router
