<template>
  <DrawingsListView v-if="isTablet" />
  <DrawingEditorView v-else />
</template>

<script setup lang="ts">
import DrawingsListView from '@/views/DrawingsListView.vue'
import DrawingEditorView from '@/views/DrawingEditorView.vue'
import { useIsTablet } from '@/composables/useMediaQuery'

const isTablet = useIsTablet()
</script>
