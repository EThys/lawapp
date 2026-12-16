<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppButton from '@/components/ui/AppButton.vue'
import HeroGreenPanel from '@/components/home/HeroGreenPanel.vue'

const AppDecorativeBg = defineAsyncComponent(() => import('@/components/ui/AppDecorativeBg.vue'))
const HomePricingSection = defineAsyncComponent(
  () => import('@/components/home/HomePricingSection.vue'),
)
import {
  ArrowRight,
  Shield,
  Clock,
  BarChart3,
  FileText,
  Sparkles,
  Briefcase,
  Award,
  GraduationCap,
  CircleCheck,
  Zap,
  Users,
  UserRound,
  KeyRound,
  ShieldCheck,
  Timer,
  Activity,
  Layers,
  Plus,
  Minus,
} from '@lucide/vue'

const auth = useAuthStore()
const route = useRoute()
const whyRef = ref<HTMLElement | null>(null)
const processRef = ref<HTMLElement | null>(null)
const pricingMount = ref(route.hash === '#tarifs')
const pricingAnchor = ref<HTMLElement | null>(null)
let whyMotion: { revert: () => void } | null = null
let processMotion: { revert: () => void } | null = null
let pricingObserver: IntersectionObserver | null = null

async function ensurePricingAndScroll(smooth = true) {
  pricingMount.value = true
  await nextTick()
  // Laisse le chunk async + layout se stabiliser avant le scroll.
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
  const el =
    pricingAnchor.value ||
    (document.getElementById('tarifs') as HTMLElement | null)
  el?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
}

/** Bandeau bas de page : inscription / accès selon invité ou compte existant. */
const homeFooterTeacherCta = computed(() => {
  if (!auth.isAuthenticated) {
    return { label: 'Inscription enseignant', to: '/register' }
  }
  if (auth.hasTeacherQuality) {
    return { label: 'Espace enseignant', to: '/teacher' }
  }
  return { label: 'Activer le profil enseignant', to: '/teacher/profile' }
})

const homeFooterAccessCta = computed(() => {
  if (!auth.isAuthenticated) {
    return { label: 'Connexion', to: '/login' }
  }
  if (!auth.hasTeacherQuality && !auth.hasStudentQuality) {
    return { label: 'Compléter mon compte', to: '/account' }
  }
  if (auth.hasStudentQuality && !auth.hasTeacherQuality) {
    return { label: 'Mon espace étudiant', to: '/student' }
  }
  if (auth.hasTeacherQuality && !auth.hasStudentQuality) {
    return { label: 'Activer le profil étudiant', to: '/student/profile' }
  }
  if (auth.activeWorkspace === 'teacher') {
    return { label: 'Mon espace étudiant', to: '/student' }
  }
  return { label: 'Mon espace enseignant', to: '/teacher' }
})

const homeFooterLead = computed(() => {
  if (!auth.isAuthenticated) {
    return "Inscription gratuite pour concevoir et diffuser vos évaluations. Le fil d'actualité est ouvert à tous, sans compte."
  }
  if (auth.hasTeacherQuality && auth.hasStudentQuality) {
    return 'Vos espaces enseignant et étudiant sont actifs. Basculez entre eux depuis votre compte ou ouvrez directement un tableau de bord.'
  }
  if (auth.hasStudentQuality && !auth.hasTeacherQuality) {
    return 'Votre espace étudiant est prêt. Activez aussi un profil enseignant pour créer et diffuser vos évaluations.'
  }
  if (auth.hasTeacherQuality && !auth.hasStudentQuality) {
    return 'Votre espace enseignant est prêt. Vous pouvez activer un profil étudiant pour passer des épreuves avec le même compte.'
  }
  return "Finalisez votre profil enseignant ou étudiant pour accéder aux tableaux de bord. Le fil d'actualité reste ouvert sans compte."
})

const modules = computed(() => [
  {
    tag: 'Module évaluation',
    title: 'Évaluations sécurisées',
    body: 'Créez TP, interrogations, devoirs et exercices pour vos étudiants, élèves et formations. Chronomètre, code d\'accès, anti-triche configurable et analyse des résultats.',
    cta: 'Espace enseignant',
    to: auth.isTeacher ? '/teacher' : '/register',
    icon: FileText,
    image: '/home-eval-preview.svg',
    imageAlt: 'Aperçu de l’interface de création d’évaluation LawApp50',
  },
  {
    tag: 'Module découverte',
    title: "Fil d'actualité",
    body: 'Capsules juridiques courtes en fil vertical, avec quiz. Pour étudiants, citoyens et professionnels.',
    cta: 'Explorer le fil',
    to: '/discover',
    icon: Sparkles,
    image: '/home-discover-banner.svg',
    imageAlt: "Aperçu du fil d'actualité sur mobile",
  },
])

const capabilities = [
  {
    num: 'I',
    icon: FileText,
    title: 'Création d\'évaluations',
    body: 'Concevez des évaluations pour vos étudiants, élèves et parcours de formation. Questions QCM, vrai/faux et réponses courtes, avec barème personnalisé.',
  },
  {
    num: 'II',
    icon: Shield,
    title: 'Surveillance intégrée',
    body: 'Chronomètre strict, détection de changement d\'onglet, blocage du copier-coller et mode plein écran obligatoire.',
  },
  {
    num: 'III',
    icon: Sparkles,
    title: "Fil d'actualité",
    body: 'Capsules juridiques courtes, quiz interactifs et défilement vertical. Accessible à tous, du lycéen à l\'avocat.',
  },
  {
    num: 'IV',
    icon: BarChart3,
    title: 'Résultats traçables',
    body: 'Tableau de bord enseignant, historique étudiant, export CSV et enregistrement de chaque violation.',
  },
]

const processSteps = [
  {
    n: '01',
    icon: UserRound,
    title: 'Inscription et connexion',
    body: 'Compte enseignant ou étudiant, avec identifiants distincts et espaces dédiés.',
  },
  {
    n: '02',
    icon: KeyRound,
    title: 'Diffusion par code',
    body: 'L\'enseignant publie l\'évaluation et partage un code à 6 caractères ou un lien direct.',
  },
  {
    n: '03',
    icon: ShieldCheck,
    title: 'Passation surveillée',
    body: 'L\'étudiant passe l\'épreuve sous chrono. Toute infraction est consignée automatiquement.',
  },
]

const whyChooseUs = [
  {
    icon: Shield,
    fx: 'shield',
    title: 'Des épreuves sérieuses',
    body: 'Le temps est limité. Vous choisissez les contrôles anti-triche. Chaque incident est noté.',
  },
  {
    icon: Zap,
    fx: 'zap',
    title: 'Prêt en quelques minutes',
    body: 'Créez un QCM ou un devoir, puis envoyez un code. L’étudiant n’installe rien.',
  },
  {
    icon: BarChart3,
    fx: 'chart',
    title: 'Notes faciles à suivre',
    body: 'Vous voyez les résultats, l’historique de chaque étudiant, et vous pouvez les exporter.',
  },
  {
    icon: Users,
    fx: 'users',
    title: 'Deux espaces distincts',
    body: 'L’enseignant et l’étudiant ont chacun leur espace, et leur propre inscription.',
  },
  {
    icon: FileText,
    fx: 'file',
    title: 'Plusieurs formats',
    body: 'TP, interrogation, devoir ou exercice. QCM, vrai/faux ou réponse courte. Vous fixez les points.',
  },
  {
    icon: CircleCheck,
    fx: 'check',
    title: 'Du petit groupe au concours',
    body: 'Contrôle continu, concours, certification ou recrutement : le même outil suffit.',
  },
]

const whyStats = [
  {
    value: '5 min',
    label: 'pour publier une épreuve',
    count: 5,
    suffix: ' min',
    icon: Timer,
  },
  {
    value: '100%',
    label: 'des passages sont suivis',
    count: 100,
    suffix: '%',
    icon: Activity,
  },
  {
    value: '4',
    label: 'types d’épreuves',
    count: 4,
    suffix: '',
    icon: Layers,
  },
] as const

const pillars = [
  { icon: FileText, label: '4 types d\'évaluation' },
  { icon: Clock, label: 'Chrono par session' },
  { icon: Shield, label: 'Anti-triche configurable' },
  { icon: BarChart3, label: 'Analyse des résultats' },
]

