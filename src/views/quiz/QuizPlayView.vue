<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'
import { useServerShimmer } from '@/composables/useServerShimmer'
import type { QuizLevelNode, QuizQuestionNode, QuizOptionNode } from '@/api/types'
import { scoreQuizLevel } from '@/utils/quizApiMapper'
import { ArrowLeft, Check, X, Trophy, Zap } from '@lucide/vue'

const route = useRoute()
const router = useRouter()
const quizStore = useQuizStore()
const { showShimmer: quizShimmer } = useServerShimmer(computed(() => quizStore.loading))

const quizId = Number(route.params.id)
const levelIndex = ref(0)
const questionIndex = ref(0)
const selectedOptionId = ref<number | null>(null)
const revealed = ref(false)
const answers = ref<Record<number, number>>({})
const finished = ref(false)
const score = ref(0)
const maxScore = ref(0)
const streak = ref(0)
const bestStreak = ref(0)
const progressError = ref('')
const syncingLevel = ref(false)
const timerLeft = ref(20)
const timerActive = ref(false)
let timerHandle: ReturnType<typeof setInterval> | null = null

const TIMER_SECONDS = 20

const TILES = [
  { shape: '△', class: 'kq-tile--a' },
  { shape: '◇', class: 'kq-tile--b' },
  { shape: '○', class: 'kq-tile--c' },
  { shape: '□', class: 'kq-tile--d' },
] as const

const levels = computed(() => quizStore.current?.levels ?? [])
const currentLevel = computed(() => levels.value[levelIndex.value])
const questions = computed(() => currentLevel.value?.questions ?? [])
const currentQuestion = computed(() => questions.value[questionIndex.value] as QuizQuestionNode | undefined)

const totalQuestions = computed(() =>
  levels.value.reduce((acc, lvl) => acc + (lvl.questions?.length ?? 0), 0),
)

const globalQuestionNumber = computed(() => {
  let n = 0
  for (let i = 0; i < levelIndex.value; i++) {
    n += levels.value[i]?.questions?.length ?? 0
  }
  return n + questionIndex.value + 1
})

const answeredCount = computed(() => Object.keys(answers.value).length)

const progress = computed(() =>
  totalQuestions.value ? Math.round((answeredCount.value / totalQuestions.value) * 100) : 0,
)

const isLastQuestion = computed(
  () =>
    levelIndex.value === levels.value.length - 1 &&
    questionIndex.value === questions.value.length - 1,
)

const lastAnswerCorrect = computed(() => {
  if (selectedOptionId.value == null || !currentQuestion.value) return false
  const correct = currentQuestion.value.options?.find((o) => o.valid)
  return correct?.id === selectedOptionId.value
})

function levelOrderOf(level: QuizLevelNode | undefined, index: number): number {
  return level?.levelOrder ?? index + 1
}

function tileMeta(index: number) {
  return TILES[index % TILES.length]
}

function stopTimer() {
  timerActive.value = false
  if (timerHandle) {
    clearInterval(timerHandle)
    timerHandle = null
  }
}

function startTimer() {
  stopTimer()
  timerLeft.value = TIMER_SECONDS
  timerActive.value = true
  timerHandle = setInterval(() => {
    if (timerLeft.value <= 1) {
      stopTimer()
      timerLeft.value = 0
      if (!revealed.value && currentQuestion.value) {
        // Temps écoulé : aucune sélection = incorrect
        revealed.value = true
        streak.value = 0
      }
      return
    }
    timerLeft.value -= 1
  }, 1000)
}

async function syncLevelCompletion(levelIdx: number) {
  const level = levels.value[levelIdx]
  if (!level || !Number.isFinite(quizId)) return
  const levelScore = scoreQuizLevel(level, answers.value)
  syncingLevel.value = true
  progressError.value = ''
  try {
    const result = await quizStore.recordLevelProgress(quizId, {
      levelOrder: levelOrderOf(level, levelIdx),
      score: levelScore,
    })
    if (!result.ok) progressError.value = result.error
  } finally {
    syncingLevel.value = false
  }
}

