<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'
import { useAuthStore } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import { useServerShimmer } from '@/composables/useServerShimmer'
import { Brain, ArrowLeft, LogIn, Plus, Play, Trophy } from '@lucide/vue'

const quizStore = useQuizStore()
const auth = useAuthStore()
const { showShimmer: quizShimmer } = useServerShimmer(computed(() => quizStore.loading))
const isTeacher = computed(() => auth.isTeacher)

function progressLabel(quizId: number): string | null {
  const item = quizStore.progressForQuiz(quizId)
  if (!item) return null
  if (item.completed) return 'Terminé'
  if (item.progressPercent != null && item.progressPercent > 0) {
    return `${Math.round(item.progressPercent)} %`
  }
  if (item.highestCompletedLevelOrder != null && item.highestCompletedLevelOrder > 0) {
    const total = item.totalLevels
    return total
      ? `Niv. ${item.highestCompletedLevelOrder}/${total}`
      : `Niv. ${item.highestCompletedLevelOrder}`
  }
  return null
}

function isDone(quizId: number) {
  return quizStore.progressForQuiz(quizId)?.completed === true
}

onMounted(() => {
  if (!auth.isAuthenticated) return
  void quizStore.fetchList()
  void quizStore.fetchProgressOverview()
  void quizStore.fetchNotionTypes()
})
</script>

<template>
  <div class="ql">
    <header class="ql-head">
      <RouterLink to="/discover" class="ql-back">
        <ArrowLeft class="w-4 h-4" />
        Fil
      </RouterLink>
      <h1>Quiz</h1>
      <RouterLink v-if="isTeacher" to="/quiz/create" class="ql-create">
        <Plus class="w-4 h-4" />
        Créer
      </RouterLink>
      <span v-else class="ql-spacer" aria-hidden="true" />
    </header>

    <section class="ql-hero">
      <div class="ql-hero__icon"><Brain class="w-7 h-7" /></div>
      <div>
        <h2>Zone Quiz</h2>
        <p>Choisissez un quiz, répondez vite, grimpez les niveaux — style compétition.</p>
      </div>
    </section>

    <main class="ql-main">
      <div v-if="!isApiEnabled()" class="ql-card ql-card--msg">
        Mode API désactivé. Activez <code>VITE_USE_API=true</code> pour charger les quiz.
      </div>

      <div v-else-if="!auth.isAuthenticated" class="ql-card ql-card--center">
        <Brain class="w-10 h-10" />
        <p>Connectez-vous pour jouer aux quiz structurés par niveaux.</p>
        <RouterLink to="/login?redirect=/quiz" class="ql-btn">
          <LogIn class="w-4 h-4" />
          Se connecter
        </RouterLink>
      </div>

      <div v-else-if="quizShimmer" class="ql-loading">Chargement des quiz…</div>

      <div v-else-if="quizStore.error" class="ql-card ql-card--error">{{ quizStore.error }}</div>

      <div v-else-if="quizStore.quizzes.length === 0" class="ql-card ql-card--center">
        <p>Aucun quiz disponible pour le moment.</p>
        <RouterLink v-if="isTeacher" to="/quiz/create" class="ql-btn">
          <Plus class="w-4 h-4" />
          Créer un quiz
        </RouterLink>
      </div>

      <ul v-else class="ql-list">
        <li v-for="(quiz, index) in quizStore.quizzes" :key="quiz.id">
          <RouterLink :to="`/quiz/${quiz.id}`" class="ql-item">
            <div class="ql-item__rank" aria-hidden="true">{{ index + 1 }}</div>
            <div class="ql-item__body">
              <h3>{{ quiz.title }}</h3>
              <p v-if="quiz.description">{{ quiz.description }}</p>
              <div class="ql-item__meta">
                <span v-if="progressLabel(quiz.id)" class="ql-chip" :class="{ 'ql-chip--done': isDone(quiz.id) }">
                  <Trophy v-if="isDone(quiz.id)" class="w-3 h-3" />
                  {{ progressLabel(quiz.id) }}
                </span>
                <span class="ql-chip ql-chip--muted">QCM</span>
              </div>
            </div>
            <span class="ql-play">
              <Play class="w-4 h-4" />
              Jouer
            </span>
          </RouterLink>
        </li>
      </ul>
    </main>
  </div>