const evaluationUseCases = [
  {
    title: 'Recruteurs',
    body: 'Assurez-vous de pré-sélectionner les meilleurs candidats rapidement dans vos processus de recrutement.',
    icon: Briefcase,
    tone: 'slate',
  },
  {
    title: 'Certificateurs',
    body: 'Évaluez vos apprenants tout au long de la formation, jusqu’à l’évaluation finale certificative. Garantissez la crédibilité de votre certification et évaluez plus de candidats à distance.',
    icon: Award,
    tone: 'gold',
  },
  {
    title: 'Enseignement supérieur',
    body: 'Évaluez tout au long de l’année vos étudiants : concours d’admission, contrôle continu, examens partiels et finaux.',
    icon: GraduationCap,
    tone: 'brand',
  },
]

const faqItems = [
  {
    question: 'Qu’est-ce que l’évaluation en ligne et comment se distingue-t-elle de l’évaluation traditionnelle sur papier ?',
    answer:
      'L’évaluation en ligne dématérialise la mesure des compétences via des plateformes numériques, offrant plus de flexibilité qu’une évaluation sur papier. Les candidats peuvent passer des examens à distance, en temps réel ou de manière asynchrone, grâce à des technologies telles que le proctoring (télésurveillance). Ces outils assurent la sécurité des examens et la véracité des résultats, rendant l’expérience accessible et adaptée aux besoins des candidats.',
  },
  {
    question: 'Les évaluations en ligne sont-elles adaptées à tous les types de tests ?',
    answer:
      'Oui, les évaluations en ligne conviennent à différents types de tests, tels que les QCM, les réponses courtes, les dissertations, les évaluations pratiques, et même certains tests créatifs. LawApp50 permet une personnalisation selon vos besoins spécifiques.',
  },
  {
    question: 'Les évaluations en ligne sont-elles fiables ?',
    answer:
      'Oui, les évaluations en ligne à distance peuvent être plus fiables que les examens en présentiel lorsqu’elles s’appuient sur des outils de sécurité avancés : authentification des utilisateurs, verrouillage des navigateurs et analyse comportementale. Avec une plateforme sécurisée, il est possible de garantir l’intégrité et la validité des résultats.',
  },
  {
    question: 'Quels sont les avantages des examens en ligne par rapport aux examens traditionnels ?',
    answer:
      'Les examens en ligne offrent plusieurs avantages : flexibilité géographique (passer l’examen depuis n’importe où), réduction des coûts logistiques, accès rapide aux résultats, et analyse automatisée des performances pour les formateurs.',
  },
]

const faqOpenIndex = ref(0)

function toggleFaq(index: number) {
  faqOpenIndex.value = faqOpenIndex.value === index ? -1 : index
}

watch(
  () => route.hash,
  (hash) => {
    if (hash === '#tarifs') void ensurePricingAndScroll(true)
  },
)

onMounted(() => {
  // Toujours démarrer en haut sauf ancre explicite (#tarifs, #faq…).
  if (!route.hash) {
    window.scrollTo(0, 0)
  } else if (route.hash === '#tarifs') {
    void ensurePricingAndScroll(false)
  }

  if (pricingAnchor.value) {
    pricingObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        pricingMount.value = true
        pricingObserver?.disconnect()
        pricingObserver = null
      },
      { rootMargin: '120px 0px' },
    )
    pricingObserver.observe(pricingAnchor.value)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    whyRef.value?.classList.add('is-playing', 'is-intro', 'is-stats')
    whyRef.value?.querySelectorAll<HTMLElement>('.home-why__feature').forEach((el) => {
      el.classList.add('is-inview')
    })
    processRef.value?.querySelectorAll<HTMLElement>('.home-flow__step').forEach((el) => {
      el.style.opacity = '1'
    })
    return
  }

  if (!whyRef.value && !processRef.value) return

  void (async () => {
    const root = whyRef.value
    if (!root) return
    const intro = root.querySelector<HTMLElement>('.home-why__intro')
    const stats = root.querySelector<HTMLElement>('.home-why__stats')
    const features = Array.from(root.querySelectorAll<HTMLElement>('.home-why__feature'))

    const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
    ])
    gsap.registerPlugin(ScrollTrigger)

    const runCounters = () => {
      root.querySelectorAll<HTMLElement>('[data-count]').forEach((el, index) => {
        if (el.dataset.counted === '1') return
        const target = Number(el.dataset.count)
        if (!Number.isFinite(target)) return
        const suffix = el.dataset.suffix ?? ''
        const proxy = { n: 0 }
        el.dataset.counted = '1'
        el.classList.add('is-counting')
        el.textContent = `0${suffix}`
        gsap.to(proxy, {
          n: target,
          duration: target <= 10 ? 4.8 : 6.2,
          delay: index * 0.55,
          ease: 'none',
          onUpdate: () => {
            el.textContent = `${Math.round(proxy.n)}${suffix}`
          },
          onComplete: () => {
            el.textContent = `${target}${suffix}`
            el.classList.remove('is-counting')
            el.classList.add('is-counted')
          },
        })
      })
    }

    whyMotion = gsap.context(() => {
      if (intro) {
        ScrollTrigger.create({
          trigger: intro,
          start: 'top 82%',
          once: true,
          onEnter: () => root.classList.add('is-intro'),
        })
      }

      if (stats) {
        ScrollTrigger.create({
          trigger: stats,
          start: 'top 85%',
          once: true,
          onEnter: () => {
            root.classList.add('is-stats')
            runCounters()
          },
        })
      }

      const board = root.querySelector<HTMLElement>('.home-why__board')
      if (board && features.length) {
        // Ordre non séquentiel : 1 → 5 → 2 → 6 → 3 → 4 (index 0-based)
        const revealOrder = [0, 4, 1, 5, 2, 3]
          .filter((i) => i < features.length)
          .concat(
            features.map((_, i) => i).filter((i) => ![0, 4, 1, 5, 2, 3].includes(i)),
          )

        ScrollTrigger.create({
          trigger: board,
          start: 'top 82%',
          once: true,
          onEnter: () => {
            root.classList.add('is-playing')
            revealOrder.forEach((featureIndex, orderIndex) => {
              const feature = features[featureIndex]
              if (!feature) return
              gsap.delayedCall(orderIndex * 0.22, () => {
                feature.classList.add('is-inview')
              })
            })
          },
        })
      }
    }, root)

    const processRoot = processRef.value
    if (processRoot) {
      const path = processRoot.querySelector<SVGPathElement>('.home-flow__track-path')
      const steps = Array.from(processRoot.querySelectorAll<HTMLElement>('.home-flow__step'))

      processMotion = gsap.context(() => {
        if (path) {
          const length = path.getTotalLength()
          gsap.set(path, {
            strokeDasharray: length,
            strokeDashoffset: length,
            opacity: 1,
          })
        }
        gsap.set(steps, { opacity: 0, y: 32 })

        ScrollTrigger.create({
          trigger: processRoot,
          start: 'top 78%',
          once: true,
          onEnter: () => {
            processRoot.classList.add('is-drawing')
            const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
            if (path) {
              tl.to(path, {
                strokeDashoffset: 0,
                duration: 1.75,
                ease: 'power2.inOut',
              })
            }
            steps.forEach((step, index) => {
              tl.to(
                step,
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.75,
                  onStart: () => step.classList.add('is-hung'),
                },
                index === 0 ? '+=0.18' : '+=0.38',
              )
            })
          },
        })
      }, processRoot)
    }
  })()
})

onUnmounted(() => {
  pricingObserver?.disconnect()
  pricingObserver = null
  whyMotion?.revert()
  processMotion?.revert()
})
</script>

