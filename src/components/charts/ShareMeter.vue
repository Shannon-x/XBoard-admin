<script setup>
/** 排行表里「占多少」的细条：填充是主色，底槽是同一色系更浅的一档。数字写在旁边，不靠颜色读数。 */
defineProps({
  /** 0–1 */
  ratio: { type: Number, default: 0 },
  text: { type: String, default: '' },
})
</script>

<template>
  <div class="share-meter">
    <span class="share-meter__text">{{ text }}</span>
    <div class="share-meter__track" aria-hidden="true">
      <i :style="{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }"></i>
    </div>
  </div>
</template>

<style scoped>
.share-meter {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 72px;
}

.share-meter__text {
  font-variant-numeric: tabular-nums;
}

.share-meter__track {
  height: 4px;
  border-radius: var(--radius-pill);
  background: var(--primary-soft);
  overflow: hidden;
}

.share-meter__track i {
  display: block;
  height: 100%;
  min-width: 2px;
  border-radius: var(--radius-pill);
  background: var(--primary);
  opacity: 0.82;
}
</style>
