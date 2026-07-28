<template>
  <div
    class="orientation-frame"
    :class="[`orientation-${orientation}`, { fullscreen }]"
  >
    <div class="orientation-inner">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DrawingOrientation } from '@/utils/drawingOrientation'

defineProps<{
  orientation: DrawingOrientation
  fullscreen?: boolean
}>()
</script>

<style scoped>
.orientation-frame {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-tertiary, #e8eaed);
}

.orientation-inner {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* Portrait drawing: taller frame on wide screens */
.orientation-portrait:not(.fullscreen) .orientation-inner {
  width: min(100%, calc((100vh - 7rem) * 0.72));
  max-width: 100%;
  height: 100%;
}

/* Landscape drawing: wider frame on tall screens */
.orientation-landscape:not(.fullscreen) .orientation-inner {
  height: min(100%, calc((100vw - 7rem) * 0.72));
  max-height: 100%;
  width: 100%;
}

.orientation-frame.fullscreen .orientation-inner {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
}
</style>
