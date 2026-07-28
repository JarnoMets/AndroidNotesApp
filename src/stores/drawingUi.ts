import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Tablet drawing chrome: hide list pane + app side nav for a larger canvas. */
export const useDrawingUiStore = defineStore('drawingUi', () => {
  const fullscreen = ref(false)

  function setFullscreen(value: boolean) {
    fullscreen.value = value
  }

  function clearFullscreen() {
    fullscreen.value = false
  }

  return { fullscreen, setFullscreen, clearFullscreen }
})
