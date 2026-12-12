import { ref, computed, onUnmounted, type MaybeRefOrGetter, toValue } from 'vue'
import type { AntiCheatConfig, Violation, ViolationType } from '@/types'

export interface AntiCheatCallbacks {
  onViolation: (violation: Violation) => void
  onFail: (reason: string) => void
  onWarning: (message: string) => void
}

export interface AntiCheatOptions {
  /**
   * Si true : quitter l’onglet / perdre le focus / sortir du plein écran
   * est autorisé (ex. dépôt de document). Aucun échec pour ces événements.
   */
  allowScreenLeave?: MaybeRefOrGetter<boolean>
}

/** En `npm run dev` : inspecteur (F12 / Network) autorisé pour les tests. */
const DEV_ALLOW_INSPECTOR = import.meta.env.DEV

type FullscreenHost = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
  mozRequestFullScreen?: () => Promise<void> | void
  msRequestFullscreen?: () => Promise<void> | void
}

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  mozFullScreenElement?: Element | null
  msFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  mozCancelFullScreen?: () => Promise<void> | void
  msExitFullscreen?: () => Promise<void> | void
}

/** Élément passé en plein écran par l’API (y compris les préfixes WebKit). */
export function readFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null
  const doc = document as FullscreenDocument
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  )
}

/**
 * F11, PWA ou fenêtre déjà calée sur l’écran : `fullscreenElement` reste vide,
 * alors que l’étudiant est déjà en plein écran.
 */
function isDisplayFullscreen(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(display-mode: fullscreen)').matches) return true
  const gap = 16
  return window.innerWidth >= screen.width - gap && window.innerHeight >= screen.height - gap
}

/** Plein écran API ou plein écran navigateur déjà actif. */
export function isExamFullscreen(): boolean {
  return !!readFullscreenElement() || isDisplayFullscreen()
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  const el = document.documentElement as FullscreenHost
  return (
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function' ||
    typeof el.mozRequestFullScreen === 'function' ||
    typeof el.msRequestFullscreen === 'function'
  )
}

function requestElementFullscreen(el: HTMLElement): Promise<void> {
  const target = el as FullscreenHost
  if (typeof target.requestFullscreen === 'function') return target.requestFullscreen()
  if (typeof target.webkitRequestFullscreen === 'function') {
    return Promise.resolve(target.webkitRequestFullscreen())
  }
  if (typeof target.mozRequestFullScreen === 'function') {
    return Promise.resolve(target.mozRequestFullScreen())
  }
  if (typeof target.msRequestFullscreen === 'function') {
    return Promise.resolve(target.msRequestFullscreen())
  }
  return Promise.reject(new Error('fullscreen-unsupported'))
}

function exitDocumentFullscreen() {
  if (!readFullscreenElement()) return
  const doc = document as FullscreenDocument
  const done =
    doc.exitFullscreen?.() ||
    doc.webkitExitFullscreen?.() ||
    doc.mozCancelFullScreen?.() ||
    doc.msExitFullscreen?.()
  void Promise.resolve(done).catch(() => {})
}

/** Plein écran navigateur (à appeler depuis un clic utilisateur si possible). */
export async function requestExamFullscreen(): Promise<boolean> {
  if (isExamFullscreen()) return true
  if (!isFullscreenSupported()) return false
  try {
    await requestElementFullscreen(document.documentElement)
  } catch {
    /* refus, ou plein écran navigateur déjà actif */
  }
  return isExamFullscreen()
}

