import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'
import type { FormationSlot } from '#shared/constants/formation'
import { generateTacticSequence } from '#shared/tactics/scenarios'
import type {
  PitchSide,
  TacticId,
  TacticSequence,
  TacticStep,
  ThrowInZone,
} from '#shared/types/tactics'

const BASE_STEP_MS = 1650
const SLOW_STEP_MS = 2400

export function useTacticSimulation() {
  const selectedTactic = ref<TacticId | null>(null)
  const side = ref<PitchSide>('left')
  const throwInZone = ref<ThrowInZone>('own-half')
  const showOpponents = ref(true)
  const selectedZoneSlot = ref<FormationSlot | null>(null)
  const sequence = ref<TacticSequence | null>(null)
  const currentStepIndex = ref(0)
  const isPlaying = ref(false)
  const playbackSpeed = ref<1 | 0.7>(1)
  const menuOpen = ref(false)

  let timer: ReturnType<typeof setTimeout> | null = null

  const activeMode = computed<'idle' | 'zones' | 'scenario'>(() => {
    if (!selectedTactic.value) return 'idle'
    return selectedTactic.value === 'activity-zones' ? 'zones' : 'scenario'
  })

  const effectiveShowOpponents = computed(() => {
    if (sequence.value?.forceShowOpponents) return true
    return showOpponents.value
  })

  const currentStep = computed<TacticStep | null>(() => {
    if (!sequence.value) return null
    return sequence.value.steps[currentStepIndex.value] ?? null
  })

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function pause(): void {
    clearTimer()
    isPlaying.value = false
  }

  function scheduleNextStep(): void {
    clearTimer()
    if (!isPlaying.value || !sequence.value) return
    if (currentStepIndex.value >= sequence.value.steps.length - 1) {
      isPlaying.value = false
      return
    }
    const delay = playbackSpeed.value === 0.7 ? SLOW_STEP_MS : BASE_STEP_MS
    timer = setTimeout(() => {
      if (!sequence.value || !isPlaying.value) return
      if (currentStepIndex.value < sequence.value.steps.length - 1) {
        currentStepIndex.value++
        scheduleNextStep()
      } else {
        isPlaying.value = false
      }
    }, delay)
  }

  function play(): void {
    if (!sequence.value) return
    if (currentStepIndex.value >= sequence.value.steps.length - 1) {
      // Pressing Play after a run finishes generates a fresh random branch automatically
      rebuildAndPlay()
      return
    }
    isPlaying.value = true
    scheduleNextStep()
  }

  function togglePlay(): void {
    if (isPlaying.value) {
      pause()
    } else {
      play()
    }
  }

  function rebuildAndPlay(): void {
    if (!selectedTactic.value || selectedTactic.value === 'activity-zones') return
    sequence.value = generateTacticSequence({
      id: selectedTactic.value,
      side: side.value,
      throwInZone: throwInZone.value,
    })
    currentStepIndex.value = 0
    play()
  }

  function selectTactic(id: TacticId): void {
    selectedTactic.value = id
    menuOpen.value = false
    if (id === 'activity-zones') {
      pause()
      sequence.value = null
      currentStepIndex.value = 0
      selectedZoneSlot.value = null
      return
    }
    selectedZoneSlot.value = null
    rebuildAndPlay()
  }

  function exitSimulation(): void {
    pause()
    selectedTactic.value = null
    sequence.value = null
    currentStepIndex.value = 0
    selectedZoneSlot.value = null
    menuOpen.value = false
  }

  function setSide(nextSide: PitchSide): void {
    if (side.value === nextSide) return
    side.value = nextSide
    if (activeMode.value === 'scenario') {
      rebuildAndPlay()
    }
  }

  function setThrowInZone(nextZone: ThrowInZone): void {
    if (throwInZone.value === nextZone) return
    throwInZone.value = nextZone
    if (activeMode.value === 'scenario') {
      rebuildAndPlay()
    }
  }

  function toggleOpponents(): void {
    showOpponents.value = !showOpponents.value
  }

  function selectZoneSlot(slot: FormationSlot | null): void {
    selectedZoneSlot.value = selectedZoneSlot.value === slot ? null : slot
  }

  function nextStep(): void {
    pause()
    if (!sequence.value) return
    currentStepIndex.value = Math.min(sequence.value.steps.length - 1, currentStepIndex.value + 1)
  }

  function prevStep(): void {
    pause()
    currentStepIndex.value = Math.max(0, currentStepIndex.value - 1)
  }

  function replayRandom(): void {
    rebuildAndPlay()
  }

  function setSpeed(speed: 1 | 0.7): void {
    playbackSpeed.value = speed
    if (isPlaying.value) {
      scheduleNextStep()
    }
  }

  function handleVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.hidden) {
      pause()
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }

  function cleanup(): void {
    clearTimer()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(cleanup)
  }

  return {
    activeMode,
    selectedTactic,
    side,
    throwInZone,
    showOpponents,
    effectiveShowOpponents,
    selectedZoneSlot,
    sequence,
    currentStepIndex,
    currentStep,
    isPlaying,
    playbackSpeed,
    menuOpen,
    selectTactic,
    exitSimulation,
    setSide,
    setThrowInZone,
    toggleOpponents,
    selectZoneSlot,
    play,
    pause,
    togglePlay,
    nextStep,
    prevStep,
    replayRandom,
    setSpeed,
    cleanup,
  }
}
