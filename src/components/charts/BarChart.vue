<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 单一序列的柱状图（每天、每小时这类），和仪表盘「收入趋势」同一套画法：
 * 柱子最宽 24px、顶端 4px 圆角、长在同一条基线上；横向网格线很淡；鼠标悬停看数。
 * 只有一个序列，所以没有图例，画的是什么写在外面的小标题里。
 */
const props = defineProps({
  /** [{ key, label, title, value, partial?, lines?: [[名称, 文本], …] }] */
  items: { type: Array, default: () => [] },
  /** bytes：纵轴按 1024 进位取整；count：按十进位 */
  unit: { type: String, default: 'count' },
  /** 悬停卡片里主数值的写法 */
  formatValue: { type: Function, default: (value) => Number(value).toLocaleString() },
  height: { type: Number, default: 220 },
  ariaLabel: { type: String, default: '' },
  emptyText: { type: String, default: '这段时间没有数据' },
  /** 有多少根柱子显示一个横轴标签由宽度决定；这里给每个标签预留的宽度 */
  labelWidth: { type: Number, default: 52 },
})

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
const PAD = { top: 14, right: 12, bottom: 26, left: 58 }

const el = ref(null)
const width = ref(720)
let observer = null

onMounted(function observe() {
  if (!el.value || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(function onResize(entries) {
    const next = Math.round(entries[0]?.contentRect?.width || 0)
    if (next > 0) width.value = next
  })
  observer.observe(el.value)
})

onBeforeUnmount(function stop() {
  observer?.disconnect()
})

function niceStep(max, targetTicks) {
  const rough = Math.max(max, 1e-9) / targetTicks
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const normalized = rough / magnitude
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return factor * magnitude
}

function trim(value) {
  return String(Math.round(value * 100) / 100)
}

const scale = computed(function scale() {
  const max = Math.max(...props.items.map((item) => Number(item.value) || 0), 0)
  if (props.unit === 'bytes') {
    // 纵轴的单位跟着最大值走，刻度是这个单位下的整数
    let exp = 0
    let scaled = max
    while (scaled >= 1024 && exp < BYTE_UNITS.length - 1) {
      scaled /= 1024
      exp += 1
    }
    const base = 1024 ** exp
    const step = niceStep(Math.max(scaled, 1), 4)
    const count = Math.max(1, Math.ceil(scaled / step))
    return { step: step * base, count, label: (i) => (i === 0 ? '0' : `${trim(step * i)} ${BYTE_UNITS[exp]}`) }
  }
  const step = Math.max(1, niceStep(Math.max(max, 1), 4))
  const whole = max <= 4 ? 1 : step
  const count = Math.max(1, Math.ceil(max / whole))
  return {
    step: whole,
    count,
    label: (i) => {
      const value = whole * i
      return value >= 10000 ? `${trim(value / 10000)} 万` : value.toLocaleString()
    },
  }
})

const plot = computed(function plot() {
  const w = Math.max(width.value, 280)
  const plotWidth = w - PAD.left - PAD.right
  const plotHeight = props.height - PAD.top - PAD.bottom
  const baseline = PAD.top + plotHeight
  const n = Math.max(props.items.length, 1)
  const slot = plotWidth / n
  // 柱子占格子的七成，挤的时候至少留 2px 的缝
  const barWidth = Math.max(2, Math.min(24, slot * 0.72, slot - 2))
  const axisMax = scale.value.step * scale.value.count
  const yOf = (value) => baseline - (axisMax > 0 ? (value / axisMax) * plotHeight : 0)

  const ticks = []
  for (let i = 0; i <= scale.value.count; i += 1) {
    ticks.push({ key: i, y: yOf(scale.value.step * i), label: scale.value.label(i) })
  }
  const every = Math.max(1, Math.ceil(props.labelWidth / slot))
  const bars = props.items.map(function toBar(item, index) {
    const value = Number(item.value) || 0
    const top = yOf(value)
    const h = value > 0 ? Math.max(baseline - top, 2) : 0
    const center = PAD.left + slot * index + slot / 2
    return {
      ...item,
      value,
      x: center - barWidth / 2,
      center,
      y: baseline - h,
      w: barWidth,
      h,
      slotX: PAD.left + slot * index,
      slotW: slot,
      showLabel: (props.items.length - 1 - index) % every === 0,
    }
  })
  return { width: w, baseline, ticks, bars, right: w - PAD.right }
})

function barPath(bar) {
  if (bar.h <= 0) return ''
  const r = Math.min(4, bar.w / 2, bar.h)
  const { x, y, w, h } = bar
  return `M ${x} ${y + h} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h} Z`
}

const hover = ref(-1)
const hoverBar = computed(() => (hover.value >= 0 ? plot.value.bars[hover.value] : null))
const tooltipStyle = computed(function tooltipStyle() {
  const bar = hoverBar.value
  if (!bar) return {}
  const left = Math.min(Math.max(bar.center, 90), plot.value.width - 90)
  return { left: `${left}px`, top: `${Math.max(bar.y - 8, 8)}px` }
})

const isEmpty = computed(() => !props.items.some((item) => Number(item.value) > 0))
</script>

<template>
  <div ref="el" class="bar-chart" :style="{ minHeight: `${height}px` }" @mouseleave="hover = -1">
    <svg :width="plot.width" :height="height" :viewBox="`0 0 ${plot.width} ${height}`" role="img" :aria-label="ariaLabel">
      <g class="bar-chart__grid">
        <line v-for="tick in plot.ticks" :key="`g-${tick.key}`" :x1="58" :x2="plot.right" :y1="tick.y" :y2="tick.y" />
      </g>
      <g class="bar-chart__axis">
        <text v-for="tick in plot.ticks" :key="`t-${tick.key}`" :x="50" :y="tick.y" text-anchor="end" dominant-baseline="middle">{{ tick.label }}</text>
      </g>
      <g>
        <path
          v-for="(bar, index) in plot.bars"
          :key="bar.key"
          :d="barPath(bar)"
          class="bar-chart__bar"
          :class="{ 'is-partial': bar.partial, 'is-hover': index === hover }"
        />
      </g>
      <g class="bar-chart__axis">
        <text
          v-for="bar in plot.bars.filter((item) => item.showLabel)"
          :key="`x-${bar.key}`"
          :x="bar.center"
          :y="plot.baseline + 17"
          text-anchor="middle"
        >{{ bar.label }}</text>
      </g>
      <g>
        <rect
          v-for="(bar, index) in plot.bars"
          :key="`h-${bar.key}`"
          :x="bar.slotX"
          y="0"
          :width="bar.slotW"
          :height="plot.baseline"
          fill="transparent"
          @mouseenter="hover = index"
        />
      </g>
    </svg>
    <div v-if="hoverBar" class="bar-chart__tooltip" :style="tooltipStyle">
      <strong>{{ hoverBar.title || hoverBar.label }}</strong>
      <b>{{ formatValue(hoverBar.value) }}</b>
      <span v-for="line in hoverBar.lines || []" :key="line[0]">{{ line[0] }} {{ line[1] }}</span>
    </div>
    <el-empty v-if="isEmpty" class="bar-chart__empty" :description="emptyText" :image-size="56" />
  </div>
</template>

<style scoped>
.bar-chart {
  position: relative;
  width: 100%;
}

.bar-chart svg {
  display: block;
  overflow: visible;
}

.bar-chart__grid line {
  stroke: var(--line);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.bar-chart__axis text {
  fill: var(--muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.bar-chart__bar {
  fill: var(--primary);
  opacity: 0.82;
  transition: opacity 0.12s ease;
}

/* 今天还没过完：淡一些，免得被读成「今天跌了」 */
.bar-chart__bar.is-partial {
  opacity: 0.38;
}

.bar-chart__bar.is-hover {
  opacity: 1;
}

.bar-chart__tooltip {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 150px;
  padding: 8px 10px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: #fff;
  box-shadow: var(--shadow-md);
  color: var(--text);
  font-size: 12px;
  line-height: 1.55;
  pointer-events: none;
  transform: translate(-50%, -100%);
}

.bar-chart__tooltip strong {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
}

.bar-chart__tooltip b {
  font-size: 14px;
}

.bar-chart__tooltip span {
  color: var(--muted);
}

.bar-chart__empty {
  position: absolute;
  inset: 0;
  padding: 0;
}
</style>
