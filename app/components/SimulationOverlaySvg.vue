<script setup lang="ts">
import { computed } from 'vue'
import { FORMATION_SLOTS, type FormationSlot } from '#shared/constants/formation'
import { ACTIVITY_ZONES } from '#shared/tactics/zones'
import type { TacticArrow, TacticStep } from '#shared/types/tactics'

const props = defineProps<{
  mode: 'idle' | 'zones' | 'scenario'
  selectedZoneSlot: FormationSlot | null
  step: TacticStep | null
  showOpponents: boolean
}>()

const zonesList = computed(() =>
  FORMATION_SLOTS.map((slot) => {
    const z = ACTIVITY_ZONES[slot]
    const isFocused = props.selectedZoneSlot === slot
    const dimmed = props.selectedZoneSlot !== null && !isFocused
    return {
      ...z,
      svgCx: z.cx * 10,
      svgCy: z.cy * 6.2,
      svgRx: z.rx * 10,
      svgRy: z.ry * 6.2,
      fillOpacity: isFocused ? 0.38 : dimmed ? 0.08 : 0.22,
      strokeOpacity: isFocused ? 0.95 : dimmed ? 0.25 : 0.72,
    }
  }),
)

function buildArrowPath(arrow: TacticArrow): string {
  const x1 = arrow.from.x * 10
  const y1 = arrow.from.y * 6.2
  const x2 = arrow.to.x * 10
  const y2 = arrow.to.y * 6.2
  const dx = x2 - x1
  const dy = y2 - y1
  const dist = Math.hypot(dx, dy)
  if (dist < 1) return `M ${x1} ${y1} L ${x2} ${y2}`

  const trimEnd = Math.min(20, dist * 0.25)
  const ex = x2 - (dx / dist) * trimEnd
  const ey = y2 - (dy / dist) * trimEnd

  const curveOffset = arrow.kind === 'run' ? 24 : arrow.kind === 'pass' ? -18 : 0
  const mx = (x1 + ex) / 2 - (dy / dist) * curveOffset
  const my = (y1 + ey) / 2 + (dx / dist) * curveOffset
  return `M ${x1} ${y1} Q ${mx} ${my} ${ex} ${ey}`
}

function arrowStroke(kind: TacticArrow['kind']): string {
  if (kind === 'run') return '#38bdf8'
  if (kind === 'shot') return '#fb7185'
  return '#fde047'
}
</script>

<template>
  <g>
    <defs>
      <marker id="sim-arrow-pass" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#fde047" />
      </marker>
      <marker id="sim-arrow-run" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
      </marker>
      <marker id="sim-arrow-shot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb7185" />
      </marker>
    </defs>

    <!-- Positional Activity Zones -->
    <g v-if="mode === 'zones'">
      <ellipse
        v-for="z in zonesList"
        :key="z.slot"
        :data-zone-slot="z.slot"
        :cx="z.svgCx"
        :cy="z.svgCy"
        :rx="z.svgRx"
        :ry="z.svgRy"
        :fill="z.color"
        :fill-opacity="z.fillOpacity"
        :stroke="z.color"
        :stroke-opacity="z.strokeOpacity"
        stroke-width="3"
        stroke-dasharray="10 6"
        class="transition-opacity duration-300 motion-reduce:transition-none"
      />
    </g>

    <!-- Scenario Trajectories, Opponents & Ball -->
    <g v-if="mode === 'scenario' && step">
      <path
        v-for="(arrow, idx) in step.arrows"
        :key="`arrow-${step.index}-${idx}`"
        data-tactic-arrow
        :d="buildArrowPath(arrow)"
        fill="none"
        :stroke="arrowStroke(arrow.kind)"
        :stroke-width="arrow.kind === 'shot' ? 5 : 4"
        :stroke-dasharray="arrow.kind === 'run' ? '8 6' : '10 5'"
        stroke-linecap="round"
        :marker-end="`url(#sim-arrow-${arrow.kind})`"
        opacity="0.95"
      />

      <!-- 7 Opponent Markers -->
      <g v-if="showOpponents">
        <g
          v-for="opp in step.opponents"
          :key="opp.id"
          :data-opponent-token="opp.id"
          :style="{ transform: `translate3d(${opp.x * 10}px, ${opp.y * 6.2}px, 0)` }"
          class="transition-transform duration-700 ease-out motion-reduce:transition-none"
        >
          <circle r="17" fill="#1e1b4b" fill-opacity="0.9" stroke="#cbd5e1" stroke-width="2.5" />
          <text
            y="4.5"
            text-anchor="middle"
            fill="#f8fafc"
            font-size="12"
            font-weight="700"
            font-family="sans-serif"
          >
            {{ opp.label }}
          </text>
        </g>
      </g>

      <!-- Goal / Intercept Pulse Ring -->
      <circle
        v-if="step.isGoal"
        cx="980"
        cy="310"
        r="34"
        fill="#fbbf24"
        fill-opacity="0.28"
        stroke="#fde047"
        stroke-width="3"
      />

      <!-- Soccer Ball -->
      <g
        data-simulation-ball
        :style="{ transform: `translate3d(${step.ball.x * 10}px, ${step.ball.y * 6.2}px, 0)` }"
        class="transition-transform duration-700 ease-out motion-reduce:transition-none"
      >
        <circle r="13" fill="#ffffff" stroke="#0f172a" stroke-width="2.5" />
        <polygon points="0,-6 5.5,-2 3.5,5 -3.5,5 -5.5,-2" fill="#0f172a" />
      </g>
    </g>
  </g>
</template>
