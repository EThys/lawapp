import type { Component } from 'vue'
import {
  LayoutDashboard,
  Sparkles,
  Library,
  PenLine,
  GraduationCap,
  BookOpen,
  UserCog,
  Globe,
} from '@lucide/vue'
import type { User } from '@/types/auth'

export const PARTNER_SIDEBAR_STORAGE_KEY = 'lawapp-partner-sidebar'

export interface PartnerMenuChild {
  id: string
  label: string
  to: string
}

export interface PartnerMenuItem {
  id: string
  label: string
  to?: string
  icon: { component: Component }
  activeMatch?: 'exact' | 'startsWith'
  children?: PartnerMenuChild[]
}

export interface PartnerNavMeta {
  path: string
  title: string
  exact?: boolean
}

export const PARTNER_PAGE_TITLES: PartnerNavMeta[] = [
  { path: '/partner', title: 'Tableau de bord', exact: true },
  { path: '/discover', title: 'Droit Ludique' },
  { path: '/documents/create', title: 'Publier un document' },
  { path: '/documents', title: 'Bibliothèque' },
  { path: '/account/abonnement', title: 'Abonnement' },
  { path: '/account', title: 'Compte' },
  { path: '/teacher', title: 'Espace enseignant' },
  { path: '/student', title: 'Espace étudiant' },
]

export function partnerPageTitle(path: string): string {
  const exact = PARTNER_PAGE_TITLES.find((t) => t.exact && t.path === path)
  if (exact) return exact.title
  const hit = PARTNER_PAGE_TITLES.find(
    (t) => !t.exact && (path === t.path || path.startsWith(`${t.path}/`)),
  )
  return hit?.title ?? 'Espace partenaire'
}

export function buildPartnerMenuItems(user?: User | null): PartnerMenuItem[] {
  const items: PartnerMenuItem[] = [
    {
      id: 'dashboard',
      label: 'Tableau de bord',
      to: '/partner',
      icon: { component: LayoutDashboard },
      activeMatch: 'exact',
    },
    {
      id: 'content-group',
      label: 'Contenus',
      icon: { component: Sparkles },
      children: [
        { id: 'discover', label: 'Droit Ludique', to: '/discover' },
        { id: 'documents', label: 'Bibliothèque', to: '/documents' },
        { id: 'documents-create', label: 'Publier un document', to: '/documents/create' },
      ],
    },
    {
      id: 'account',
      label: 'Compte',
      to: '/account',
      icon: { component: UserCog },
    },
    {
      id: 'public-site',
      label: 'Site public',
      to: '/',
      icon: { component: Globe },
      activeMatch: 'exact',
    },
  ]

  if (user?.hasTeacherProfile || user?.teacherProfileId) {
    items.splice(items.length - 2, 0, {
      id: 'teacher',
      label: 'Espace enseignant',
      to: '/teacher',
      icon: { component: GraduationCap },
    })
  }
  if (user?.hasStudentProfile || user?.studentProfileId) {
    items.splice(items.length - 2, 0, {
      id: 'student',
      label: 'Espace étudiant',
      to: '/student',
      icon: { component: BookOpen },
    })
  }

  return items
}
