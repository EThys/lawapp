import type { Component } from 'vue'
import { LayoutDashboard, UserCheck, GraduationCap, Building2 } from '@lucide/vue'
import type { User } from '@/types/auth'
import {
  canManageInstitutionReferentials,
  canValidateStudentsAtInstitution,
  canValidateTeachersAtInstitution,
  getPrimaryInstitutionMembership,
} from '@/utils/platformAccess'

export const INSTITUTION_SIDEBAR_STORAGE_KEY = 'lawapp-institution-sidebar'

export interface InstitutionMenuChild {
  id: string
  label: string
  to: string
}

export interface InstitutionMenuItem {
  id: string
  label: string
  to?: string
  icon: { component: Component }
  activeMatch?: 'exact' | 'startsWith'
  children?: InstitutionMenuChild[]
}

export interface InstitutionNavMeta {
  path: string
  title: string
  exact?: boolean
}

export const INSTITUTION_PAGE_TITLES: InstitutionNavMeta[] = [
  { path: '/institution', title: 'Tableau de bord', exact: true },
  { path: '/institution/enseignants', title: 'Affiliations enseignants' },
  { path: '/institution/etudiants', title: 'Parcours étudiants' },
  { path: '/institution/etablissement', title: 'Mon établissement' },
]

export function institutionPageTitle(path: string): string {
  const exact = INSTITUTION_PAGE_TITLES.find((t) => t.exact && t.path === path)
  if (exact) return exact.title
  const hit = INSTITUTION_PAGE_TITLES.find(
    (t) => !t.exact && (path === t.path || path.startsWith(`${t.path}/`)),
  )
  return hit?.title ?? 'Établissement'
}

/** Menu manager établissement - items selon le rôle institution. */
export function buildInstitutionMenuItems(user: User | null | undefined): InstitutionMenuItem[] {
  const membership = getPrimaryInstitutionMembership(user)
  const etabId = membership?.etablissementId ?? 0
  if (!membership || etabId <= 0) return []

  const items: InstitutionMenuItem[] = [
    {
      id: 'dashboard',
      label: 'Tableau de bord',
      to: '/institution',
      icon: { component: LayoutDashboard },
      activeMatch: 'exact',
    },
  ]

  if (canValidateTeachersAtInstitution(user, etabId)) {
    items.push({
      id: 'teachers',
      label: 'Enseignants',
      to: '/institution/enseignants',
      icon: { component: UserCheck },
    })
  }

  if (canValidateStudentsAtInstitution(user, etabId)) {
    items.push({
      id: 'students',
      label: 'Étudiants',
      to: '/institution/etudiants',
      icon: { component: GraduationCap },
    })
  }

  if (canManageInstitutionReferentials(user, etabId) || membership.role === 'institution_admin') {
    items.push({
      id: 'etab',
      label: 'Mon établissement',
      to: '/institution/etablissement',
      icon: { component: Building2 },
    })
  }

  return items
}