function selectOption(optionId: number) {
  if (revealed.value || syncingLevel.value) return
  stopTimer()
  selectedOptionId.value = optionId
  revealed.value = true

  const correct = currentQuestion.value?.options?.find((o) => o.valid)
  if (correct && correct.id === optionId) {
    streak.value += 1
    if (streak.value > bestStreak.value) bestStreak.value = streak.value
  } else {
    streak.value = 0
  }
}

function optionState(opt: QuizOptionNode): string {
  if (!revealed.value) {
    return selectedOptionId.value === opt.id ? 'is-picked' : ''
  }
  if (opt.valid) return 'is-correct'
  if (selectedOptionId.value === opt.id) return 'is-wrong'
  return 'is-dim'
}

async function nextQuestion() {
  if (!currentQuestion.value || syncingLevel.value) return
  if (!revealed.value) return

  if (selectedOptionId.value != null) {
    answers.value[currentQuestion.value.id] = selectedOptionId.value
  }

  selectedOptionId.value = null
  revealed.value = false

  if (questionIndex.value < questions.value.length - 1) {
    questionIndex.value++
    return
  }

  const completedLevelIdx = levelIndex.value
  await syncLevelCompletion(completedLevelIdx)

  if (levelIndex.value < levels.value.length - 1) {
    levelIndex.value++
    questionIndex.value = 0
    return
  }

  finishQuiz()
}

function finishQuiz() {
  stopTimer()
  let pts = 0
  let max = 0
  for (const lvl of levels.value) {
    for (const q of lvl.questions ?? []) {
      max += q.point ?? 1
      const chosen = answers.value[q.id]
      const correct = q.options?.find((o) => o.valid)
      if (chosen != null && correct && chosen === correct.id) {
        pts += q.point ?? 1
      }
    }
  }
  score.value = pts
  maxScore.value = max
  finished.value = true
}

watch([levelIndex, questionIndex, finished], () => {
  if (!finished.value && currentQuestion.value) startTimer()
})

onMounted(async () => {
  if (!Number.isFinite(quizId)) {
    await router.replace('/quiz')
    return
  }
  await Promise.all([quizStore.fetchById(quizId), quizStore.fetchProgressOverview()])
  if (!quizStore.current) return

  const saved = quizStore.progressForQuiz(quizId)
  const highest = saved?.highestCompletedLevelOrder
  if (highest != null && highest > 0) {
    const nextIdx = levels.value.findIndex((lvl, i) => levelOrderOf(lvl, i) > highest)
    if (nextIdx >= 0) {
      levelIndex.value = nextIdx
    } else if (saved?.completed) {
      finishQuiz()
      return
    }
  }

  if (currentQuestion.value) startTimer()
})

onUnmounted(() => {
  stopTimer()
  quizStore.clearCurrent()
})
</script>

