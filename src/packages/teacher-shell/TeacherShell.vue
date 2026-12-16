<script setup lang="ts">
import TeacherSidebar from './TeacherSidebar.vue'
import TeacherNavbar from './TeacherNavbar.vue'
import { useTeacherShell } from './useTeacherShell'
import { ADMIN_SIDEBAR_STORAGE_KEY } from '@/packages/admin-shell/nav'
import { INSTITUTION_SIDEBAR_STORAGE_KEY } from '@/packages/institution-shell/nav'
import { PARTNER_SIDEBAR_STORAGE_KEY } from '@/packages/partner-shell/nav'
import { TEACHER_SIDEBAR_STORAGE_KEY } from './nav'

const props = withDefaults(
  defineProps<{
    variant?: 'teacher' | 'admin' | 'institution' | 'partner'
  }>(),
  { variant: 'teacher' },
)

function storageKeyForVariant() {
  if (props.variant === 'admin') return ADMIN_SIDEBAR_STORAGE_KEY
  if (props.variant === 'institution') return INSTITUTION_SIDEBAR_STORAGE_KEY
  if (props.variant === 'partner') return PARTNER_SIDEBAR_STORAGE_KEY
  return TEACHER_SIDEBAR_STORAGE_KEY
}

const { collapsed, mobileOpen, closeMobile, toggleMobile } = useTeacherShell(storageKeyForVariant())
</script>

<template>
  <div
    class="teacher-shell shell-layout"
    :class="{
      'shell-layout--collapsed': collapsed,
      'shell-layout--drawer': mobileOpen,
    }"
  >
    <div id="shell-drawer" class="shell-layout__sidebar-slot">
      <TeacherSidebar
        :collapsed="collapsed"
        :mobile-open="mobileOpen"
        :variant="variant"
        @update:collapsed="collapsed = $event"
        @close-mobile="closeMobile"
      />
    </div>

    <Transition name="shell-backdrop">
      <button
        v-if="mobileOpen"
        type="button"
        class="shell-layout__backdrop"
        aria-label="Fermer le menu"
        @click="closeMobile"
      />
    </Transition>

    <div
      class="shell-layout__content"
      :aria-hidden="mobileOpen ? 'true' : undefined"
    >
      <TeacherNavbar
        :mobile-menu-open="mobileOpen"
        :variant="variant"
        @toggle-mobile="toggleMobile"
      />
      <div class="shell-layout__main">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.teacher-shell {
  background:
    radial-gradient(
      ellipse 70% 45% at 100% 0%,
      color-mix(in srgb, var(--color-accent-light) 70%, white),
      transparent 55%
    ),
    var(--color-paper);
}
</style>

<style src="@/packages/shell/shell-layout.css"></style>
