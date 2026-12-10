<script setup>
/** 长排行表下面的「再显示一些」：不在表格里套滚动条，让整页自己滚 */
const props = defineProps({
  /** 一共有多少行 */
  total: { type: Number, required: true },
  /** 现在显示了多少行 */
  shown: { type: Number, required: true },
  /** 每次多显示几行 */
  step: { type: Number, default: 50 },
})
defineEmits(['more'])
</script>

<template>
  <div v-if="props.total > props.shown" class="more-rows">
    <el-button link type="primary" @click="$emit('more', Math.min(props.total, props.shown + props.step))">
      再显示 {{ Math.min(props.step, props.total - props.shown) }} 行
    </el-button>
    <span class="more-rows__hint">现在 {{ props.shown }} / {{ props.total }}</span>
  </div>
</template>

<style scoped>
.more-rows {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 10px 0 2px;
}

.more-rows__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