<template>
  <div class="kq">
    <header class="kq-top">
      <RouterLink to="/quiz" class="kq-back" aria-label="Retour">
        <ArrowLeft class="w-5 h-5" />
      </RouterLink>
      <div class="kq-top__meta">
        <p class="kq-top__label">{{ quizStore.current?.title ?? 'Quiz' }}</p>
        <p v-if="currentLevel" class="kq-top__level">{{ currentLevel.title }}</p>
      </div>
      <div class="kq-stats">
        <span class="kq-stat" title="Série">
          <Zap class="w-3.5 h-3.5" />
          {{ streak }}
        </span>
        <span class="kq-stat">{{ globalQuestionNumber }}/{{ totalQuestions || '…' }}</span>
      </div>
    </header>

    <div class="kq-bar" aria-hidden="true">
      <div class="kq-bar__fill" :style="{ width: `${progress}%` }" />
    </div>

    <main class="kq-main">
      <div v-if="quizShimmer" class="kq-loading">Chargement du quiz…</div>

      <div v-else-if="quizStore.error" class="kq-error">{{ quizStore.error }}</div>

      <!-- Résultat final -->
      <section v-else-if="finished" class="kq-finish">
        <div class="kq-finish__badge">
          <Trophy class="w-10 h-10" />
        </div>
        <h1>Quiz terminé</h1>
        <p class="kq-finish__score">{{ score }} / {{ maxScore }}</p>
        <p class="kq-finish__pct">
          {{ Math.round(maxScore ? (score / maxScore) * 100 : 0) }}% de bonnes réponses
        </p>
        <p v-if="bestStreak > 1" class="kq-finish__streak">Meilleure série : {{ bestStreak }}</p>
        <p v-if="progressError" class="kq-warn">Sync serveur : {{ progressError }}</p>
        <div class="kq-finish__actions">
          <RouterLink to="/quiz" class="kq-btn kq-btn--ghost">Tous les quiz</RouterLink>
          <button type="button" class="kq-btn kq-btn--primary" @click="router.go(0)">
            Rejouer
          </button>
        </div>
      </section>

      <!-- Question -->
      <section v-else-if="currentQuestion" class="kq-play">
        <div class="kq-timer" :class="{ 'kq-timer--low': timerLeft <= 5 && timerActive }">
          <span>{{ timerLeft }}</span>
        </div>

        <h2 class="kq-question">{{ currentQuestion.title }}</h2>

        <Transition name="kq-pop">
          <p v-if="revealed" class="kq-feedback" :class="lastAnswerCorrect ? 'is-ok' : 'is-bad'">
            <Check v-if="lastAnswerCorrect" class="w-5 h-5" />
            <X v-else class="w-5 h-5" />
            {{ lastAnswerCorrect ? 'Bonne réponse !' : timerLeft === 0 && selectedOptionId == null ? 'Temps écoulé' : 'Pas tout à fait' }}
          </p>
        </Transition>

        <div class="kq-grid" role="listbox" :aria-label="currentQuestion.title">
          <button
            v-for="(opt, i) in currentQuestion.options ?? []"
            :key="opt.id"
            type="button"
            class="kq-tile"
            :class="[tileMeta(i).class, optionState(opt)]"
            :disabled="revealed"
            @click="selectOption(opt.id)"
          >
            <span class="kq-tile__shape" aria-hidden="true">{{ tileMeta(i).shape }}</span>
            <span class="kq-tile__text">{{ opt.option }}</span>
          </button>
        </div>

        <p v-if="progressError" class="kq-warn">{{ progressError }}</p>

        <div class="kq-foot">
          <button
            type="button"
            class="kq-btn kq-btn--primary kq-btn--wide"
            :disabled="!revealed || syncingLevel"
            @click="nextQuestion"
          >
            {{ syncingLevel ? 'Enregistrement…' : isLastQuestion ? 'Voir le score' : 'Continuer' }}
          </button>
        </div>
      </section>

      <div v-else class="kq-empty">
        Ce quiz ne contient pas de questions.
        <RouterLink to="/quiz" class="kq-btn kq-btn--ghost">Retour</RouterLink>
      </div>
    </main>
  </div>
</template>

<style scoped>
.kq {
  --kq-ink: #f5f5f5;
  --kq-muted: #a3a3a3;
  --kq-bg: #141414;
  --kq-panel: #1c1c1c;
  --kq-a: #0d47a1;
  --kq-b: #0f766e;
  --kq-c: #b91c1c;
  --kq-d: #3f3f46;
  min-height: 100svh;
  background: var(--kq-bg);
  color: var(--kq-ink);
  display: flex;
  flex-direction: column;
}

.kq-top {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: var(--kq-panel);
  border-bottom: 1px solid #2a2a2a;
}

.kq-back {
  width: 2.25rem;
  height: 2.25rem;
  display: grid;
  place-items: center;
  border-radius: 0.5rem;
  color: var(--kq-ink);
  text-decoration: none;
}

.kq-back:hover {
  background: #2a2a2a;
}

.kq-top__meta {
  flex: 1;
  min-width: 0;
}

.kq-top__label {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 750;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kq-top__level {
  margin: 0.1rem 0 0;
  font-size: 0.75rem;
  color: var(--kq-muted);
}

.kq-stats {
  display: flex;
  gap: 0.4rem;
}

.kq-stat {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  height: 1.85rem;
  padding: 0 0.55rem;
  border-radius: 999px;
  background: #2a2a2a;
  font-size: 0.78rem;
  font-weight: 700;
}

.kq-bar {
  height: 4px;
  background: #2a2a2a;
}

.kq-bar__fill {
  height: 100%;
  background: #0d47a1;
  transition: width 0.35s ease;
}

.kq-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  width: min(56rem, 100%);
  margin: 0 auto;
  padding: 1rem 1rem 1.5rem;
}

