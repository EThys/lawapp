import { useRouter } from 'vue-router'
import { useAuthStore, postAuthHome } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import {
  clearGoogleOAuthPending,
  consumeGoogleOAuthReturn,
  consumeStashedOAuthError,
  hasPendingGoogleOAuthTokens,
  parseGoogleOAuthError,
  recoverGoogleOAuthTokens,
} from '@/utils/googleOAuth'
import { readPendingRegistrationRole } from '@/utils/verificationSession'

/**
 * Au retour Google le backend redirige vers l’accueil avec `?token=` / `refresh_token`.
 * On persiste les JWT (localStorage), hydrate le profil, puis on quitte l’URL publique.
 */
export function useGoogleOAuthReturn() {
  const router = useRouter()
  const auth = useAuthStore()

  async function completeGoogleOAuthIfPending(): Promise<boolean> {
    if (!isApiEnabled()) return false

    const oauthError = consumeStashedOAuthError() || parseGoogleOAuthError()
    if (oauthError) {
      clearGoogleOAuthPending()
      await router.replace({ path: '/login', query: { message: oauthError } })
      return true
    }

    if (!hasPendingGoogleOAuthTokens() && !urlStillHasOAuthParams()) {
      return false
    }

    const tokens = await recoverGoogleOAuthTokens()
    if (!tokens) {
      clearGoogleOAuthPending()
      return false
    }

    clearGoogleOAuthPending()
    const result = await auth.loginWithOAuthTokens(tokens.accessToken, tokens.refreshToken)
    if (!result.ok) {
      await router.replace({ path: '/login', query: { message: result.error } })
      return true
    }

    const stored = consumeGoogleOAuthReturn()
    const u = auth.currentUser
    const target = postAuthHome(result.role, {
      redirect: result.needsProfile ? null : stored.redirect,
      hasTeacherProfile: u?.hasTeacherProfile,
      hasStudentProfile: u?.hasStudentProfile,
      isPartner: u?.isPartner === true,
      isAdmin: u?.isAdmin === true,
      certified: u?.certified === true,
      email: u?.email,
      pendingRegistrationRole: readPendingRegistrationRole(u?.email),
    })

    // Toujours replace pour synchroniser le router (query OAuth déjà retirée au boot).
    await router.replace(target)
    return true
  }

  return { completeGoogleOAuthIfPending }
}

function urlStillHasOAuthParams(): boolean {
  if (typeof window === 'undefined') return false
  const q = window.location.search + window.location.hash
  return /(?:token|accessToken|access_token)=/.test(q)
}