<template>
  <div>
    <section class="hero">
      <div class="hero__media" aria-hidden="true">
        <picture>
          <source srcset="/hero-ucc.webp" type="image/webp" />
          <img
            class="hero__media-photo"
            src="/hero-ucc.jpg"
            alt=""
            width="1000"
            height="500"
            fetchpriority="high"
            decoding="async"
          />
        </picture>
        <div class="hero__media-veil" />
      </div>

      <div class="hero__inner">
        <div class="hero__main">
          <h1 class="hero__title font-display hero-anim hero-anim--1">
            Créez vos évaluations.<br />
            <span class="hero__title-muted">Pour vos étudiants et formations.</span>
          </h1>

          <p class="hero__lead hero-anim hero-anim--2">
            Concevez, diffusez et corrigez TP, interrogations et exercices
            pour vos élèves, étudiants et parcours de formation.
          </p>

          <div class="hero__actions hero-anim hero-anim--3">
            <AppButton
              v-if="!auth.isAuthenticated"
              to="/register"
              size="lg"
              class="hover-lift group"
            >
              Espace enseignant
              <ArrowRight class="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </AppButton>
            <AppButton
              v-else-if="auth.isTeacher"
              to="/teacher"
              size="lg"
              class="hover-lift group"
            >
              Espace enseignant
              <ArrowRight class="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </AppButton>
            <AppButton
              :to="auth.isAuthenticated && auth.isStudent ? '/student' : '/register'"
              variant="outline"
              size="lg"
              class="hover-lift hero__btn-outline"
            >
              {{ auth.isStudent ? 'Espace étudiant' : 'Compte étudiant' }}
            </AppButton>
          </div>
        </div>

        <aside class="hero__aside">
          <Sparkles class="hero__mark hero-anim hero-anim--4" aria-hidden="true" />
          <HeroGreenPanel />
        </aside>
      </div>

      <div class="hero__scroll-hint" aria-hidden="true">
        <span class="hero__scroll-line" />
      </div>
    </section>

    <div class="home-after">
    <section class="home-trust">
      <div class="home-shell">
        <ul class="home-trust__row">
          <li
            v-for="(pillar, i) in pillars"
            :key="pillar.label"
            v-reveal="i * 60"
            class="home-pillar"
          >
            <span class="home-pillar__icon">
              <component :is="pillar.icon" class="w-5 h-5" />
            </span>
            <span class="home-pillar__label">{{ pillar.label }}</span>
          </li>
        </ul>
      </div>
    </section>

    <section id="pourquoi" ref="whyRef" class="home-why border-b border-line scroll-mt-20">
      <div class="home-shell home-why__inner">
        <div class="home-why__intro">
          <div class="home-why__copy">
            <p class="home-kicker home-why__kicker">Pourquoi nous choisir</p>
            <h2 class="home-section-title home-why__title">
              Tout pour évaluer, dans un seul outil
            </h2>
            <p class="home-why__lead">
              Vous créez l’épreuve. L’étudiant la passe en ligne. Vous lisez les notes.
            </p>
            <p class="home-why__sub">
              Pas besoin d’installer quoi que ce soit.
            </p>
            <div class="home-why__actions">
              <AppButton
                v-if="!auth.isAuthenticated"
                to="/register"
                size="lg"
                class="home-why__cta hover-lift group inline-flex"
              >
                Commencer gratuitement
                <ArrowRight class="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </AppButton>
              <AppButton
                v-else-if="auth.isTeacher"
                to="/teacher"
                size="lg"
                class="home-why__cta hover-lift group inline-flex"
              >
                Ouvrir mon espace
                <ArrowRight class="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </AppButton>
            </div>
          </div>

        </div>

        <ul class="home-why__stats" aria-label="Chiffres clés">
          <li v-for="stat in whyStats" :key="stat.label" class="home-why__stat">
            <span class="home-why__stat-icon" aria-hidden="true">
              <component :is="stat.icon" class="home-why__stat-svg" stroke-width="1.5" />
            </span>
            <span class="home-why__stat-value">
              <span
                class="home-why__count"
                :data-count="stat.count"
                :data-suffix="stat.suffix"
              >0{{ stat.suffix }}</span>
            </span>
            <span class="home-why__stat-label">{{ stat.label }}</span>
          </li>
        </ul>

        <div class="home-why__board">
          <ul class="home-why__grid">
            <li
              v-for="item in whyChooseUs"
              :key="item.title"
              class="home-why__feature"
              :class="`home-why__feature--${item.fx}`"
            >
              <span class="home-why__feature-icon" aria-hidden="true">
                <component :is="item.icon" class="home-why__feature-svg" stroke-width="1.5" />
              </span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.body }}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section class="home-band">
      <div class="home-shell">
        <div v-reveal class="home-block-head">
          <p class="home-kicker">Deux modules</p>
          <h2 class="home-section-title">Une plateforme, deux usages complémentaires.</h2>
          <p class="text-sm text-ink-muted mt-3 leading-relaxed">
            Pour les formateurs qui créent des évaluations, et pour ceux qui veulent comprendre le droit sans lourdeur.
          </p>
        </div>

        <div class="grid md:grid-cols-2 gap-6 lg:gap-8">
          <article
            v-for="(mod, i) in modules"
            :key="mod.title"
            v-reveal="{ delay: i * 100, from: i === 0 ? 'left' : 'right' }"
            class="home-module group flex flex-col"
          >
            <div class="home-module__media">
              <img
                :src="mod.image"
                :alt="mod.imageAlt"
                class="home-module__img"
                width="640"
                height="360"
                loading="lazy"
                decoding="async"
              />
              <div class="home-module__media-badge">
                <component :is="mod.icon" class="w-4 h-4" />
              </div>
            </div>
            <div class="home-module__body">
              <p class="label-caps mb-2">{{ mod.tag }}</p>
              <h3 class="font-display text-xl text-ink mb-3">{{ mod.title }}</h3>
              <p class="text-sm text-ink-muted leading-relaxed flex-1">{{ mod.body }}</p>
              <AppButton
                :to="mod.to"
                variant="outline"
                size="sm"
                class="mt-6 hover-lift group/link"
              >
                {{ mod.cta }}
                <ArrowRight class="w-3.5 h-3.5 transition-transform duration-300 group-hover/link:translate-x-1" />
              </AppButton>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="home-band home-features">
      <div class="home-shell home-features__layout">
        <div v-reveal class="home-features__intro">
          <p class="home-kicker">Fonctionnalités</p>
          <h2 class="home-section-title">Un outil complet, pas un gadget.</h2>
        </div>

        <ol class="home-features__list">
          <li
            v-for="(cap, i) in capabilities"
            :key="cap.num"
            v-reveal="{ delay: i * 120, from: 'right' }"
            class="home-feature"
          >
            <span class="home-feature__num">{{ cap.num }}</span>
            <div>
              <h3 class="home-feature__title">{{ cap.title }}</h3>
              <p class="home-feature__body">{{ cap.body }}</p>
            </div>
            <component :is="cap.icon" class="home-feature__icon" />
          </li>
        </ol>
      </div>
    </section>

    <section class="home-band home-process">
      <div class="home-shell">
        <div v-reveal class="home-block-head home-process__head">
          <p class="home-kicker">Processus</p>
          <h2 class="home-section-title">
            De la conception à la correction, en trois étapes.
          </h2>
          <p class="text-sm text-ink-muted leading-relaxed">
            Publiez une épreuve en quelques minutes, partagez un code simple, puis suivez la passation en direct.
          </p>
        </div>

        <div ref="processRef" class="home-flow">
          <svg class="home-flow__track" viewBox="0 0 1000 340" preserveAspectRatio="none" aria-hidden="true">
            <path
              class="home-flow__track-path"
              d="M110 70 C 260 70, 300 250, 500 250 S 740 90, 890 90"
            />
          </svg>

          <ol class="home-flow__list" aria-label="Processus en trois étapes">
            <li
              v-for="(step, i) in processSteps"
              :key="step.n"
              class="home-flow__step"
              :class="`home-flow__step--${i + 1}`"
            >
              <div class="home-flow__peg">
                <span class="home-flow__mark">{{ step.n }}</span>
                <span class="home-flow__stem" aria-hidden="true" />
                <span class="home-flow__clip" aria-hidden="true" />
              </div>
              <article class="home-flow__card">
                <span class="home-flow__icon" aria-hidden="true">
                  <component :is="step.icon" class="home-flow__svg" stroke-width="1.5" />
                </span>
                <h3>{{ step.title }}</h3>
                <p>{{ step.body }}</p>
              </article>
            </li>
          </ol>
        </div>
      </div>
    </section>

    <section class="home-band home-use-cases">
      <div class="home-shell">
        <div v-reveal class="home-block-head">
          <p class="home-kicker">Cas d’usage</p>
          <h2 class="home-section-title">
            Construit pour l’évaluation en ligne
          </h2>
          <p class="text-sm text-ink-muted mt-3 leading-relaxed">
            Recrutement, certification ou cursus universitaire : une même plateforme pour concevoir,
            diffuser et sécuriser vos épreuves.
          </p>
        </div>

        <div class="grid md:grid-cols-3 gap-6 lg:gap-8">
          <article
            v-for="(item, i) in evaluationUseCases"
            :key="item.title"
            v-reveal="{ delay: i * 80 }"
            class="home-use-case group flex flex-col"
            :class="`home-use-case--${item.tone}`"
          >
            <div class="home-use-case__banner">
              <img src="/home-use-case-pattern.svg" alt="" class="home-use-case__pattern" />
              <span class="home-use-case__icon-wrap">
                <component :is="item.icon" class="w-6 h-6" />
              </span>
            </div>
            <div class="home-use-case__body">
              <h3 class="font-display text-xl text-ink mb-3">{{ item.title }}</h3>
              <p class="text-sm text-ink-muted leading-relaxed flex-1">{{ item.body }}</p>
              <a
                href="#faq"
                class="home-use-case__link mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark group-hover:text-accent transition-colors"
              >
                En savoir plus
                <ArrowRight class="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section id="tarifs" ref="pricingAnchor" class="home-pricing-anchor scroll-mt-20">
      <Suspense v-if="pricingMount">
        <HomePricingSection />
        <template #fallback>
          <div class="home-pricing-fallback" aria-busy="true" aria-label="Chargement des tarifs" />
        </template>
      </Suspense>
    </section>

    <section id="faq" class="home-faq scroll-mt-20">
      <div class="home-faq__grid" aria-hidden="true" />
      <div class="home-shell home-faq__inner">
        <div class="home-faq__layout">
          <header v-reveal class="home-faq__mast">
            <p class="home-faq__index">
              <span>01</span>
              <span aria-hidden="true">—</span>
              <span>{{ String(faqItems.length).padStart(2, '0') }}</span>
            </p>
            <h2 class="home-faq__title">
              <span class="home-faq__title-mark">FAQ</span>
              <span class="home-faq__title-rest">Questions fréquemment posées</span>
            </h2>
            <p class="home-faq__lead">
              Tout ce qu’il faut savoir avant de lancer vos premières épreuves en ligne avec LawApp50.
            </p>
            <p class="home-faq__hint" aria-hidden="true">Ouvrez une question</p>
          </header>

          <ul v-reveal="{ delay: 90 }" class="home-faq__list" role="list">
            <li
              v-for="(item, i) in faqItems"
              :key="item.question"
              class="home-faq__item"
              :class="{ 'is-open': faqOpenIndex === i }"
            >
              <button
                type="button"
                class="home-faq__trigger"
                :aria-expanded="faqOpenIndex === i"
                :aria-controls="`faq-panel-${i}`"
                :id="`faq-trigger-${i}`"
                @click="toggleFaq(i)"
              >
                <span class="home-faq__num" aria-hidden="true">
                  {{ String(i + 1).padStart(2, '0') }}
                </span>
                <span class="home-faq__q">{{ item.question }}</span>
                <span class="home-faq__toggle" aria-hidden="true">
                  <Minus v-if="faqOpenIndex === i" class="home-faq__toggle-icon" stroke-width="2.25" />
                  <Plus v-else class="home-faq__toggle-icon" stroke-width="2.25" />
                </span>
              </button>
              <div
                :id="`faq-panel-${i}`"
                class="home-faq__panel"
                role="region"
                :aria-labelledby="`faq-trigger-${i}`"
              >
                <div class="home-faq__panel-inner">
                  <p class="home-faq__answer">{{ item.answer }}</p>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section class="home-cta relative bg-brand-dark text-white py-16 lg:py-20 overflow-hidden">
      <AppDecorativeBg />
      <div v-reveal class="relative home-shell flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div>
          <h2 class="home-section-title home-cta__title">
            Prêt à créer vos évaluations ?
          </h2>
          <p class="text-sm text-white/50 mt-3 max-w-md leading-relaxed">
            {{ homeFooterLead }}
          </p>
        </div>
        <div class="flex flex-col sm:flex-row gap-3 flex-shrink-0">
          <AppButton
            v-reveal="{ delay: 80 }"
            to="/discover"
            class="group !bg-accent !text-white hover:!bg-accent-hover w-full sm:w-auto hover-lift"
          >
            Fil d'actualité
            <Sparkles class="w-4 h-4 transition-transform duration-300 group-hover:rotate-12" />
          </AppButton>
          <AppButton
            v-reveal="{ delay: 160 }"
            :to="homeFooterTeacherCta.to"
            variant="outline"
            class="home-cta__btn-light w-full sm:w-auto hover-lift"
          >
            {{ homeFooterTeacherCta.label }}
          </AppButton>
          <AppButton
            v-reveal="{ delay: 240 }"
            :to="homeFooterAccessCta.to"
            variant="outline"
            class="home-cta__btn-light w-full sm:w-auto hover-lift"
          >
            {{ homeFooterAccessCta.label }}
          </AppButton>
        </div>
      </div>
    </section>
    </div>
  </div>