.kq-loading,
.kq-error,
.kq-empty {
  margin: auto;
  text-align: center;
  color: var(--kq-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.kq-error {
  color: #fca5a5;
}

.kq-play {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.kq-timer {
  align-self: center;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  border: 3px solid #3f3f46;
  font-size: 1.15rem;
  font-weight: 800;
  transition: border-color 0.2s, color 0.2s;
}

.kq-timer--low {
  border-color: #b91c1c;
  color: #fca5a5;
  animation: kq-pulse 0.7s ease infinite;
}

@keyframes kq-pulse {
  50% {
    transform: scale(1.06);
  }
}

.kq-question {
  margin: 0;
  text-align: center;
  font-size: clamp(1.25rem, 3.2vw, 1.85rem);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.02em;
  padding: 0.5rem 0.25rem 0.75rem;
}

.kq-feedback {
  display: inline-flex;
  align-self: center;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  padding: 0.45rem 0.85rem;
  border-radius: 999px;
  font-size: 0.9rem;
  font-weight: 750;
}

.kq-feedback.is-ok {
  background: rgba(15, 118, 110, 0.25);
  color: #5eead4;
}

.kq-feedback.is-bad {
  background: rgba(185, 28, 28, 0.25);
  color: #fca5a5;
}

.kq-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.65rem;
  margin-top: auto;
}

@media (min-width: 640px) {
  .kq-grid {
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
}

.kq-tile {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 4.5rem;
  padding: 0.9rem 1rem;
  border: 0;
  border-radius: 0.65rem;
  color: #fff;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, filter 0.15s ease, opacity 0.2s ease;
}

.kq-tile:hover:not(:disabled) {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

.kq-tile:disabled {
  cursor: default;
}

.kq-tile--a {
  background: var(--kq-a);
}
.kq-tile--b {
  background: var(--kq-b);
}
.kq-tile--c {
  background: var(--kq-c);
}
.kq-tile--d {
  background: var(--kq-d);
}

.kq-tile.is-picked:not(.is-correct):not(.is-wrong) {
  outline: 3px solid #fff;
  outline-offset: 2px;
}

.kq-tile.is-correct {
  outline: 3px solid #5eead4;
  outline-offset: 2px;
  filter: brightness(1.1);
}

.kq-tile.is-wrong {
  outline: 3px solid #fca5a5;
  outline-offset: 2px;
  opacity: 0.85;
}

.kq-tile.is-dim {
  opacity: 0.35;
  filter: grayscale(0.4);
}

.kq-tile__shape {
  width: 2rem;
  height: 2rem;
  display: grid;
  place-items: center;
  border-radius: 0.4rem;
  background: rgba(0, 0, 0, 0.22);
  font-size: 1.1rem;
  font-weight: 800;
  flex-shrink: 0;
}

.kq-tile__text {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
}

.kq-foot {
  padding-top: 0.5rem;
}

.kq-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  padding: 0 1.25rem;
  border-radius: 0.55rem;
  font-size: 0.95rem;
  font-weight: 750;
  text-decoration: none;
  cursor: pointer;
  border: 0;
}

.kq-btn--wide {
  width: 100%;
}

.kq-btn--primary {
  background: #fff;
  color: #141414;
}

.kq-btn--primary:hover:not(:disabled) {
  background: #e5e5e5;
}

.kq-btn--primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.kq-btn--ghost {
  background: transparent;
  color: var(--kq-ink);
  border: 1px solid #3f3f46;
}

.kq-warn {
  margin: 0;
  font-size: 0.8rem;
  color: #a3a3a3;
  text-align: center;
}

.kq-finish {
  margin: auto;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  padding: 2rem 1rem;
}

.kq-finish__badge {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: #0d47a1;
  margin-bottom: 0.5rem;
}

.kq-finish h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
}

.kq-finish__score {
  margin: 0.35rem 0 0;
  font-size: 2.5rem;
  font-weight: 900;
  letter-spacing: -0.03em;
}

.kq-finish__pct,
.kq-finish__streak {
  margin: 0;
  color: var(--kq-muted);
  font-size: 0.95rem;
}

.kq-finish__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  justify-content: center;
  margin-top: 1.25rem;
}

.kq-pop-enter-active {
  animation: kq-pop-in 0.35s ease;
}

@keyframes kq-pop-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
