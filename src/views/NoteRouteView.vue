<template>
  <NotesListView v-if="isTablet" />
  <NoteEditorView v-else />
</template>

<script setup lang="ts">
import NotesListView from '@/views/NotesListView.vue'
import NoteEditorView from '@/views/NoteEditorView.vue'
import { useIsTablet } from '@/composables/useMediaQuery'

const isTablet = useIsTablet()
</script>