</template>

<style scoped>
.home-pricing-anchor {
  min-height: 1px;
}

.home-pricing-fallback {
  min-height: 22rem;
  margin: 2rem auto;
  width: min(72rem, calc(100% - 2rem));
  border-radius: 1rem;
  background: linear-gradient(90deg, #eef2f7 0%, #f8fafc 50%, #eef2f7 100%);
  background-size: 200% 100%;
  animation: home-pricing-shimmer 1.2s ease-in-out infinite;
}

@keyframes home-pricing-shimmer {
  0% { background-position: 100% 0; }
  100% { background-position: -100% 0; }
}

.hero {
  position: relative;
  overflow: hidden;
  border-bottom: 1px solid var(--color-line);
}

.hero__media {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.hero__media picture {
  display: contents;
}

.hero__media-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
  filter: saturate(0.9) contrast(1.03);
}

.hero__media-veil {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      105deg,
      color-mix(in srgb, var(--color-brand-dark) 10%, transparent) 0%,
      color-mix(in srgb, var(--color-paper-warm) 42%, transparent) 38%,
      color-mix(in srgb, var(--color-paper-warm) 38%, transparent) 62%,
      color-mix(in srgb, var(--color-brand-dark) 9%, transparent) 100%
    );
}

@media (max-width: 1023px) {
  .hero__media-veil {
    background:
      linear-gradient(
        180deg,
        color-mix(in srgb, var(--color-brand-dark) 8%, transparent) 0%,
        color-mix(in srgb, var(--color-paper-warm) 40%, transparent) 42%,
        color-mix(in srgb, var(--color-brand-dark) 8%, transparent) 100%
      );
  }
}

@media (max-width: 1023px) {
  .hero__inner {
    min-height: auto;
  }

  .hero__aside {
    min-height: auto;
  }

  .hero__title {
    max-width: none;
  }
}

.hero__inner {
  position: relative;
  z-index: 1;
  width: min(72rem, calc(100% - 2.75rem));
  max-width: 72rem;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 1fr;
  min-height: calc(100dvh - 7.5rem);
}

@media (min-width: 640px) {
  .hero__inner {
    width: min(72rem, calc(100% - 4.5rem));
  }
}

@media (min-width: 1024px) {
  .hero__inner {
    width: min(72rem, calc(100% - 7.5rem));
    grid-template-columns: 1fr 20rem;
  }
}

@media (min-width: 1280px) {
  .hero__inner {
    grid-template-columns: 1fr 22rem;
  }
}

.hero__main {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 3.5rem 1.5rem 3rem;
  position: relative;
}

.hero__main::before,
.hero__aside::before {
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border-radius: 6px;
}

.hero__main::before {
  content: '';
  position: absolute;
  inset: 8% 5% 8% -1rem;
  z-index: 0;
  background: linear-gradient(
    95deg,
    color-mix(in srgb, var(--color-paper) 82%, transparent) 0%,
    color-mix(in srgb, var(--color-paper-warm) 45%, transparent) 70%,
    transparent 100%
  );
  pointer-events: none;
  animation: hero-panel-in 1s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both;
}