export function useAntiCheat(
  config: AntiCheatConfig,
  callbacks: AntiCheatCallbacks,
  options: AntiCheatOptions = {},
) {
  const violationCount = ref(0)
  const isFullscreen = ref(false)
  const isActive = ref(false)
  const warnings = ref<string[]>([])
  const fullscreenSupported = isFullscreenSupported()

  const isCritical = computed(() => violationCount.value >= config.maxViolations)

  function screenLeaveAllowed(): boolean {
    return !!toValue(options.allowScreenLeave) || DEV_ALLOW_INSPECTOR
  }

  function recordViolation(type: ViolationType, message: string) {
    const leaveTypes: ViolationType[] = ['tab_switch', 'window_blur', 'fullscreen_exit']
    if (leaveTypes.includes(type) && screenLeaveAllowed()) {
      return
    }

    // En dev : jamais d’échec / compteur pour « outils développeur ».
    if (type === 'devtools' && DEV_ALLOW_INSPECTOR) {
      return
    }

    violationCount.value++
    const violation: Violation = {
      type,
      timestamp: new Date().toISOString(),
      message,
    }
    callbacks.onViolation(violation)

    if (config.failOnTabSwitch && type === 'tab_switch') {
      callbacks.onFail('Changement d\'onglet détecté. Évaluation terminée.')
      return
    }

    if (config.failOnWindowBlur && type === 'window_blur') {
      callbacks.onFail('Fenêtre perdue. Évaluation terminée.')
      return
    }

    if (config.requireFullscreen && fullscreenSupported && type === 'fullscreen_exit') {
      callbacks.onFail('Mode plein écran quitté. Évaluation terminée.')
      return
    }

    if (violationCount.value >= config.maxViolations) {
      callbacks.onFail(`Nombre maximum de violations atteint (${config.maxViolations}).`)
      return
    }

    callbacks.onWarning(message)
    warnings.value.push(message)
  }

  function handleVisibilityChange() {
    if (!isActive.value || !config.failOnTabSwitch) return
    if (document.hidden) {
      recordViolation('tab_switch', 'Vous avez quitté l\'onglet de l\'évaluation.')
    }
  }

  function handleBlur() {
    if (!isActive.value || !config.failOnWindowBlur) return
    if (document.hidden) return
    recordViolation('window_blur', 'La fenêtre a perdu le focus.')
  }

  function handleCopy(e: ClipboardEvent) {
    if (!isActive.value || !config.blockCopyPaste) return
    e.preventDefault()
    recordViolation('copy_attempt', 'Tentative de copie bloquée.')
  }

  function handlePaste(e: ClipboardEvent) {
    if (!isActive.value || !config.blockCopyPaste) return
    e.preventDefault()
    recordViolation('paste_attempt', 'Tentative de collage bloquée.')
  }

  function handleContextMenu(e: MouseEvent) {
    if (!isActive.value || !config.blockContextMenu) return
    // Clic droit utile dans l’inspecteur en mode test.
    if (DEV_ALLOW_INSPECTOR) return
    e.preventDefault()
    recordViolation('context_menu', 'Menu contextuel bloqué.')
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!isActive.value) return

    const isDevtoolsShortcut =
      e.key === 'F12' ||
      ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))

    // Tests locaux : F12 / Ctrl+Shift+I autorisés pour voir Network.
    if (isDevtoolsShortcut && DEV_ALLOW_INSPECTOR) {
      return
    }

    const blocked = [
      (e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a', 'p', 'u', 's'].includes(e.key.toLowerCase()),
      isDevtoolsShortcut,
      e.altKey && e.key === 'Tab',
    ]

    // Alt+Tab autorisé si dépôt document (ou mode test).
    if (e.altKey && e.key === 'Tab' && screenLeaveAllowed()) {
      return
    }

    if (blocked.some(Boolean)) {
      e.preventDefault()
      if (isDevtoolsShortcut) {
        recordViolation('devtools', 'Raccourci développeur bloqué.')
      } else if (config.blockCopyPaste) {
        recordViolation('copy_attempt', 'Raccourci clavier bloqué.')
      }
    }
  }

  function syncFullscreenState() {
    const now = isExamFullscreen()
    const was = isFullscreen.value
    isFullscreen.value = now
    if (!was || now) return
    if (!isActive.value || !config.requireFullscreen || !fullscreenSupported) return
    if (screenLeaveAllowed()) return
    void enterFullscreen().then((entered) => {
      if (!entered && !isExamFullscreen()) {
        recordViolation('fullscreen_exit', 'Mode plein écran quitté.')
      }
    })
  }

  async function enterFullscreen(): Promise<boolean> {
    if (isExamFullscreen()) {
      isFullscreen.value = true
      return true
    }
    if (!fullscreenSupported) {
      if (config.requireFullscreen) {
        callbacks.onWarning('Plein écran non disponible sur cet appareil.')
      }
      return false
    }
    try {
      await requestElementFullscreen(document.documentElement)
    } catch {
      /* déjà en plein écran navigateur, ou autorisation refusée */
    }
    const active = isExamFullscreen()
    isFullscreen.value = active
    if (!active && config.requireFullscreen) {
      callbacks.onWarning('Activez le plein écran pour continuer l’épreuve.')
    }
    return active
  }

  function start() {
    isActive.value = true
    isFullscreen.value = isExamFullscreen()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('copy', handleCopy)
    document.addEventListener('paste', handlePaste)
    document.addEventListener('contextmenu', handleContextMenu)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('fullscreenchange', syncFullscreenState)
    document.addEventListener('webkitfullscreenchange', syncFullscreenState)
    window.addEventListener('resize', syncFullscreenState)

    if (config.requireFullscreen && fullscreenSupported && !isFullscreen.value) {
      void enterFullscreen()
    }
  }

  function stop() {
    isActive.value = false
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    window.removeEventListener('blur', handleBlur)
    document.removeEventListener('copy', handleCopy)
    document.removeEventListener('paste', handlePaste)
    document.removeEventListener('contextmenu', handleContextMenu)
    document.removeEventListener('keydown', handleKeyDown)
    document.removeEventListener('fullscreenchange', syncFullscreenState)
    document.removeEventListener('webkitfullscreenchange', syncFullscreenState)
    window.removeEventListener('resize', syncFullscreenState)

    exitDocumentFullscreen()
  }

  onUnmounted(stop)

  return {
    violationCount,
    isFullscreen,
    isActive,
    warnings,
    isCritical,
    start,
    stop,
    enterFullscreen,
    fullscreenSupported,
  }
}
