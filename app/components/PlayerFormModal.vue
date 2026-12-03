<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import {
  DOMINANT_FOOT_OPTIONS,
  PREFERRED_POSITION_OPTIONS,
  STRENGTH_OPTIONS,
} from '#shared/constants/formation'
import {
  CreatePlayerSchema,
  type AiBioRequest,
  type CreatePlayerInput,
  type DominantFoot,
  type Player,
  type PreferredPosition,
} from '#shared/types/playbook'
import { compressPortraitFile } from '~/utils/imageCompress'
import { getPlayerInitials } from '~/utils/playerDisplay'

const props = withDefaults(
  defineProps<{
    open: boolean
    initialPlayer?: Player | null
    saving: boolean
    aiLoading: boolean
    serverError?: string | null
  }>(),
  {
    initialPlayer: null,
    serverError: null,
  },
)

const emit = defineEmits<{
  close: []
  submit: [payload: CreatePlayerInput]
  suggestAi: [draft: AiBioRequest, onResult: (bio: string) => void]
}>()

const nameInputRef = ref<HTMLInputElement | null>(null)
const avatarMode = ref<'upload' | 'url'>('upload')
const compressingImage = ref(false)
const imageError = ref<string | null>(null)
const formError = ref<string | null>(null)

const form = reactive<{
  name: string
  nickname: string
  number: number
  preferredPosition: PreferredPosition
  dominantFoot: DominantFoot
  strengths: string[]
  bio: string
  avatar: string
}>({
  name: '',
  nickname: '',
  number: 10,
  preferredPosition: 'CM',
  dominantFoot: 'right',
  strengths: [],
  bio: '',
  avatar: '',
})

function resetFromProps(): void {
  const p = props.initialPlayer
  form.name = p?.name ?? ''
  form.nickname = p?.nickname ?? ''
  form.number = p?.number ?? 10
  form.preferredPosition = p?.preferredPosition ?? 'CM'
  form.dominantFoot = p?.dominantFoot ?? 'right'
  form.strengths = p ? [...p.strengths] : []
  form.bio = p?.bio ?? ''
  form.avatar = p?.avatar ?? ''
  avatarMode.value = p?.avatar.startsWith('https://') ? 'url' : 'upload'
  imageError.value = null
  formError.value = null
}

watch(
  () => [props.open, props.initialPlayer] as const,
  async ([isOpen]) => {
    if (isOpen) {
      resetFromProps()
      await nextTick()
      nameInputRef.value?.focus()
    }
  },
)

function toggleStrength(tag: string): void {
  if (form.strengths.includes(tag)) {
    form.strengths = form.strengths.filter((item) => item !== tag)
    return
  }
  if (form.strengths.length >= 4) return
  form.strengths = [...form.strengths, tag]
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  compressingImage.value = true
  imageError.value = null
  try {
    form.avatar = await compressPortraitFile(file)
  } catch (err) {
    imageError.value = err instanceof Error ? err.message : 'Không xử lý được ảnh.'
  } finally {
    compressingImage.value = false
    input.value = ''
  }
}

function handleAiSuggest(): void {
  formError.value = null
  if (!form.name.trim()) {
    formError.value = 'Hãy nhập tên cầu thủ trước khi nhờ AI gợi ý mô tả.'
    return
  }
  emit(
    'suggestAi',
    {
      name: form.name.trim(),
      nickname: form.nickname.trim(),
      preferredPosition: form.preferredPosition,
      dominantFoot: form.dominantFoot,
      strengths: form.strengths as CreatePlayerInput['strengths'],
    },
    (bio) => {
      form.bio = bio
    },
  )
}

