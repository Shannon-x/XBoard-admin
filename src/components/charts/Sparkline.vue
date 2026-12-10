<script setup>
import { computed } from 'vue'

/**
 * 表格里的小走势线：只看形状，不带坐标轴和数字（数字在同一行的其它列里）。
 * 线用不抢眼的灰褐色，最后一个点用主色点出来。
 */
const props = defineProps({
  values: { type: Array, default: () => [] },
  width: { type: Number, default: 96 },
  height: { type: Number, default: 24 },
  label: { type: String, default: '' },
})

const shape = computed(function shape() {
  const values = props.values.map((value) => Number(value) || 0)
  const max = Math.max(...values, 0)
  if (values.length < 2 || max <= 0) return null
  const pad = 4
  const step = (props.width - pad * 2) / (values.length - 1)
  const points = values.map(function toPoint(value, index) {
    return [pad + step * index, props.height - pad - (value / max) * (props.height - pad * 2)]
  })
  return {
    path: points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' '),
    last: points[points.length - 1],
  }
})
</script>

<template>
  <svg v-if="shape" class="sparkline" :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="label">
    <path :d="shape.path" />
    <circle :cx="shape.last[0]" :cy="shape.last[1]" r="3" />
  </svg>
  <span v-else class="sparkline-empty">--</span>
</template>

<style scoped>
.sparkline {
  display: block;
  overflow: visible;
}

.sparkline path {
  fill: none;
  stroke: var(--info);
  stroke-width: 1.5;
  stroke-linejoin: round;
  stroke-linecap: round;
  opacity: 0.75;
}

.sparkline circle {
  fill: var(--primary);
  stroke: var(--panel-raised);
  stroke-width: 1.5;
}

.sparkline-empty {
  color: var(--muted);
}
</style>
