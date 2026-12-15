<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CheckCircle2, CircleHelp, RotateCcw, XCircle, Sparkles } from '@lucide/vue'

const props = defineProps<{
  itemId: string
  question: string
  answer: string
  choices?: string[]
  /** Si false, le parent gère l’auth (ex. redirection login). */
  locked?: boolean
}>()

const emit = defineEmits<{
  start: []
  answered: [{ correct: boolean; choice: string }]
}>()

const open = ref(false)
const selected = ref<string | null>(null)
const answered = ref(false)
const burst = ref(false)

const options = computed(() => {
  if (props.choices?.length) return props.choices
  return [props.answer]
})

const isCorrect = computed(
  () => answered.value && selected.value != null && normalize(selected.value) === normalize(props.answer),
)

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[.?!]+$/g, '')
}

function start() {
  if (props.locked) {
    emit('start')
    return
  }
  open.value = true
  emit('start')
}

function pick(choice: string) {
  if (answered.value || props.locked) return
  selected.value = choice
  answered.value = true
  const correct = normalize(choice) === normalize(props.answer)
  if (correct) {
    burst.value = true
    window.setTimeout(() => {
      burst.value = false
    }, 700)
  }
  emit('answered', { correct, choice })
}

function retry() {
  selected.value = null
  answered.value = false
  burst.value = false
}

watch(
  () => props.itemId,
  () => {
    open.value = false
    selected.value = null
    answered.value = false
    burst.value = false
  },
)
</script>

<template>
  <div class="quiz" :class="{ 'quiz--open': open, 'quiz--burst': burst }">
    <button v-if="!open" type="button" class="quiz__start" @click="start">
      <span class="quiz__start-icon"><CircleHelp class="w-4 h-4" /></span>
      Participer au quiz
      <Sparkles class="w-3.5 h-3.5 opacity-70" />
    </button>

    <div v-else class="quiz__panel">
      <p class="quiz__label">Quiz rapide</p>
      <p class="quiz__q">{{ question }}</p>

      <div class="quiz__choices" role="listbox" :aria-label="question">
        <button
          v-for="(choice, i) in options"
          :key="choice"
          type="button"
          class="quiz__choice"
          :style="{ animationDelay: `${i * 45}ms` }"
          :class="{
            'quiz__choice--picked': selected === choice,
            'quiz__choice--ok': answered && normalize(choice) === normalize(answer),
            'quiz__choice--bad':
              answered && selected === choice && normalize(choice) !== normalize(answer),
            'quiz__choice--dim':
              answered && selected !== choice && normalize(choice) !== normalize(answer),
          }"
          :disabled="answered"
          @click="pick(choice)"
        >
          <span class="quiz__letter">{{ String.fromCharCode(65 + i) }}</span>
          <span>{{ choice }}</span>
        </button>
      </div>

      <Transition name="quiz-pop">
        <div v-if="answered" class="quiz__result" :class="isCorrect ? 'quiz__result--ok' : 'quiz__result--bad'">
          <p v-if="isCorrect" class="quiz__feedback">
            <CheckCircle2 class="w-4 h-4" />
            Bravo — bonne réponse !
          </p>
          <p v-else class="quiz__feedback">
            <XCircle class="w-4 h-4" />
            Pas tout à fait. Bonne réponse : <strong>{{ answer }}</strong>
          </p>
          <button type="button" class="quiz__retry" @click="retry">
            <RotateCcw class="w-3.5 h-3.5" />
            Réessayer
          </button>
        </div>
      </Transition>
      <p v-if="!answered" class="quiz__hint">Touchez une réponse pour participer.</p>
    </div>
  </div>
</template>

<style scoped>
.quiz {
  margin-top: 0.85rem;
}

.quiz__start {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  height: 2.25rem;
  padding: 0 0.95rem 0 0.35rem;
  border-radius: 999px;
  border: 1px solid #d0e2f8;
  background: linear-gradient(180deg, #f4f9ff 0%, #e7f0fb 100%);
  color: #0d47a1;
  font-size: 0.84rem;
  font-weight: 750;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.quiz__start:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 18px -14px rgba(13, 71, 161, 0.7);
}

.quiz__start:active {
  transform: scale(0.98);
}

.quiz__start-icon {
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: #0d47a1;
  color: #fff;
}

.quiz__panel {
  padding: 0.95rem 1rem;
  border-radius: 0.9rem;
  border: 1px solid #e4e6eb;
  background: linear-gradient(180deg, #ffffff 0%, #f7f9fc 100%);
  animation: quiz-open 0.35s cubic-bezier(0.22, 1, 0.36, 1) both;
  position: relative;
  overflow: hidden;
}

.quiz--burst::after {
  content: '';
  position: absolute;
  inset: 30% 20%;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(22, 163, 74, 0.22), transparent 70%);
  animation: quiz-burst 0.7s ease-out both;
  pointer-events: none;
}

@keyframes quiz-open {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes quiz-burst {
  from {
    opacity: 0.9;
    transform: scale(0.4);
  }
  to {
    opacity: 0;
    transform: scale(1.8);
  }
}

.quiz__label {
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #65676b;
  font-weight: 750;
}

.quiz__q {
  margin-top: 0.35rem;
  font-size: 0.98rem;
  font-weight: 750;
  line-height: 1.35;
  color: #050505;
}

.quiz__choices {
  margin-top: 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.quiz__choice {
  text-align: left;
  padding: 0.7rem 0.8rem;
  border-radius: 0.75rem;
  border: 1px solid #d8dde6;
  background: #fff;
  color: #1c1e21;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.35;
  cursor: pointer;
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  animation: quiz-choice-in 0.35s ease both;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

@keyframes quiz-choice-in {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.quiz__choice:hover:not(:disabled) {
  border-color: #0866ff;
  background: #f0f6ff;
  transform: translateX(2px);
}

.quiz__choice:active:not(:disabled) {
  transform: scale(0.985);
}

.quiz__letter {
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 0.72rem;
  font-weight: 800;
  background: #eef2f7;
  color: #445;
}

.quiz__choice--ok {
  border-color: #16a34a;
  background: #ecfdf3;
  color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.12);
}

.quiz__choice--ok .quiz__letter {
  background: #16a34a;
  color: #fff;
}

.quiz__choice--bad {
  border-color: #dc2626;
  background: #fef2f2;
  color: #991b1b;
  animation: quiz-shake 0.4s ease;
}

.quiz__choice--bad .quiz__letter {
  background: #dc2626;
  color: #fff;
}

@keyframes quiz-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-4px);
  }
  75% {
    transform: translateX(4px);
  }
}

.quiz__choice--dim {
  opacity: 0.5;
}

.quiz__choice:disabled {
  cursor: default;
}

.quiz__hint {
  margin-top: 0.65rem;
  font-size: 0.78rem;
  color: #65676b;
}

.quiz__result {
  margin-top: 0.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid #e4e6eb;
}

.quiz__feedback {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  font-size: 0.875rem;
  font-weight: 650;
  line-height: 1.4;
}

.quiz__result--ok .quiz__feedback {
  color: #166534;
}

.quiz__result--bad .quiz__feedback {
  color: #991b1b;
}

.quiz__retry {
  margin-top: 0.55rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 1.9rem;
  padding: 0 0.7rem;
  border: 0;
  border-radius: 999px;
  background: #e4e6eb;
  color: #050505;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.quiz-pop-enter-active,
.quiz-pop-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.quiz-pop-enter-from,
.quiz-pop-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
