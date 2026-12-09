<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { CalendarIcon } from 'lucide-vue-next'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import WaitingMonths from '~/components/WaitingMonths.vue'
import type { WaitingMonth } from '~/lib/utils'

/**
 * The year dropdown and month tabs on the queue and expenses pages, with the
 * "Waiting in" months on the right where a page has them. Each page decides
 * what a month's dot means: `dots` maps a status value to red or green.
 */
const props = defineProps<{
  years: number[]
  year: number
  month: number
  status?: Record<number, string | undefined>
  dots?: Record<string, 'red' | 'green'>
  waiting?: WaitingMonth[]
}>()
const emit = defineEmits<{
  'update:year': [year: number]
  'update:month': [month: number]
  'select-waiting': [year: number, month: number]
}>()

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// The white pill is one element that slides to the selected month, rather
// than each tab drawing its own background.
const list = useTemplateRef<{ $el: HTMLElement }>('list')
const pill = ref({ left: 0, width: 0 })
const animate = ref(false)

const placePill = () => {
  const el = list.value?.$el
  const active = el?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
  if (!el || !active) return
  pill.value = { left: active.offsetLeft, width: active.offsetWidth }
  // Keep the selected month in view when the tabs scroll sideways
  const { scrollLeft, clientWidth } = el
  if (active.offsetLeft < scrollLeft || active.offsetLeft + active.offsetWidth > scrollLeft + clientWidth) {
    el.scrollTo({ left: active.offsetLeft - (clientWidth - active.offsetWidth) / 2, behavior: animate.value ? 'smooth' : 'auto' })
  }
}

let observer: ResizeObserver | undefined
onMounted(async () => {
  await nextTick()
  placePill()
  // Only slide after the first placement, so it doesn't fly in from the left on load
  requestAnimationFrame(() => (animate.value = true))
  if (list.value?.$el) {
    observer = new ResizeObserver(placePill)
    observer.observe(list.value.$el)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => [props.month, props.status], () => nextTick(placePill), { deep: true })

const dotFor = (index: number) => {
  const value = props.status?.[index]
  return value ? props.dots?.[value] : undefined
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
    <div class="flex min-w-0 max-w-full items-center gap-2">
      <Select :model-value="year" @update:model-value="value => emit('update:year', Number(value))">
        <SelectTrigger class="h-9 w-32 shrink-0 bg-white shadow-none" aria-label="Year">
          <CalendarIcon class="h-4 w-4" />
          <SelectValue :placeholder="String(year)" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="y in years" :key="y" :value="y" class="text-sm">{{ y }}</SelectItem>
        </SelectContent>
      </Select>

      <Tabs :model-value="month" class="min-w-0" @update:model-value="value => emit('update:month', Number(value))">
        <TabsList ref="list" class="relative h-9 max-w-full justify-start overflow-x-auto rounded-lg bg-gray-200 p-1 [scrollbar-width:none]" aria-label="Month">
          <span
            aria-hidden="true"
            class="pointer-events-none absolute top-1 bottom-1 left-0 rounded-md bg-white shadow-sm motion-reduce:transition-none"
            :class="animate ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.2,0,0,1)]' : ''"
            :style="{ width: `${pill.width}px`, transform: `translateX(${pill.left}px)`, opacity: pill.width ? 1 : 0 }"
          />
          <TabsTrigger v-for="(name, index) in MONTHS" :key="index" :value="index" class="relative z-10 flex-none rounded-md px-3 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
            {{ name }}
            <span
              v-if="dotFor(index)"
              :class="['size-1.5 rounded-full', dotFor(index) === 'green' ? 'bg-green-500' : 'bg-red-500']"
              :aria-label="dotFor(index) === 'green' ? 'All done' : 'Has claims to look at'"
            />
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>

    <WaitingMonths
      v-if="waiting"
      class="ml-auto justify-end"
      :months="waiting"
      :year="year"
      :month="month"
      @select="(y, m) => emit('select-waiting', y, m)"
    />
  </div>
</template>