</template>

<style scoped>
.ql {
  --ink: #171717;
  --muted: #575757;
  --line: #e3e3e3;
  --bg: #f5f5f5;
  --brand: #0d47a1;
  min-height: 100svh;
  background: var(--bg);
  color: var(--ink);
}

.ql-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 1.1rem;
  background: #fff;
  border-bottom: 1px solid var(--line);
}

.ql-head h1 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 800;
}

.ql-back,
.ql-create {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.2rem;
  padding: 0 0.75rem;
  border-radius: 0.45rem;
  font-size: 0.85rem;
  font-weight: 650;
  text-decoration: none;
  color: var(--ink);
}

.ql-back {
  background: #f0f0f0;
}

.ql-create {
  background: var(--brand);
  color: #fff;
}

.ql-spacer {
  width: 4.5rem;
}

.ql-hero {
  display: flex;
  gap: 0.9rem;
  align-items: center;
  max-width: 40rem;
  margin: 1rem auto 0;
  padding: 1.1rem 1.15rem;
  background: #171717;
  color: #f5f5f5;
  border-radius: 0.75rem;
  width: calc(100% - 2rem);
}

.ql-hero__icon {
  width: 3rem;
  height: 3rem;
  border-radius: 0.65rem;
  display: grid;
  place-items: center;
  background: #0d47a1;
  flex-shrink: 0;
}

.ql-hero h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
}

.ql-hero p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #a3a3a3;
  line-height: 1.4;
}

.ql-main {
  max-width: 40rem;
  margin: 0 auto;
  padding: 1rem 1rem 2rem;
}

.ql-loading {
  padding: 2rem;
  text-align: center;
  color: var(--muted);
}

.ql-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  padding: 1.25rem;
}

.ql-card--center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  text-align: center;
  color: var(--muted);
}

.ql-card--msg {
  font-size: 0.9rem;
  color: var(--muted);
}

.ql-card--error {
  color: #b91c1c;
  border-color: #fecaca;
  background: #fff;
}

.ql-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2.45rem;
  padding: 0 1rem;
  border-radius: 0.5rem;
  background: var(--brand);
  color: #fff;
  font-weight: 700;
  font-size: 0.9rem;
  text-decoration: none;
}

.ql-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.ql-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  text-decoration: none;
  color: inherit;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.ql-item:hover {
  border-color: #cfcfcf;
  box-shadow: 0 0 0 1px #cfcfcf;
}

.ql-item__rank {
  width: 2rem;
  height: 2rem;
  border-radius: 0.45rem;
  display: grid;
  place-items: center;
  background: #171717;
  color: #fff;
  font-size: 0.85rem;
  font-weight: 800;
  flex-shrink: 0;
}

.ql-item__body {
  flex: 1;
  min-width: 0;
}

.ql-item__body h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 750;
}

.ql-item__body p {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: var(--muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ql-item__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.45rem;
}

.ql-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  height: 1.4rem;
  padding: 0 0.45rem;
  border-radius: 999px;
  background: #eef2f6;
  color: #1e3a5f;
  font-size: 0.7rem;
  font-weight: 700;
}

.ql-chip--muted {
  background: #f0f0f0;
  color: #575757;
}

.ql-chip--done {
  background: #ecfdf5;
  color: #0f766e;
}

.ql-play {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.2rem;
  padding: 0 0.8rem;
  border-radius: 0.45rem;
  background: var(--brand);
  color: #fff;
  font-size: 0.82rem;
  font-weight: 750;
  flex-shrink: 0;
}

@media (max-width: 480px) {
  .ql-play {
    padding: 0;
    width: 2.2rem;
    justify-content: center;
  }
  .ql-play :deep(span),
  .ql-play {
    font-size: 0;
  }
  .ql-play svg {
    width: 1rem;
    height: 1rem;
  }
}
</style>