function handleSubmit(): void {
  formError.value = null
  const parsed = CreatePlayerSchema.safeParse({
    name: form.name,
    nickname: form.nickname,
    number: Number(form.number),
    preferredPosition: form.preferredPosition,
    dominantFoot: form.dominantFoot,
    strengths: form.strengths,
    bio: form.bio,
    avatar: form.avatar,
  })

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    formError.value = firstIssue?.message ?? 'Thông tin cầu thủ chưa hợp lệ.'
    return
  }

  emit('submit', parsed.data)
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      @click.self="emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-form-modal-title"
        class="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-surface shadow-2xl sm:rounded-2xl"
        @keydown.escape="emit('close')"
      >
        <div class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-surface px-5 py-3.5">
          <h2 id="player-form-modal-title" class="font-display text-xl font-bold tracking-wide text-ink">
            {{ initialPlayer ? 'CẬP NHẬT CẦU THỦ' : 'THÊM CẦU THỦ MỚI' }}
          </h2>
          <button
            type="button"
            aria-label="Đóng biểu mẫu cầu thủ"
            class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            @click="emit('close')"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form class="space-y-4 p-5" @submit.prevent="handleSubmit">
          <div class="rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2 text-xs leading-relaxed text-sky-950">
            <strong>Lưu ý giới hạn chỉnh sửa:</strong> Mỗi người dùng công khai được thêm/sửa tối đa
            <strong>2 lần trong 2 giờ</strong> (gợi ý AI tối đa 3 lần / 2 giờ), và mỗi cầu thủ sau khi đã sửa
            sẽ khóa chỉnh sửa công khai trong <strong>2 giờ</strong> với mọi người khác.
            Chế độ <strong>Admin</strong> được sửa không giới hạn.
          </div>

          <div
            v-if="formError || serverError"
            role="alert"
            class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
          >
            {{ formError || serverError }}
          </div>

          <!-- Portrait preview & source -->
          <div class="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div
              class="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white shadow-sm"
              :class="form.preferredPosition === 'GK' ? 'bg-gk-amber text-white' : 'bg-team-crimson text-white'"
            >
              <img
                v-if="form.avatar"
                :src="form.avatar"
                alt="Xem trước ảnh chân dung"
                width="64"
                height="64"
                class="size-full object-cover"
              >
              <span v-else class="font-display text-xl font-bold">
                {{ getPlayerInitials(form.name || 'PB') }}
              </span>
            </div>

            <div class="min-w-0 flex-1 space-y-2">
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-semibold"
                  :class="avatarMode === 'upload' ? 'bg-ink text-white' : 'bg-white text-ink-muted border border-slate-300'"
                  @click="avatarMode = 'upload'"
                >
                  Chọn ảnh từ máy
                </button>
                <button
                  type="button"
                  class="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-semibold"
                  :class="avatarMode === 'url' ? 'bg-ink text-white' : 'bg-white text-ink-muted border border-slate-300'"
                  @click="avatarMode = 'url'"
                >
                  Dán link ảnh
                </button>
                <button
                  v-if="form.avatar"
                  type="button"
                  class="min-h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  @click="form.avatar = ''"
                >
                  Xóa ảnh
                </button>
              </div>

              <div v-if="avatarMode === 'upload'">
                <label for="player-avatar-file" class="sr-only">Tải ảnh chân dung</label>
                <input
                  id="player-avatar-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="block w-full text-xs text-ink-muted file:mr-2.5 file:min-h-9 file:cursor-pointer file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:text-xs file:font-semibold file:text-turf-dark hover:file:bg-emerald-200"
                  @change="handleFileChange"
                >
                <p class="mt-1 text-[11px] text-ink-muted">
                  {{ compressingImage ? 'Đang nén ảnh...' : 'Ảnh tự động cắt vuông và nén siêu nhẹ dưới 35KB.' }}
                </p>
              </div>

              <div v-else>
                <label for="player-avatar-url" class="sr-only">Đường dẫn ảnh chân dung</label>
                <input
                  id="player-avatar-url"
                  v-model="form.avatar"
                  type="url"
                  placeholder="https://..."
                  class="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
                >
              </div>

              <p v-if="imageError" class="text-xs text-rose-700">
                {{ imageError }}
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="sm:col-span-2">
              <label for="player-name" class="block text-sm font-semibold text-ink">
                Họ tên cầu thủ <span class="text-rose-600">*</span>
              </label>
              <input
                id="player-name"
                ref="nameInputRef"
                v-model="form.name"
                type="text"
                required
                maxlength="40"
                placeholder="Ví dụ: Nguyễn Thảo Vy"
                class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
              >
            </div>

            <div>
              <label for="player-number" class="block text-sm font-semibold text-ink">
                Số áo <span class="text-rose-600">*</span>
              </label>
              <input
                id="player-number"
                v-model.number="form.number"
                type="number"
                min="1"
                max="99"
                required
                class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
              >
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="player-nickname" class="block text-sm font-semibold text-ink">
                Biệt danh (hiển thị trên sân)
              </label>
              <input
                id="player-nickname"
                v-model="form.nickname"
                type="text"
                maxlength="25"
                placeholder="Ví dụ: Vy Sóc"
                class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
              >
            </div>

            <div>
              <label for="player-position" class="block text-sm font-semibold text-ink">
                Vị trí sở trường
              </label>
              <select
                id="player-position"
                v-model="form.preferredPosition"
                class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
              >
                <option
                  v-for="opt in PREFERRED_POSITION_OPTIONS"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.label }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <span class="block text-sm font-semibold text-ink">Chân thuận</span>
            <div class="mt-1.5 grid grid-cols-3 gap-2">
              <label
                v-for="opt in DOMINANT_FOOT_OPTIONS"
                :key="opt.value"
                class="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-sm font-medium transition-colors"
                :class="
                  form.dominantFoot === opt.value
                    ? 'border-turf-dark bg-emerald-50 text-turf-dark'
                    : 'border-slate-300 bg-white text-ink-muted hover:bg-slate-50'
                "
              >
                <input
                  v-model="form.dominantFoot"
                  type="radio"
                  name="dominantFoot"
                  :value="opt.value"
                  class="sr-only"
                >
                <span>{{ opt.label }}</span>
              </label>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between">
              <span class="text-sm font-semibold text-ink">Điểm mạnh nổi bật</span>
              <span class="text-xs text-ink-muted">{{ form.strengths.length }}/4</span>
            </div>
            <div class="mt-1.5 flex flex-wrap gap-2">
              <button
                v-for="tag in STRENGTH_OPTIONS"
                :key="tag"
                type="button"
                :aria-pressed="form.strengths.includes(tag)"
                class="min-h-10 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
                :class="
                  form.strengths.includes(tag)
                    ? 'border-team-crimson bg-rose-50 text-rose-800'
                    : 'border-slate-300 bg-white text-ink-muted hover:bg-slate-50'
                "
                @click="toggleStrength(tag)"
              >
                {{ tag }}
              </button>
            </div>
          </div>

          <div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="player-bio" class="text-sm font-semibold text-ink">
                Mô tả &amp; ghi chú chiến thuật
              </label>
              <button
                type="button"
                :disabled="aiLoading"
                :aria-busy="aiLoading"
                class="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-turf-dark transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark disabled:cursor-not-allowed disabled:opacity-60"
                @click="handleAiSuggest"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
                </svg>
                <span>{{ aiLoading ? 'AI đang gợi ý...' : 'Gợi ý bằng AI' }}</span>
              </button>
            </div>
            <textarea
              id="player-bio"
              v-model="form.bio"
              rows="3"
              maxlength="350"
              placeholder="Ví dụ: Chạy cánh khỏe, thích phối hợp bật tường với tiền vệ giữa..."
              class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turf-dark"
            />
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              @click="emit('close')"
            >
              Hủy
            </button>
            <button
              type="submit"
              :disabled="saving || compressingImage"
              :aria-busy="saving"
              class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-team-crimson px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-team-crimson-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-team-crimson disabled:cursor-not-allowed disabled:opacity-60"
            >
              {{ saving ? 'Đang lưu...' : initialPlayer ? 'Lưu thay đổi' : 'Thêm cầu thủ' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>