.hero__main > * {
  position: relative;
  z-index: 1;
}

@media (min-width: 640px) {
  .hero__main {
    padding: 4rem 1.5rem 3.5rem;
  }
}

@media (min-width: 1024px) {
  .hero__main {
    padding: 4rem 2rem 4rem 1.25rem;
  }
}

@media (min-width: 1280px) {
  .hero__main {
    padding-left: 1.5rem;
    padding-right: 2.25rem;
  }
}

.hero__title {
  font-size: clamp(2.85rem, 5.6vw, 4.75rem);
  line-height: 1.02;
  letter-spacing: -0.035em;
  color: var(--color-ink);
  max-width: 16ch;
}

.hero__title-muted {
  color: var(--color-brand);
  font-weight: 400;
}

.hero__lead {
  margin-top: 1.5rem;
  max-width: 32rem;
  font-size: 1rem;
  line-height: 1.75;
  color: var(--color-ink-muted);
}

@media (min-width: 640px) {
  .hero__lead {
    font-size: 1.0625rem;
  }
}

.hero__actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 2.25rem;
}

.hero__actions :deep(a) {
  display: block;
  width: 100%;
}

.hero__actions :deep(button) {
  width: 100%;
}

@media (min-width: 480px) {
  .hero__actions {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .hero__actions :deep(a) {
    display: inline-block;
    width: auto;
  }

  .hero__actions :deep(button) {
    width: auto;
  }
}

.hero__btn-outline {
  background: color-mix(in srgb, var(--color-paper) 88%, white) !important;
  border-color: var(--color-line-strong) !important;
}

.hero__btn-outline:hover {
  background: var(--color-accent-light) !important;
  border-color: var(--color-accent) !important;
}

.hero__aside {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: transparent;
  overflow: hidden;
  min-height: 20rem;
  padding: 3.5rem 1.5rem 3rem;
}

.hero__aside::before {
  content: '';
  position: absolute;
  inset: 8% -1rem 8% 5%;
  z-index: 0;
  background: linear-gradient(
    275deg,
    color-mix(in srgb, var(--color-paper) 82%, transparent) 0%,
    color-mix(in srgb, var(--color-paper-warm) 45%, transparent) 70%,
    transparent 100%
  );
  pointer-events: none;
  animation: hero-panel-in 1s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both;
}

.hero__aside > * {
  position: relative;
  z-index: 1;
}

@media (min-width: 640px) {
  .hero__aside {
    padding: 4rem 1.5rem 3.5rem;
  }
}

@media (min-width: 1024px) {
  .hero__aside {
    min-height: auto;
    padding: 4rem 1.5rem 4rem 1.75rem;
    border-left: 1px solid color-mix(in srgb, var(--color-line) 80%, transparent);
  }
}

@media (min-width: 1280px) {
  .hero__aside {
    padding-right: 1.75rem;
    padding-left: 2rem;
  }
}

.hero__mark {
  position: absolute;
  top: 2rem;
  right: 2rem;
  width: 5rem;
  height: 5rem;
  color: color-mix(in srgb, var(--color-accent) 12%, transparent);
  pointer-events: none;
}

.hero__scroll-hint {
  position: absolute;
  bottom: 1.5rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  opacity: 0;
  animation: hero-fade-in 0.6s ease 1.1s forwards;
}

.hero__scroll-line {
  display: block;
  width: 1px;
  height: 2.5rem;
  background: linear-gradient(to bottom, var(--color-accent), transparent);
  animation: hero-scroll-line 2s ease-in-out infinite;
}

@keyframes hero-panel-in {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes hero-sparkle-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes hero-scroll-line {
  0%, 100% { opacity: 0.3; transform: scaleY(0.6); transform-origin: top; }
  50% { opacity: 1; transform: scaleY(1); transform-origin: top; }
}

@keyframes hero-fade-in {
  to { opacity: 0.7; }
}

@media (prefers-reduced-motion: reduce) {
  .hero__media-photo,
  .hero-anim,
  .hero__main::before,
  .hero__aside::before,
  .hero__mark,
  .hero__scroll-hint,
  .hero__scroll-line {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }

  .home-pillar:hover,
  .home-module:hover .home-module__icon,
  .home-flow__card:hover {
    transform: none;
  }
}

.home-shell {
  width: min(72rem, calc(100% - 2.75rem));
  max-width: 72rem;
  margin-inline: auto;
}

@media (min-width: 640px) {
  .home-shell {
    width: min(72rem, calc(100% - 4.5rem));
  }
}

@media (min-width: 1024px) {
  .home-shell {
    width: min(72rem, calc(100% - 7.5rem));
  }
}

.home-after {
  position: relative;
  background:
    radial-gradient(ellipse 70% 42% at 8% 0%, rgb(25 118 210 / 0.16), transparent 58%),
    radial-gradient(ellipse 55% 38% at 100% 12%, rgb(13 71 161 / 0.12), transparent 52%),
    radial-gradient(ellipse 48% 36% at 72% 100%, rgb(25 118 210 / 0.1), transparent 60%),
    linear-gradient(180deg, #e7eef6 0%, #f4f7fb 42%, #e9f0f8 100%);
}

.home-after::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgb(13 71 161 / 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgb(13 71 161 / 0.045) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(180deg, rgb(0 0 0 / 0.7), transparent 78%);
}

.home-after > * {
  position: relative;
  z-index: 1;
}

.home-band {
  padding: 4.5rem 0;
}

.home-process {
  background:
    radial-gradient(ellipse 46% 50% at 50% 0%, rgb(25 118 210 / 0.1), transparent 70%),
    #fff;
}

.home-process__head {
  max-width: 38rem;
  margin-inline: auto;
  margin-bottom: 2.75rem;
  text-align: center;
}

.home-process__head .home-section-title {
  text-transform: none;
  letter-spacing: -0.03em;
}

.home-flow {
  position: relative;
  margin: 0 auto;
  max-width: 64rem;
}

.home-flow__track {
  display: none;
}

.home-flow__list {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.home-flow__step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0;
  padding-left: 0.25rem;
  opacity: 0;
}

.home-flow__peg {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 2.75rem;
  margin-left: 0.15rem;
}

.home-flow__mark {
  position: relative;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 2.55rem;
  height: 2.55rem;
  border-radius: 999px;
  background: var(--color-brand);
  color: #fff;
  font-family: var(--font-display);
  font-size: 0.78rem;
  font-weight: 750;
  letter-spacing: 0.04em;
  box-shadow:
    0 0 0 5px #fff,
    0 0 0 7px rgb(13 71 161 / 0.16),
    0 10px 20px rgb(13 71 161 / 0.2);
}

.home-flow__stem {
  display: block;
  width: 2px;
  height: 1.15rem;
  background: linear-gradient(
    180deg,
    var(--color-brand) 0%,
    rgb(13 71 161 / 0.45) 100%
  );
}

.home-flow__clip {
  width: 0.85rem;
  height: 0.55rem;
  margin-top: -1px;
  border: 2px solid var(--color-brand);
  border-bottom: 0;
  border-radius: 0.45rem 0.45rem 0 0;
  background: #fff;
  box-shadow: 0 -1px 0 rgb(13 71 161 / 0.12);
}

.home-flow__card {
  position: relative;
  z-index: 1;
  width: 100%;
  margin-top: -2px;
  padding: 1.35rem 1.3rem 1.4rem;
  border: 1px solid rgb(13 71 161 / 0.12);
  border-radius: 1rem;
  background:
    linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
  box-shadow:
    0 16px 32px rgb(15 23 42 / 0.07),
    0 1px 0 rgb(255 255 255 / 0.9) inset;
  transform: rotate(-2.2deg);
  transform-origin: 20% top;
  transition:
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.35s ease,
    border-color 0.35s ease;
}

.home-flow__card::before {
  content: '';
  position: absolute;
  top: -0.45rem;
  left: 1rem;
  width: 1.5rem;
  height: 0.7rem;
  border: 1.5px solid rgb(13 71 161 / 0.2);
  border-bottom: 0;
  border-radius: 0.45rem 0.45rem 0 0;
  background: linear-gradient(180deg, #fff 40%, #eef4fb 100%);
}

.home-flow__card::after {
  content: '';
  position: absolute;
  inset: 0.55rem;
  border-radius: 0.7rem;
  border: 1px dashed rgb(13 71 161 / 0.1);
  pointer-events: none;
}

.home-flow__step--1 .home-flow__card {
  transform: rotate(-2.6deg);
}

.home-flow__step--2 .home-flow__card {
  transform: rotate(2.4deg);
  transform-origin: 50% top;
}

.home-flow__step--3 .home-flow__card {
  transform: rotate(-1.8deg);
  transform-origin: 70% top;
}

.home-flow__card:hover {
  transform: rotate(1.8deg) translateY(4px);
  border-color: rgb(13 71 161 / 0.28);
  box-shadow:
    0 24px 44px rgb(13 71 161 / 0.14),
    0 1px 0 rgb(255 255 255 / 0.95) inset;
}

.home-flow__step--1 .home-flow__card:hover {
  transform: rotate(2deg) translateY(5px) scale(1.01);
}

.home-flow__step--2 .home-flow__card:hover {
  transform: rotate(-2.2deg) translateY(5px) scale(1.01);
}

.home-flow__step--3 .home-flow__card:hover {
  transform: rotate(2.4deg) translateY(5px) scale(1.01);
}

.home-flow__icon {
  display: grid;
  place-items: center;
  width: 2.45rem;
  height: 2.45rem;
  margin-bottom: 0.9rem;
  border-radius: 0.75rem;
  background: rgb(13 71 161 / 0.08);
  color: var(--color-brand);
  box-shadow: inset 0 0 0 1px rgb(13 71 161 / 0.06);
}

.home-flow__svg {
  width: 1.15rem;
  height: 1.15rem;
}

.home-flow__card h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.1rem;
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.home-flow__card p {
  margin: 0.55rem 0 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

@media (min-width: 900px) {
  .home-flow {
    min-height: 27rem;
    padding: 0.35rem 0 1rem;
  }

  .home-flow__track {
    display: block;
    position: absolute;
    inset: 0 0 auto;
    width: 100%;
    height: 14.5rem;
    overflow: visible;
    pointer-events: none;
    z-index: 0;
  }

  .home-flow__track-path {
    fill: none;
    stroke: var(--color-brand);
    stroke-width: 3.5;
    stroke-linecap: round;
    stroke-opacity: 0.38;
  }

  .home-flow__list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0 1.75rem;
    align-items: start;
    min-height: 25rem;
  }

  .home-flow__step {
    align-items: center;
    padding: 0;
  }

  .home-flow__peg {
    margin-left: 0;
  }

  .home-flow__step--1 {
    margin-top: 0.2rem;
  }

  .home-flow__step--2 {
    margin-top: 10.25rem;
  }

  .home-flow__step--3 {
    margin-top: 1.5rem;
  }

  .home-flow__mark {
    width: 2.85rem;
    height: 2.85rem;
    font-size: 0.82rem;
  }

  .home-flow__stem {
    height: 1.35rem;
  }

  .home-flow__card::before {
    left: 50%;
    transform: translateX(-50%);
  }

  .home-flow__step--1 .home-flow__card {
    transform: rotate(-3deg);
  }

  .home-flow__step--2 .home-flow__card {
    transform: rotate(2.8deg);
  }

  .home-flow__step--3 .home-flow__card {
    transform: rotate(-2.2deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-flow__step {
    opacity: 1 !important;
    transform: none !important;
  }

  .home-flow__card,
  .home-flow__step--1 .home-flow__card,
  .home-flow__step--2 .home-flow__card,
  .home-flow__step--3 .home-flow__card,
  .home-flow__card:hover,
  .home-flow__step--1 .home-flow__card:hover,
  .home-flow__step--2 .home-flow__card:hover,
  .home-flow__step--3 .home-flow__card:hover {
    transform: none;
  }
}

.home-kicker {
  margin: 0 0 0.45rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.home-section-title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: clamp(1.7rem, 2.8vw, 2.45rem);
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  line-height: 1.15;
  color: var(--color-brand-dark);
}

.home-block-head {
  max-width: 40rem;
  margin-bottom: 1.75rem;
}

.home-block-head p:last-of-type,
.home-block-head .text-sm {
  margin-top: 0.75rem;
}

.home-trust {
  background: linear-gradient(180deg, #1565c0 0%, var(--color-brand) 58%, #0a3d8f 100%);
  color: white;
}

.home-trust__row {
  display: flex;
  align-items: stretch;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.35rem 0;
  min-height: 6.3rem;
  margin: 0;
  padding: 0.65rem 0.5rem;
  list-style: none;
}

.home-pillar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  flex: 0 1 auto;
  min-height: 4.6rem;
  padding: 0.55rem 1.35rem;
  color: white;
  text-align: left;
}

.home-pillar + .home-pillar {
  box-shadow: inset 1px 0 0 rgb(255 255 255 / 0.28);
}

.home-pillar__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 2.55rem;
  height: 2.55rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.14);
  color: white;
}

.home-pillar__label {
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  line-height: 1.25;
  text-transform: uppercase;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .home-pillar + .home-pillar {
    box-shadow: none;
  }

  .home-pillar {
    flex-basis: 100%;
    justify-content: flex-start;
    padding-inline: 1.25rem;
  }

  .home-pillar__label {
    white-space: normal;
  }

  .home-trust__row {
    align-items: stretch;
    padding-block: 0.85rem;
  }
}

.home-module {
  position: relative;
  overflow: hidden;
  border-radius: 0.85rem;
  background: white;
  box-shadow: 0 18px 44px rgb(13 71 161 / 0.08);
  transition: transform 0.25s ease;
}

.home-module:hover {
  transform: translateY(-4px);
  box-shadow: 0 20px 48px rgb(25 118 210 / 0.12);
}

.home-module__media {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: var(--color-paper-warm);
  border-bottom: 1px solid var(--color-line);
}

.home-module__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-module:hover .home-module__img {
  transform: scale(1.03);
}

.home-module__media-badge {
  position: absolute;
  right: 0.85rem;
  bottom: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.55rem;
  background: white;
  border: 1px solid var(--color-line);
  color: var(--color-accent);
  box-shadow: 0 8px 20px rgb(15 23 42 / 0.1);
}

.home-module__body h3 {
  font-family: var(--font-sans);
  font-weight: 700;
  color: var(--color-brand-dark);
}

.home-module__body {
  padding: 1.15rem 1.15rem 1.35rem;
}

@media (min-width: 1024px) {
  .home-module__body {
    padding: 2rem 2rem 2.25rem;
  }
}

.home-use-cases {
  background: transparent;
}

.home-use-case {
  overflow: visible;
  border-radius: 0.85rem;
  background: white;
  box-shadow: 0 18px 44px rgb(13 71 161 / 0.08);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.home-use-case:hover {
  transform: translateY(-3px);
  box-shadow: 0 18px 44px rgb(25 118 210 / 0.1);
}

.home-use-case__banner {
  position: relative;
  height: 9.5rem;
  overflow: visible;
  border-radius: 0.85rem 0.85rem 0 0;
  background: var(--color-brand);
}

.home-use-case__pattern {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
  pointer-events: none;
}

.home-use-case--gold .home-use-case__banner {
  background: color-mix(in srgb, var(--color-brand) 88%, #c9a227 12%);
}

.home-use-case--gold .home-use-case__pattern {
  filter: hue-rotate(-18deg) saturate(1.15);
}

.home-use-case--slate .home-use-case__banner {
  background: color-mix(in srgb, var(--color-brand) 55%, #64748b 45%);
}

.home-use-case--slate .home-use-case__pattern {
  filter: saturate(0.35) brightness(0.95);
}

.home-use-case__icon-wrap {
  position: absolute;
  left: 1.25rem;
  bottom: -1.35rem;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  background: white;
  border: 1px solid var(--color-line);
  color: var(--color-brand-dark);
  box-shadow: 0 10px 24px rgb(15 23 42 / 0.12);
}

.home-use-case__body {
  padding: 2.15rem 1.15rem 1.25rem;
}

.home-use-case__body h3 {
  font-family: var(--font-sans);
  font-weight: 700;
  color: var(--color-brand-dark);
}

.home-why .home-section-title,
.home-why__title {
  text-transform: none;
  letter-spacing: -0.035em;
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 3.4vw, 2.65rem);
  max-width: 14ch;
  line-height: 1.12;
}

.home-why__kicker {
  margin-bottom: 0.85rem;
}

.home-why__lead {
  max-width: 32rem;
  margin: 1.1rem 0 0;
  font-size: clamp(1.05rem, 1.5vw, 1.2rem);
  font-weight: 500;
  line-height: 1.55;
  color: var(--color-ink);
}

.home-why__sub {
  max-width: 32rem;
  margin: 0.55rem 0 0;
  font-size: 0.975rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.home-why__actions {
  margin-top: 1.6rem;
}

.home-why__cta {
  min-height: 3rem;
  padding-inline: 1.25rem;
}

.home-why {
  background: transparent;
  padding: 3.5rem 0 4rem;
}

@media (min-width: 1024px) {
  .home-why {
    padding: 5rem 0 5.5rem;
  }
}

.home-why__inner {
  display: flex;
  flex-direction: column;
  gap: 2.25rem;
}

@media (min-width: 1024px) {
  .home-why__inner {
    gap: 2.75rem;
  }
}

.home-why__intro {
  display: block;
  max-width: 40rem;
}

.home-why__stats {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0;
  margin: 0;
  padding: 0.25rem 0;
  list-style: none;
  border-top: 1px solid rgb(15 23 42 / 0.1);
  border-bottom: 1px solid rgb(15 23 42 / 0.1);
}

@media (min-width: 720px) {
  .home-why__stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.home-why__stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.7rem;
  margin: 0;
  padding: 1.35rem 0;
  border-bottom: 1px solid rgb(15 23 42 / 0.08);
  background: transparent;
}

.home-why__stat:last-child {
  border-bottom: 0;
}

@media (min-width: 720px) {
  .home-why__stat {
    padding: 1.5rem 1.5rem 1.5rem 0;
    border-bottom: 0;
    border-right: 1px solid rgb(15 23 42 / 0.1);
  }

  .home-why__stat:last-child {
    border-right: 0;
    padding-right: 0;
  }

  .home-why__stat:not(:first-child) {
    padding-left: 1.5rem;
  }
}

.home-why__stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.35rem;
  height: 2.35rem;
  border-radius: 999px;
  color: var(--color-brand);
  background: rgb(13 71 161 / 0.08);
}

.home-why__stat-svg {
  width: 1.15rem;
  height: 1.15rem;
}

.home-why__stat-value,
.home-why__stat-value .home-why__count {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(2.15rem, 3.2vw, 2.85rem);
  font-weight: 750;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.home-why__count {
  display: inline-block;
  transform-origin: left center;
  transition: transform 0.35s ease, filter 0.35s ease;
}

.home-why__count.is-counting {
  transform: translateY(-2px) scale(1.04);
  filter: blur(0.35px);
}

.home-why__count.is-counted {
  animation: why-count-settle 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes why-count-settle {
  0% { transform: scale(1.06); }
  55% { transform: scale(0.985); }
  100% { transform: scale(1); }
}

.home-why__stat-label {
  display: block;
  max-width: 18ch;
  font-size: 0.9375rem;
  font-weight: 500;
  line-height: 1.45;
  color: var(--color-ink-muted);
}

.home-why__board {
  background: #fff;
  border: 1px solid var(--color-line);
  border-radius: 1.15rem;
  padding: 0;
  overflow: visible;
  box-shadow: 0 10px 30px rgb(15 23 42 / 0.04);
  isolation: isolate;
}

.home-why__grid {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 768px) {
  .home-why__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .home-why__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.home-why__feature {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
  margin: 0;
  padding: 1.45rem 1.25rem;
  border-bottom: 1px solid var(--color-line);
  background: #fff;
  opacity: 0;
  transform-style: preserve-3d;
  transform-origin: center center;
  transition:
    transform 0.4s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.4s ease,
    background 0.35s ease,
    z-index 0s;
  will-change: transform;
}

@media (min-width: 768px) {
  .home-why__feature {
    padding: 1.6rem 1.45rem;
    border-right: 1px solid var(--color-line);
  }

  .home-why__feature:nth-child(2n) {
    border-right: 0;
  }

  .home-why__feature:nth-last-child(-n + 2) {
    border-bottom: 0;
  }
}

@media (min-width: 1100px) {
  .home-why__feature {
    border-right: 1px solid var(--color-line);
    border-bottom: 1px solid var(--color-line);
  }

  .home-why__feature:nth-child(2n) {
    border-right: 1px solid var(--color-line);
  }

  .home-why__feature:nth-child(3n) {
    border-right: 0;
  }

  .home-why__feature:nth-last-child(-n + 2) {
    border-bottom: 1px solid var(--color-line);
  }

  .home-why__feature:nth-last-child(-n + 3) {
    border-bottom: 0;
  }
}

.home-why__feature:last-child {
  border-bottom: 0;
}

.home-why__feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.7rem;
  color: var(--color-brand);
  background: var(--color-accent-light);
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), background 0.35s ease;
}

.home-why__feature-svg {
  width: 1.15rem;
  height: 1.15rem;
}

.home-why__feature h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 750;
  letter-spacing: -0.02em;
  line-height: 1.3;
  color: var(--color-ink);
}

.home-why__feature p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
  max-width: 34ch;
}

.home-why__feature.is-inview:hover {
  z-index: 3;
  background: #fff;
  transform: translateY(-10px) scale(1.035) rotateX(2deg);
  box-shadow:
    0 22px 40px rgb(15 23 42 / 0.12),
    0 8px 16px rgb(13 71 161 / 0.08),
    0 0 0 1px rgb(13 71 161 / 0.1);
}

.home-why__feature.is-inview:hover .home-why__feature-icon {
  transform: scale(1.08) translateZ(12px);
  background: rgb(13 71 161 / 0.12);
  box-shadow: 0 8px 18px rgb(13 71 161 / 0.16);
}

.home-why__feature.is-inview:hover h3 {
  color: var(--color-brand-dark);
}

.home-why__feature--shield:hover .home-why__feature-icon {
  animation: why-shield 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-why__feature--zap:hover .home-why__feature-icon {
  animation: why-zap 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-why__feature--chart:hover .home-why__feature-svg {
  transform-origin: bottom center;
  animation: why-chart 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-why__feature--users:hover .home-why__feature-icon {
  animation: why-users 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-why__feature--file:hover .home-why__feature-icon {
  animation: why-file 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-why__feature--check:hover .home-why__feature-icon {
  animation: why-check 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes why-shield {
  0% { transform: scale(1) rotate(0); }
  35% { transform: scale(1.18) rotate(-10deg); }
  65% { transform: scale(0.96) rotate(6deg); }
  100% { transform: scale(1.04) rotate(0); }
}

@keyframes why-zap {
  0% { transform: translateX(0) rotate(0); }
  25% { transform: translateX(-5px) rotate(-10deg) scale(1.08); }
  55% { transform: translateX(6px) rotate(8deg) scale(1.06); }
  100% { transform: translateX(0) rotate(0) scale(1.04); }
}

@keyframes why-chart {
  0% { transform: scaleY(0.35); }
  65% { transform: scaleY(1.15); }
  100% { transform: scaleY(1); }
}

@keyframes why-users {
  0% { transform: translateX(0) scale(1); }
  35% { transform: translateX(-5px) scale(1.08); }
  70% { transform: translateX(5px) scale(1.08); }
  100% { transform: translateX(0) scale(1.04); }
}

@keyframes why-file {
  0% { transform: rotate(0) scale(1); }
  50% { transform: rotate(-8deg) scale(1.08); }
  100% { transform: rotate(0) scale(1.04); }
}

@keyframes why-check {
  0% { transform: scale(0.75); }
  55% { transform: scale(1.12); }
  100% { transform: scale(1.04); }
}

@keyframes why-rise {
  from { opacity: 0; transform: translateY(22px); }
  to { opacity: 1; transform: none; }
}

@keyframes why-pop {
  from { opacity: 0; transform: scale(0.92) translateY(16px); }
  to { opacity: 1; transform: none; }
}

@keyframes why-draw {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

.home-why.is-intro .home-why__kicker,
.home-why.is-intro .home-section-title,
.home-why.is-intro .home-why__lead,
.home-why.is-intro .home-why__sub,
.home-why.is-intro .home-why__actions {
  animation: why-rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.home-why.is-intro .home-section-title { animation-delay: 0.08s; }
.home-why.is-intro .home-why__lead { animation-delay: 0.14s; }
.home-why.is-intro .home-why__sub { animation-delay: 0.2s; }
.home-why.is-intro .home-why__actions { animation-delay: 0.28s; }

.home-why.is-stats .home-why__stat {
  animation: why-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.home-why.is-stats .home-why__stat:nth-child(2) { animation-delay: 0.1s; }
.home-why.is-stats .home-why__stat:nth-child(3) { animation-delay: 0.2s; }

.home-why__feature.is-inview {
  animation: why-feature-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes why-feature-in {
  from {
    opacity: 0;
    translate: 0 18px;
  }
  to {
    opacity: 1;
    translate: 0 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-why__feature {
    opacity: 1;
  }

  .home-why__feature.is-inview {
    animation: none;
  }

  .home-why__feature.is-inview:hover {
    transform: none;
    box-shadow: none;
  }

  .home-why__feature.is-inview:hover .home-why__feature-icon {
    transform: none;
    animation: none;
    box-shadow: none;
  }

  .home-why__count.is-counting,
  .home-why__count.is-counted {
    transform: none;
    filter: none;
    animation: none;
  }
}

.home-faq {
  position: relative;
  padding: 3.5rem 0 4rem;
  background: #fff;
  color: var(--color-brand-dark);
  overflow: hidden;
}

@media (min-width: 1024px) {
  .home-faq {
    padding: 5.75rem 0 6.25rem;
  }
}

.home-faq__grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgb(13 71 161 / 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgb(13 71 161 / 0.06) 1px, transparent 1px);
  background-size: 4.5rem 4.5rem;
  mask-image: radial-gradient(ellipse 70% 60% at 30% 20%, #000 20%, transparent 75%);
  pointer-events: none;
}

.home-faq__inner {
  position: relative;
  z-index: 1;
}

.home-faq__layout {
  display: grid;
  gap: 2.25rem;
}

@media (min-width: 1024px) {
  .home-faq__layout {
    grid-template-columns: minmax(14rem, 22rem) minmax(0, 1fr);
    gap: 4rem 5rem;
    align-items: start;
  }
}

.home-faq__mast {
  max-width: 22rem;
}

@media (min-width: 1024px) {
  .home-faq__mast {
    position: sticky;
    top: 7.5rem;
  }
}

.home-faq__index {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 1.1rem;
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 45%, transparent);
}

.home-faq__title {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  margin: 0;
}

.home-faq__title-mark {
  font-family: var(--font-display);
  font-size: clamp(3.75rem, 10vw, 6.5rem);
  font-weight: 800;
  line-height: 0.85;
  letter-spacing: -0.06em;
  color: var(--color-brand);
}

.home-faq__title-rest {
  max-width: 14ch;
  font-family: var(--font-display);
  font-size: clamp(1.35rem, 2.4vw, 1.85rem);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.03em;
  color: var(--color-brand-dark);
}

.home-faq__lead {
  margin: 1.15rem 0 0;
  max-width: 28rem;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--color-ink-muted);
}

.home-faq__hint {
  display: none;
  margin: 1.75rem 0 0;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-brand);
}

@media (min-width: 1024px) {
  .home-faq__hint {
    display: block;
  }
}

.home-faq__list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--color-line);
}

.home-faq__item {
  border-bottom: 1px solid var(--color-line);
  transition: background 0.35s ease;
}

.home-faq__item.is-open {
  background: linear-gradient(90deg, rgb(25 118 210 / 0.1) 0%, rgb(25 118 210 / 0.03) 42%, transparent 100%);
}

.home-faq__trigger {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.85rem 1rem;
  align-items: start;
  width: 100%;
  margin: 0;
  padding: 1.15rem 0.15rem 1.15rem 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
}

@media (min-width: 768px) {
  .home-faq__trigger {
    gap: 1.15rem 1.35rem;
    padding: 1.35rem 0.35rem 1.35rem 0.15rem;
  }
}

.home-faq__num {
  padding-top: 0.2rem;
  font-family: var(--font-display);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--color-brand);
  transition: color 0.3s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-faq__item.is-open .home-faq__num {
  color: var(--color-brand-dark);
  transform: translateY(0.05rem) scale(1.08);
}

.home-faq__q {
  font-family: var(--font-display);
  font-size: clamp(1rem, 1.7vw, 1.2rem);
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.02em;
  color: var(--color-brand-dark);
  transition: color 0.25s ease;
}

.home-faq__trigger:hover .home-faq__q {
  color: var(--color-brand);
}

.home-faq__item.is-open .home-faq__q {
  color: var(--color-brand-dark);
}

.home-faq__toggle {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  margin-top: 0.05rem;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  color: var(--color-brand);
  transition:
    background 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-faq__trigger:hover .home-faq__toggle {
  border-color: var(--color-brand);
  color: var(--color-brand-dark);
}

.home-faq__item.is-open .home-faq__toggle {
  background: var(--color-brand);
  border-color: var(--color-brand);
  color: #fff;
  transform: rotate(90deg);
}

.home-faq__toggle-icon {
  width: 0.95rem;
  height: 0.95rem;
}

.home-faq__panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.home-faq__item.is-open .home-faq__panel {
  grid-template-rows: 1fr;
}

.home-faq__panel-inner {
  overflow: hidden;
  min-height: 0;
}

.home-faq__answer {
  margin: 0;
  padding: 0 2.5rem 1.35rem 2.55rem;
  max-width: 46rem;
  font-size: 0.9375rem;
  line-height: 1.75;
  color: var(--color-ink-muted);
  border-left: 2px solid var(--color-brand);
  margin-left: 0.35rem;
  opacity: 0;
  transform: translateY(-0.25rem);
  transition:
    opacity 0.15s ease,
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

@media (min-width: 768px) {
  .home-faq__answer {
    padding: 0 3rem 1.55rem 3.35rem;
    margin-left: 0.55rem;
  }
}

.home-faq__item.is-open .home-faq__answer {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .home-faq__panel,
  .home-faq__answer,
  .home-faq__num,
  .home-faq__toggle {
    transition: none;
  }

  .home-faq__item.is-open .home-faq__toggle {
    transform: none;
  }
}

.home-features__layout {
  display: grid;
  gap: 2rem;
  align-items: start;
}

.home-features__intro .home-section-title {
  max-width: 12ch;
}

.home-features__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.home-feature {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 1rem 1.25rem;
  align-items: center;
  padding: 1.45rem 0.2rem;
  border-top: 1px solid rgb(13 71 161 / 0.14);
}

.home-feature:last-child {
  border-bottom: 1px solid rgb(13 71 161 / 0.14);
}

.home-feature__num {
  font-size: clamp(1.8rem, 2.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--color-brand);
}

.home-feature__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-brand-dark);
}

.home-feature__body {
  margin: 0.3rem 0 0;
  max-width: 42rem;
  font-size: 0.95rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.home-feature__icon {
  width: 1.35rem;
  height: 1.35rem;
  color: var(--color-accent);
}

@media (min-width: 1024px) {
  .home-features__layout {
    grid-template-columns: minmax(16rem, 22rem) minmax(0, 1fr);
    gap: 4.5rem;
  }

  .home-features__intro {
    position: sticky;
    top: 8.5rem;
  }
}

.home-cta__title {
  color: white;
}

/* CTA « Prêt à créer vos évaluations ? » - fond blanc, libellé bleu */
.home-cta__btn-light {
  background-color: #fff !important;
  color: var(--color-accent) !important;
  border-color: rgb(255 255 255 / 0.45) !important;
}

.home-cta__btn-light:hover {
  background-color: var(--color-accent-light) !important;
  color: var(--color-accent-hover) !important;
  border-color: #fff !important;
}

</style>
